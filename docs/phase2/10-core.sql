-- Draft for a fresh, isolated Supabase project. Apply only after review.
begin;
create schema portal_private;
revoke all on schema portal_private from public, anon, authenticated;
grant usage on schema portal_private to authenticated;
alter default privileges in schema portal_private revoke execute on functions from public;
create table public.portal_entities (
  id uuid primary key default gen_random_uuid(), name text not null check(length(trim(name)) between 1 and 120)
);
create table public.portal_profiles (
  user_id uuid primary key references auth.users(id) on delete restrict,
  display_name text not null check(length(trim(display_name)) between 1 and 120),
  kind text not null check(kind in ('admin','client','professional')), active boolean not null default true
);
create table public.portal_memberships (
  entity_id uuid not null references public.portal_entities(id), user_id uuid not null references public.portal_profiles(user_id),
  role text not null check(role in ('admin','client','professional')), primary key(entity_id,user_id)
);
create index portal_assignments_user on public.portal_memberships(user_id,entity_id);
create table portal_private.invites (
  entity_id uuid not null references public.portal_entities, email text not null check(length(email)<=254),
  display_name text not null check(length(trim(display_name)) between 1 and 120),
  role text not null check(role in ('client','professional')), expires_at timestamptz not null,
  created_by uuid not null, primary key(entity_id,email)
);
create table portal_private.audit (
  id bigint generated always as identity primary key, entity_id uuid references public.portal_entities, actor uuid,
  action text not null, record_id uuid, created_at timestamptz not null default now()
);
create index portal_audit_entity on portal_private.audit(entity_id,id desc);
create table portal_private.limits (actor uuid, action text, window_start timestamptz not null, hits integer not null, primary key(actor,action));
alter table public.portal_entities enable row level security;
alter table public.portal_profiles enable row level security;
alter table public.portal_memberships enable row level security;
alter table portal_private.invites enable row level security;
alter table portal_private.audit enable row level security;
alter table portal_private.limits enable row level security;
revoke all on public.portal_entities,public.portal_profiles,public.portal_memberships from public,anon,authenticated;
revoke all on all tables in schema portal_private from public,anon,authenticated;

create function portal_private.session_ok() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(auth.jwt()->>'aal'='aal2' and exists (
   select 1 from auth.sessions s where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
   and s.aal::text='aal2' and (s.not_after is null or s.not_after>now())
   and exists(select 1 from auth.mfa_factors f where f.user_id=s.user_id and f.factor_type='totp' and f.status='verified')
 ),false)
$$;
create function portal_private.entity_role(p_entity uuid) returns text language sql stable security definer set search_path='' as $$
 select m.role from public.portal_memberships m join public.portal_profiles p on p.user_id=m.user_id
 where m.entity_id=p_entity and p.user_id=auth.uid() and p.kind=m.role and p.active and portal_private.session_ok()
$$;
create function portal_private.require_owner() returns void language plpgsql stable security definer set search_path='' as $$
begin
 if not portal_private.session_ok() or not exists(select 1 from public.portal_profiles where user_id=auth.uid() and active and kind='admin')
 then raise exception 'Access unavailable' using errcode='42501'; end if;
end $$;
create function portal_private.log_action(p_entity uuid,p_action text,p_record uuid default null) returns void language sql volatile security definer set search_path='' as $$
 insert into portal_private.audit(entity_id,actor,action,record_id) values(p_entity,auth.uid(),p_action,p_record)
$$;
create function portal_private.take_limit(p_action text,p_max integer,p_window integer) returns void language plpgsql security definer set search_path='' as $$
declare n int;
begin
 if auth.uid() is null then raise exception 'Access unavailable' using errcode='42501'; end if;
 insert into portal_private.limits as l (actor,action,window_start,hits) values(auth.uid(),p_action,now(),1)
 on conflict(actor,action) do update set
 hits=case when l.window_start<=now()-make_interval(secs=>p_window) then 1 else l.hits+1 end,
 window_start=case when l.window_start<=now()-make_interval(secs=>p_window) then now() else l.window_start end
 returning hits into n;
 if n>p_max then raise exception 'Please try again later' using errcode='54000'; end if;
end $$;
revoke all on function portal_private.session_ok(), portal_private.entity_role(uuid),portal_private.require_owner(),portal_private.log_action(uuid,text,uuid),portal_private.take_limit(text,integer,integer) from public,anon,authenticated;

-- Public RPCs expose only the minimum required rows. Base tables have no client grants.
create function public.portal_context() returns jsonb language plpgsql security definer set search_path='' as $$
declare profile public.portal_profiles; result jsonb;
begin
 if not portal_private.session_ok() then raise exception 'Access unavailable' using errcode='42501'; end if;
 select * into strict profile from public.portal_profiles where user_id=auth.uid() and active;
 perform portal_private.take_limit('identity.read',180,60);
 select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'role',m.role) order by e.name,e.id),'[]') into result
 from public.portal_entities e join public.portal_memberships m on e.id=m.entity_id
 where m.user_id=auth.uid() and m.role=profile.kind;
 return jsonb_build_object('userId',profile.user_id,'displayName',profile.display_name,'kind',profile.kind,'entities',result);
end $$;
create function public.portal_entity_access(p_entity uuid) returns text language sql stable security definer set search_path='' as $$
 select portal_private.entity_role(p_entity)
