-- Review for an isolated development project after 10-core and 20-workflows.
begin;

create type public.portal_vault_category as enum (
  'bank_statement','credit_card_statement','receipt','w2','form_1099','schedule_k1',
  'tax_return','profit_and_loss','balance_sheet','cash_flow','tax_planning_report',
  'business_document','engagement_agreement','other'
);

create table public.portal_document_requests (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null references public.portal_entities(id),
  title text not null check (length(btrim(title)) between 1 and 140),
  category public.portal_vault_category not null,
  tax_year smallint not null check (tax_year between 1900 and 2200),
  due_on date,
  created_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open','answered','under_review','resolved')),
  unique (entity_id,id),
  foreign key(entity_id,id) references public.portal_work_items(entity_id,id)
);

create table public.portal_documents (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null references public.portal_entities(id),
  display_name text not null check (length(display_name) between 1 and 155),
  category public.portal_vault_category not null,
  tax_year smallint not null check (tax_year between 1900 and 2200),
  media_type text not null check (media_type in ('image/png','image/jpeg','application/pdf')),
  size_bytes integer not null check (size_bytes between 1 and 3145728),
  request_id uuid,
  uploaded_by uuid not null,
  requires_publication boolean not null default true,
  status text not null default 'quarantined' check (status in ('quarantined','available','rejected','deleting','deleted')),
  created_at timestamptz not null default now(),
  scanned_at timestamptz,
  retain_until date,
  legal_hold boolean not null default false,
  unique(entity_id,id),
  foreign key(entity_id,request_id) references public.portal_document_requests(entity_id,id)
);
create index portal_documents_by_entity_year on public.portal_documents(entity_id,tax_year,created_at desc);
create index portal_documents_by_request on public.portal_documents(entity_id,request_id) where request_id is not null;
create index portal_document_requests_by_entity on public.portal_document_requests(entity_id,created_at desc);
create table portal_private.vault_tickets (
  ticket uuid primary key default gen_random_uuid(),
  entity_id uuid not null,
  document_id uuid not null,
  user_id uuid not null,
  session_id uuid not null,
  expires_at timestamptz not null default (now() + interval '60 seconds'),
  foreign key(entity_id,document_id) references public.portal_documents(entity_id,id)
);
create index portal_vault_ticket_expiry on portal_private.vault_tickets(expires_at);

alter table public.portal_document_requests enable row level security;
alter table public.portal_documents enable row level security;
alter table portal_private.vault_tickets enable row level security;
revoke all on public.portal_document_requests, public.portal_documents from public, anon, authenticated;
revoke all on portal_private.vault_tickets from public, anon, authenticated;
-- Authenticated reads use the audited, field-limited RPC below.
grant select,update on public.portal_documents to service_role;

-- No user table policies: metadata and request lists must go through their audited RPC.

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('unity-portal-vault','unity-portal-vault',false,3145728,array['application/pdf','image/png','image/jpeg']);
-- Restrictive even in the presence of unrelated, permissive legacy policies.
create policy portal_vault_api_only on storage.objects as restrictive for all to public
using (bucket_id <> 'unity-portal-vault') with check (bucket_id <> 'unity-portal-vault');
create policy portal_vault_bucket_private on storage.buckets as restrictive for all to public
using (id <> 'unity-portal-vault') with check (id <> 'unity-portal-vault');

-- A vault request is also a staff/client action item. Both UIs use the same ID.
create function portal_private.mirror_document_request() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.kind='document_request' then
    insert into public.portal_document_requests(id,entity_id,title,category,tax_year,due_on,status)
    values(new.id,new.entity_id,new.title,'other',extract(year from current_date)::smallint,new.due_date,new.status)
    on conflict(id) do update set title=excluded.title,due_on=excluded.due_on,status=excluded.status;
  end if;
  return new;
end; $$;
revoke all on function portal_private.mirror_document_request() from public,anon,authenticated;
create trigger mirror_document_request after insert or update of status,title,due_date on public.portal_work_items
  for each row execute function portal_private.mirror_document_request();

create function portal_private.record_document_receipt(doc public.portal_documents,sender uuid) returns void
language plpgsql security definer set search_path='' as $$
declare sender_role text;
begin
  if doc.request_id is null then return; end if;
  select role into sender_role from public.portal_memberships where entity_id=doc.entity_id and user_id=sender;
  if sender_role is null then return; end if;
  update public.portal_work_items set status='answered',updated_at=clock_timestamp(),last_actor=sender
    where entity_id=doc.entity_id and id=doc.request_id and status <> 'resolved';
  if found then
    insert into public.portal_work_entries(entity_id,item_id,author_id,author_role,body,document_id)
    values(doc.entity_id,doc.request_id,sender,sender_role,'Requested document received.',doc.id);
  end if;
