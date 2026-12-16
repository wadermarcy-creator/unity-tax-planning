-- Synthetic Stripe sandbox only; signed terms are immutable once entered.
begin;
create table public.portal_billing_engagements (
 id uuid primary key,
 entity_id uuid not null references public.portal_entities(id),
 plan text not null check(plan in ('Essential','Advanced','Private','Business Essential','Business Advanced','Business Private','Standalone')),
 signed_reference text not null check(length(trim(signed_reference)) between 1 and 160),
 signed_on date not null check(signed_on<=current_date),
 starts_on date not null check(starts_on>=signed_on),
 initial_cents bigint not null check(initial_cents between 0 and 99999999),
 monthly_cents bigint not null check(monthly_cents between 0 and 99999999),
 tax_initial_cents bigint not null check(tax_initial_cents between 0 and initial_cents),
 tax_monthly_cents bigint not null check(tax_monthly_cents between 0 and monthly_cents),
 status text not null default 'signed' check(status in('signed','active','past_due','paused','ended')),
 stripe_subscription text unique,
 stripe_customer text,
 checkout_id text unique,
 checkout_attempt uuid,
 attempt_at timestamptz,
 created_by uuid not null,
 created_at timestamptz not null default now(),
 check(initial_cents+monthly_cents>0 and (plan='Standalone')=(monthly_cents=0)),
 unique(entity_id,id)
);
create unique index portal_one_membership on public.portal_billing_engagements(entity_id)
where plan<>'Standalone' and status<>'ended';
create index portal_entity_engagements on public.portal_billing_engagements(entity_id,created_at desc);
create table public.portal_billing_customers(
 entity_id uuid primary key references public.portal_entities(id), stripe_id text not null unique
);
create table public.portal_billing_invoices (
 stripe_id text primary key,
 engagement_id uuid not null,
 entity_id uuid not null,
 currency text not null check(currency='usd'),
 status text not null check(status in ('draft','open','paid','uncollectible','void')),
 amount_due_cents bigint not null,
 amount_remaining_cents bigint not null,
 amount_paid_cents bigint not null check(amount_paid_cents>=0),
 refunded_cents bigint not null check(refunded_cents between 0 and amount_paid_cents),
 tax_paid_cents bigint not null, accounting_paid_cents bigint not null,
 tax_refunded_cents bigint not null, accounting_refunded_cents bigint not null,
 created_at timestamptz not null, paid_at timestamptz,
 check(tax_paid_cents>=0 and accounting_paid_cents>=0 and tax_paid_cents+accounting_paid_cents=amount_paid_cents),
 check(tax_refunded_cents between 0 and tax_paid_cents and accounting_refunded_cents between 0 and accounting_paid_cents and tax_refunded_cents+accounting_refunded_cents=refunded_cents),
 foreign key(entity_id,engagement_id) references public.portal_billing_engagements(entity_id,id)
);
create index portal_entity_invoices on public.portal_billing_invoices(entity_id,created_at desc);
create table portal_private.stripe_events (id text primary key, handled_at timestamptz not null default now());
create table portal_private.stripe_leases (entity_id uuid primary key, token uuid not null, expires_at timestamptz not null);
alter table public.portal_billing_engagements enable row level security;
alter table public.portal_billing_customers enable row level security;
alter table public.portal_billing_invoices enable row level security;
alter table portal_private.stripe_events enable row level security;
alter table portal_private.stripe_leases enable row level security;
revoke all on public.portal_billing_engagements,public.portal_billing_customers,public.portal_billing_invoices,portal_private.stripe_events,portal_private.stripe_leases from public,anon,authenticated;
grant select,update on public.portal_billing_engagements to service_role;
grant select,insert on public.portal_billing_customers to service_role;
grant select on public.portal_billing_invoices to service_role;