$$;
create function public.portal_create_entity(p_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare entity uuid;
begin
 perform portal_private.require_owner();
 perform portal_private.take_limit('entity.create',30,60);
 insert into public.portal_entities(name) values(trim(p_name)) returning id into entity;
 insert into public.portal_memberships values(entity,auth.uid(),'admin');
 perform portal_private.log_action(entity,'entity.created',entity);
 return entity;
end $$;
create function public.portal_prepare_invite(p_entity uuid,p_email text,p_name text,p_role text) returns void language plpgsql security definer set search_path='' as $$
declare address text:=lower(trim(p_email)); existing uuid; existing_kind text; is_active boolean;
begin
 if portal_private.entity_role(p_entity) is distinct from 'admin' then raise exception 'Access unavailable' using errcode='42501'; end if;
 if p_role is null or p_role not in ('client','professional') or address is null or address !~ '^[a-z0-9._+-]+@[a-z0-9.-]+\.test$' then raise exception 'Invalid invite'; end if;
 perform portal_private.take_limit('invite.create',20,3600);
 select p.user_id,p.kind,p.active into existing,existing_kind,is_active from auth.users u join public.portal_profiles p on u.id=p.user_id where lower(u.email)=address and u.email_confirmed_at is not null;
 if existing is not null then
   if existing_kind<>p_role or not is_active then raise exception 'Invitation unavailable'; end if;
   insert into public.portal_memberships values(p_entity,existing,p_role) on conflict do nothing;
   perform portal_private.log_action(p_entity,'member.assigned',existing);
 else
   insert into portal_private.invites values(p_entity,address,trim(p_name),p_role,now()+interval '48 hours',auth.uid())
   on conflict(entity_id,email) do update set display_name=excluded.display_name,role=excluded.role,expires_at=excluded.expires_at,created_by=excluded.created_by;
   perform portal_private.log_action(p_entity,'invitation.prepared',null);
 end if;
end $$;
create function public.portal_accept_invites() returns void language plpgsql security definer set search_path='' as $$
declare addr text; invitation record; existing public.portal_profiles;
begin
 if not portal_private.session_ok() then raise exception 'Access unavailable' using errcode='42501'; end if;
 perform portal_private.take_limit('invite.accept',30,60);
 select lower(email) into addr from auth.users where id=auth.uid() and email_confirmed_at is not null;
 for invitation in select * from portal_private.invites where email=addr and expires_at>now() order by entity_id for update loop
   insert into public.portal_profiles values(auth.uid(),invitation.display_name,invitation.role,true) on conflict do nothing;
   select * into strict existing from public.portal_profiles where user_id=auth.uid();
   if not existing.active or existing.kind<>invitation.role then raise exception 'Access unavailable' using errcode='42501'; end if;
   insert into public.portal_memberships values(invitation.entity_id,auth.uid(),invitation.role) on conflict do nothing;
   delete from portal_private.invites where entity_id=invitation.entity_id and email=addr;
   perform portal_private.log_action(invitation.entity_id,'invitation.accepted',auth.uid());
 end loop;
end $$;
create function public.portal_access_list(p_entity uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if portal_private.entity_role(p_entity) is distinct from 'admin' then raise exception 'Access unavailable' using errcode='42501'; end if;
 perform portal_private.take_limit('access.read',120,60);
 return jsonb_build_object('members',(select coalesce(jsonb_agg(jsonb_build_object('id',p.user_id,'name',p.display_name,'role',m.role) order by p.display_name),'[]') from public.portal_memberships m join public.portal_profiles p using(user_id) where m.entity_id=p_entity),
 'pending',(select coalesce(jsonb_agg(jsonb_build_object('email',i.email,'role',i.role,'expires',i.expires_at)),'[]') from portal_private.invites i where i.entity_id=p_entity and i.expires_at>now()),
 'audit',(select coalesce(jsonb_agg(to_jsonb(a) order by a.id desc),'[]') from (select id,actor,action,created_at from portal_private.audit where entity_id=p_entity order by id desc limit 100) a));
end $$;
create function public.portal_revoke(p_entity uuid,p_user uuid,p_email text) returns void language plpgsql security definer set search_path='' as $$
begin
 if portal_private.entity_role(p_entity) is distinct from 'admin' or p_user=auth.uid() then raise exception 'Access unavailable' using errcode='42501'; end if;
 perform portal_private.take_limit('member.revoke',30,60);
 if p_user is not null then
   delete from public.portal_memberships where entity_id=p_entity and user_id=p_user and role<>'admin';
   delete from portal_private.invites where entity_id=p_entity and email=(select lower(email) from auth.users where id=p_user);
 else
   delete from portal_private.invites where entity_id=p_entity and email=lower(trim(p_email));
 end if;
 perform portal_private.log_action(p_entity,'access.revoked',p_user);
end $$;
do $$declare fn regprocedure;
begin
 foreach fn in array array['public.portal_context()'::regprocedure,'public.portal_entity_access(uuid)'::regprocedure,'public.portal_create_entity(text)'::regprocedure,'public.portal_prepare_invite(uuid,text,text,text)'::regprocedure,'public.portal_accept_invites()'::regprocedure,'public.portal_access_list(uuid)'::regprocedure,'public.portal_revoke(uuid,uuid,text)'::regprocedure] loop
 execute format('revoke all on function %s from public,anon,authenticated',fn);
 execute format('grant execute on function %s to authenticated',fn);
 end loop;
end $$;
commit;