end; $$;
create function portal_private.scanned_document_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform portal_private.record_document_receipt(new,new.uploaded_by);
  return new;
end; $$;
create function portal_private.published_document_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
declare doc public.portal_documents;
begin
  select * into doc from public.portal_documents where entity_id=new.entity_id and id=new.document_id and requires_publication;
  if found then perform portal_private.record_document_receipt(doc,new.approved_by); end if;
  return new;
end; $$;
revoke all on function portal_private.record_document_receipt(public.portal_documents,uuid),portal_private.scanned_document_receipt(),portal_private.published_document_receipt() from public,anon,authenticated;
create trigger record_document_receipt after update of status on public.portal_documents
  for each row when (old.status='quarantined' and new.status='available' and not new.requires_publication)
  execute function portal_private.scanned_document_receipt();
create trigger published_document_receipt after insert on public.portal_report_approvals
  for each row execute function portal_private.published_document_receipt();

-- The same entity key is present on each side. Tombstones preserve history.
alter table public.portal_work_entries add constraint portal_work_attachment
  foreign key (entity_id,document_id) references public.portal_documents(entity_id,id);
alter table public.portal_financial_reports add constraint portal_financial_report_source
  foreign key (entity_id,document_id) references public.portal_documents(entity_id,id);

alter table public.portal_report_approvals add constraint portal_approved_report_source
  foreign key (entity_id,document_id) references public.portal_documents(entity_id,id);

-- Internal predicate for a client-visible attachment. Each caller also validates the entity role.
create function portal_private.vault_can_share(p_entity uuid,p_document uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.portal_documents d where d.entity_id=p_entity and d.id=p_document
    and d.status='available' and (not d.requires_publication or exists(
      select 1 from public.portal_report_approvals a where a.entity_id=d.entity_id and a.document_id=d.id)))
$$;
revoke all on function portal_private.vault_can_share(uuid,uuid) from public,anon,authenticated;

create function portal_private.vault_list(p_entity uuid,p_kind text,p_offset integer)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor_role text:=portal_private.entity_role(p_entity); result jsonb;
begin
  if actor_role is null then raise exception 'Access denied' using errcode='42501'; end if;
  if p_kind not in ('documents','available','requests') or p_kind is null or p_offset is null or p_offset<0 then
    raise exception 'Invalid list' using errcode='22023';
  end if;
  perform portal_private.take_limit('vault.list',360,60);
  if p_offset=0 then perform portal_private.log_action(p_entity,'vault.view.'||p_kind,null); end if;
  if p_kind='requests' then
    select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id),'[]') into result from (
      select id,title,category,tax_year,due_on,status,created_at from public.portal_document_requests
      where entity_id=p_entity order by created_at desc,id limit 100 offset p_offset
    ) r;
  else
    select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id),'[]') into result from (
      select id,display_name,category,tax_year,status,created_at,request_id,requires_publication,
        exists(select 1 from public.portal_report_approvals a where a.entity_id=d.entity_id and a.document_id=d.id) as published,
        case when actor_role='admin' then retain_until end as retain_until,
        case when actor_role='admin' then legal_hold else false end as legal_hold
      from public.portal_documents d where entity_id=p_entity and status<>'deleted'
        and (actor_role<>'client' or not d.requires_publication or portal_private.vault_can_share(p_entity,d.id))
        and (p_kind='documents' or status='available')
      order by created_at desc,id limit 100 offset p_offset
    ) r;
  end if;
  return result;
end; $$;
create function public.portal_vault_list(p_entity uuid,p_kind text,p_offset integer default 0)
returns jsonb language sql volatile security invoker set search_path='' as $$
  select portal_private.vault_list(p_entity,p_kind,p_offset)
$$;
revoke all on function portal_private.vault_list(uuid,text,integer),public.portal_vault_list(uuid,text,integer) from public,anon,authenticated;
grant execute on function portal_private.vault_list(uuid,text,integer),public.portal_vault_list(uuid,text,integer) to authenticated;