create function public.portal_billing_action(p_entity uuid,p_action text,p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r text:=portal_private.entity_role(p_entity); row public.portal_billing_engagements; terms jsonb; invoices jsonb; request_id uuid;
begin
 if r is null or r not in ('client','admin') then raise exception 'Unavailable' using errcode='42501'; end if;
 perform portal_private.take_limit('billing.'||case when p_action='read' then 'read' else 'change' end,60,60);
 if p_action='membership' then
   perform portal_private.log_action(p_entity,'billing.membership_view',null);
   return coalesce((select jsonb_build_object('plan',b.plan,'status',b.status) from public.portal_billing_engagements b where b.entity_id=p_entity and b.plan<>'Standalone' order by (b.status<>'ended') desc,b.created_at desc limit 1),'{}'::jsonb);
 elsif p_action='read' then
   select coalesce(jsonb_agg(to_jsonb(v) order by created_at desc),'[]'::jsonb) into terms from
   (select id,plan,status,initial_cents,monthly_cents,signed_on,starts_on,created_at from public.portal_billing_engagements where entity_id=p_entity) v;
   select coalesce(jsonb_agg(to_jsonb(v) order by created_at desc),'[]'::jsonb) into invoices from
   (select stripe_id,engagement_id,status,amount_paid_cents,amount_due_cents,amount_remaining_cents,refunded_cents,created_at,paid_at from public.portal_billing_invoices where entity_id=p_entity order by created_at desc limit 120) v;
   perform portal_private.log_action(p_entity,'billing.view',null);
   return jsonb_build_object('terms',terms,'invoices',invoices,'hasCustomer',exists(select 1 from public.portal_billing_customers where entity_id=p_entity));
 elsif p_action='sign' then
   if r<>'admin' then raise exception 'Unavailable' using errcode='42501'; end if;
   request_id:=(p_data->>'id')::uuid;
   insert into public.portal_billing_engagements(id,entity_id,plan,signed_reference,signed_on,starts_on,initial_cents,monthly_cents,tax_initial_cents,tax_monthly_cents,created_by)
   values(request_id,p_entity,p_data->>'plan',p_data->>'reference',(p_data->>'signed_on')::date,(p_data->>'starts_on')::date,(p_data->>'initial_cents')::bigint,(p_data->>'monthly_cents')::bigint,(p_data->>'tax_initial_cents')::bigint,(p_data->>'tax_monthly_cents')::bigint,auth.uid())
   on conflict on constraint portal_billing_engagements_pkey do nothing;
   if not exists(select 1 from public.portal_billing_engagements b where b.id=(p_data->>'id')::uuid and b.entity_id=p_entity) then raise exception 'Request unavailable'; end if;
   perform portal_private.log_action(p_entity,'billing.signed',request_id);
 elsif p_action in ('checkout','copy_checkout') then
   if p_action='copy_checkout' and r<>'admin' then raise exception 'Unavailable' using errcode='42501'; end if;
   select * into strict row from public.portal_billing_engagements b where b.entity_id=p_entity and b.id=(p_data->>'id')::uuid and b.status='signed' and b.starts_on<=current_date for update;
   if row.checkout_attempt is null then
     update public.portal_billing_engagements set checkout_attempt=gen_random_uuid(),attempt_at=now() where public.portal_billing_engagements.id=row.id returning * into row;
   end if;
   perform portal_private.log_action(p_entity,'billing.checkout_requested',row.id);
   return to_jsonb(row)-'signed_reference'-'created_by';
 elsif p_action in ('portal','invoice') then
   if p_action='invoice' and not exists(select 1 from public.portal_billing_invoices where entity_id=p_entity and stripe_id=p_data->>'id') then raise exception 'Unavailable'; end if;
   perform portal_private.log_action(p_entity,'billing.'||p_action,null);
 else raise exception 'Unavailable'; end if;
 return '{}'::jsonb;
end; $$;
revoke all on function public.portal_billing_action(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.portal_billing_action(uuid,text,jsonb) to authenticated;

-- Serialize fresh Stripe resource reads across webhook deliveries for one entity.
create function public.portal_webhook_claim(p_entity uuid,p_event text,p_token uuid)
returns text language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from portal_private.stripe_events where id=p_event) then return 'done'; end if;
 insert into portal_private.stripe_leases as l values(p_entity,p_token,now()+interval '2 minutes')
 on conflict(entity_id) do update set token=excluded.token,expires_at=excluded.expires_at where l.expires_at<now();
 if found then return 'claimed'; end if;
 return 'busy';
end; $$;
create function public.portal_webhook_finish(p_entity uuid,p_event text,p_token uuid,p_invoices jsonb,p_states jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare i jsonb; st jsonb; checkout text;
begin
 if not exists(select 1 from portal_private.stripe_leases where entity_id=p_entity and token=p_token and expires_at>now() for update) then raise exception 'Lease expired'; end if;
 for i in select value from jsonb_array_elements(p_invoices) loop
   insert into public.portal_billing_invoices(stripe_id,entity_id,engagement_id,currency,status,amount_due_cents,amount_remaining_cents,amount_paid_cents,refunded_cents,tax_paid_cents,accounting_paid_cents,tax_refunded_cents,accounting_refunded_cents,created_at,paid_at)
   values(i->>'stripe_id',p_entity,(i->>'engagement_id')::uuid,i->>'currency',i->>'status',(i->>'amount_due_cents')::bigint,(i->>'amount_remaining_cents')::bigint,(i->>'amount_paid_cents')::bigint,(i->>'refunded_cents')::bigint,(i->>'tax_paid_cents')::bigint,(i->>'accounting_paid_cents')::bigint,(i->>'tax_refunded_cents')::bigint,(i->>'accounting_refunded_cents')::bigint,(i->>'created_at')::timestamptz,(i->>'paid_at')::timestamptz)
   on conflict(stripe_id) do update set status=excluded.status,amount_due_cents=excluded.amount_due_cents,amount_remaining_cents=excluded.amount_remaining_cents,amount_paid_cents=excluded.amount_paid_cents,refunded_cents=excluded.refunded_cents,tax_paid_cents=excluded.tax_paid_cents,accounting_paid_cents=excluded.accounting_paid_cents,tax_refunded_cents=excluded.tax_refunded_cents,accounting_refunded_cents=excluded.accounting_refunded_cents,paid_at=excluded.paid_at where portal_billing_invoices.entity_id=p_entity and portal_billing_invoices.engagement_id=excluded.engagement_id;
 end loop;
 for st in select value from jsonb_array_elements(p_states) loop
   update public.portal_billing_engagements b set status=st->>'status',stripe_subscription=coalesce(st->>'subscription',b.stripe_subscription) where b.entity_id=p_entity and b.id=(st->>'engagement_id')::uuid and (b.stripe_subscription is null or b.stripe_subscription=st->>'subscription');
 end loop;
 insert into portal_private.stripe_events(id) values(p_event) on conflict do nothing;
 insert into portal_private.audit(entity_id,action) values(p_entity,'billing.stripe_sync');
 delete from portal_private.stripe_leases where entity_id=p_entity and token=p_token;
end; $$;
revoke all on function public.portal_webhook_claim(uuid,text,uuid),public.portal_webhook_finish(uuid,text,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.portal_webhook_claim(uuid,text,uuid),public.portal_webhook_finish(uuid,text,uuid,jsonb,jsonb) to service_role;
commit;