create function portal_private.vault_action(p_entity uuid, p_action text, p_id uuid, p_data jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  actor_role text := portal_private.entity_role(p_entity);
  rec public.portal_documents;
  req public.portal_document_requests;
  ticket_id uuid;
  record_id uuid;
  release_date date;
  file_category public.portal_vault_category;
begin
  if actor is null or actor_role is null then raise exception 'Access denied' using errcode = '42501'; end if;
  perform portal_private.take_limit('vault', 90, 60);
  case p_action
    when 'request' then
      if actor_role not in ('professional','admin') then raise exception 'Access denied' using errcode = '42501'; end if;
      record_id := portal_private.create_work(p_entity,'document_request',p_data->>'title','',
        nullif(p_data->>'due','')::date,null,gen_random_uuid());
      update public.portal_document_requests set category=(p_data->>'category')::public.portal_vault_category,
        tax_year=(p_data->>'year')::smallint where id=record_id and entity_id=p_entity;
    when 'reserve' then
      if exists(select 1 from public.portal_documents where entity_id=p_entity and uploaded_by=actor and status='quarantined' limit 1 offset 19) then
        raise exception 'Pending upload limit reached';
      end if;
      if nullif(p_data->>'requestId','') is not null then
        select * into strict req from public.portal_document_requests where entity_id=p_entity and id=(p_data->>'requestId')::uuid;
      end if;
      file_category := coalesce(req.category,(p_data->>'category')::public.portal_vault_category);
      insert into public.portal_documents(entity_id,display_name,category,tax_year,media_type,size_bytes,request_id,uploaded_by,requires_publication)
      values(p_entity,p_data->>'name',file_category,coalesce(req.tax_year,(p_data->>'year')::smallint),
        p_data->>'mime',(p_data->>'size')::integer,req.id,actor,
        actor_role in ('admin','professional') and file_category in ('tax_return','tax_planning_report','profit_and_loss','balance_sheet','cash_flow'))
      returning id into record_id;
    when 'ticket' then
      select * into strict rec from public.portal_documents where id=p_id and entity_id=p_entity and status='available'
        and (actor_role<>'client' or portal_private.vault_can_share(p_entity,p_id));
      delete from portal_private.vault_tickets where expires_at<=now();
      insert into portal_private.vault_tickets(entity_id,document_id,user_id,session_id)
      values(p_entity,p_id,actor,(auth.jwt()->>'session_id')::uuid) returning ticket into ticket_id;
      perform portal_private.log_action(p_entity,'vault.download.requested',p_id);
      return jsonb_build_object('ticket',ticket_id);
    when 'redeem' then
      delete from portal_private.vault_tickets where ticket=p_id and entity_id=p_entity and user_id=actor
        and session_id=(auth.jwt()->>'session_id')::uuid and expires_at>now() returning document_id into strict record_id;
      select * into strict rec from public.portal_documents where id=record_id and entity_id=p_entity and status='available'
        and (actor_role<>'client' or portal_private.vault_can_share(p_entity,record_id));
      perform portal_private.log_action(p_entity,'vault.download.authorized',record_id);
      return jsonb_build_object('id',rec.id,'name',rec.display_name,'mime',rec.media_type);
    when 'rescan' then
      select * into strict rec from public.portal_documents where id=p_id and entity_id=p_entity and status='quarantined'
        and (uploaded_by=actor or actor_role in ('professional','admin'));
      record_id := rec.id;
    when 'retention' then
      if actor_role <> 'admin' then raise exception 'Access denied' using errcode = '42501'; end if;
      release_date := nullif(p_data->>'retainUntil','')::date;
      update public.portal_documents set retain_until=release_date,legal_hold=(p_data->>'hold')::boolean
      where id=p_id and entity_id=p_entity and status not in ('deleting','deleted') returning id into strict record_id;
    when 'dispose' then
      if actor_role <> 'admin' then raise exception 'Access denied' using errcode = '42501'; end if;
      update public.portal_documents set status='deleting' where id=p_id and entity_id=p_entity
        and retain_until < current_date and not legal_hold and status <> 'deleted' returning id into strict record_id;
    else raise exception 'Unsupported operation' using errcode = '22023';
  end case;
  perform portal_private.log_action(p_entity,'vault.'||p_action,record_id);
  return jsonb_build_object('id',record_id);
end;
$$;
revoke all on function portal_private.vault_action(uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function portal_private.vault_action(uuid,text,uuid,jsonb) to authenticated;
create function public.portal_vault_action(p_entity uuid,p_action text,p_id uuid default null,p_data jsonb default '{}')
returns jsonb language sql volatile security invoker set search_path='' as $$
 select portal_private.vault_action(p_entity,p_action,p_id,p_data)
$$;
revoke all on function public.portal_vault_action(uuid,text,uuid,jsonb) from public,anon;
grant execute on function public.portal_vault_action(uuid,text,uuid,jsonb) to authenticated;
commit;
