-- Draft. Review with the numbered Phase 2 SQL set in an isolated database.
-- Finance reporting requires the billing tables before it is called.
begin;

create table public.portal_account_settings (
  entity_id uuid primary key references public.portal_entities(id),
  onboarding text not null default 'Invited' check (onboarding in ('Invited','Collecting records','Ready for service','Active','Offboarding')),
  channel text not null default 'Unspecified' check (channel in ('Unspecified','Direct','Search','Social','Client referral','Professional referral','Campaign','Other')),
  legacy_engagement_id uuid unique, -- Optional read-only reference to the signed Mission Control record.
  campaign text not null default '' check (length(campaign)<=100),
  updated_at timestamptz not null default now()
);
create table public.portal_contractor_rates (
  entity_id uuid not null references public.portal_entities(id),
  professional_id uuid not null references public.portal_profiles(user_id),
  monthly_cents bigint not null check (monthly_cents between 0 and 999999999999),
  updated_at timestamptz not null default now(),
  primary key (entity_id,professional_id)
);
create table public.portal_contractor_claims (
  id uuid primary key, entity_id uuid not null references public.portal_entities(id),
  professional_id uuid not null references public.portal_profiles(user_id),
  reference text not null check(length(trim(reference)) between 1 and 100),
  period date not null check(extract(day from period)=1),
  division text not null check(division in ('accounting','tax')),
  amount_cents bigint not null check(amount_cents between 1 and 999999999999),
  service text not null check(length(trim(service)) between 1 and 240),
  state text not null default 'Submitted' check(state in ('Submitted','Approved','Declined','Paid')),
  updated_at timestamptz not null default now(),
  unique(entity_id,professional_id,reference)
);
create index portal_claims_period on public.portal_contractor_claims(entity_id,period,state);
create table public.portal_fulfillment_costs (
  id uuid primary key, entity_id uuid not null references public.portal_entities(id),
  incurred_on date not null, division text not null check(division in ('accounting','tax')),
  reference text not null check(length(trim(reference)) between 1 and 100),
  amount_cents bigint not null check(amount_cents between 1 and 999999999999),
  unique(entity_id,reference)
);
create index portal_costs_period on public.portal_fulfillment_costs(entity_id,incurred_on);

alter table public.portal_account_settings enable row level security;
alter table public.portal_contractor_rates enable row level security;
alter table public.portal_contractor_claims enable row level security;
alter table public.portal_fulfillment_costs enable row level security;
revoke all on public.portal_account_settings,public.portal_contractor_rates,public.portal_contractor_claims,public.portal_fulfillment_costs from public,anon,authenticated;

create function portal_private.account_ops_write(p_entity uuid,p_action text,p_data jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  level text := portal_private.entity_role(p_entity);
  identifier uuid;
  prof uuid;
  existing public.portal_contractor_claims%rowtype;
begin
  if level is null or level not in ('admin','professional') then raise insufficient_privilege; end if;
  if level <> 'admin' and p_action is distinct from 'submit' then raise insufficient_privilege; end if;
  perform portal_private.take_limit('accounting.write',60,60);
  if p_action='settings' then
    insert into public.portal_account_settings(entity_id,onboarding,channel,campaign,legacy_engagement_id)
    values (p_entity,p_data->>'onboarding',p_data->>'channel',trim(coalesce(p_data->>'campaign','')),nullif(trim(p_data->>'engagement'),'')::uuid)
    on conflict(entity_id) do update set onboarding=excluded.onboarding,channel=excluded.channel,campaign=excluded.campaign,legacy_engagement_id=excluded.legacy_engagement_id,updated_at=now();
  elsif p_action='rate' then
    prof := (p_data->>'professional')::uuid;
    if not exists(select 1 from public.portal_memberships m join public.portal_profiles p on p.user_id=m.user_id
      where m.entity_id=p_entity and m.user_id=prof and m.role='professional' and p.active) then raise insufficient_privilege; end if;
    insert into public.portal_contractor_rates(entity_id,professional_id,monthly_cents)
    values (p_entity,prof,(p_data->>'cents')::bigint)
    on conflict(entity_id,professional_id) do update set monthly_cents=excluded.monthly_cents,updated_at=now();
    identifier := prof;
  elsif p_action='submit' then
    if level <> 'professional' then raise insufficient_privilege; end if;
    identifier := (p_data->>'id')::uuid;
    insert into public.portal_contractor_claims(id,entity_id,professional_id,reference,period,division,amount_cents,service)
    values(identifier,p_entity,actor,trim(p_data->>'reference'),(p_data->>'period')::date,p_data->>'division',
      (p_data->>'cents')::bigint,trim(p_data->>'service'));
  elsif p_action='review' then
    identifier := (p_data->>'id')::uuid;
    select * into strict existing from public.portal_contractor_claims where entity_id=p_entity and id=identifier for update;
    if not ((existing.state='Submitted' and p_data->>'state' in ('Approved','Declined')) or
            (existing.state='Approved' and p_data->>'state'='Paid')) then raise exception 'Invalid transition'; end if;
    update public.portal_contractor_claims set state=p_data->>'state',updated_at=clock_timestamp() where id=identifier;
  elsif p_action='cost' then
    identifier := (p_data->>'id')::uuid;
    insert into public.portal_fulfillment_costs(id,entity_id,incurred_on,division,reference,amount_cents)
    values(identifier,p_entity,(p_data->>'date')::date,p_data->>'division',trim(p_data->>'reference'),(p_data->>'cents')::bigint);
  else
    raise exception 'Unknown operation';
  end if;
  perform portal_private.log_action(p_entity,'accounting.'||p_action,identifier);
end; $$;

create function portal_private.account_ops_snapshot(p_entity uuid,p_period date)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  level text := portal_private.entity_role(p_entity);
  staff jsonb; claims jsonb; settings jsonb; costs jsonb;
begin
  if level is null or level not in ('admin','professional') then raise insufficient_privilege; end if;
  if p_period is null or extract(day from p_period)<>1 then raise exception 'Invalid period'; end if;
  perform portal_private.take_limit('accounting.read',120,60);
  select coalesce(jsonb_agg(jsonb_build_object('id',p.user_id,'name',p.display_name,'rate',r.monthly_cents) order by p.display_name),'[]') into staff
  from public.portal_memberships m join public.portal_profiles p on p.user_id=m.user_id
  left join public.portal_contractor_rates r on (r.professional_id,r.entity_id)=(m.user_id,m.entity_id)
  where m.entity_id=p_entity and m.role='professional' and p.active and (level='admin' or p.user_id=auth.uid());
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'reference',c.reference,'name',p.display_name,'service',c.service,
    'cents',c.amount_cents,'division',c.division,'state',c.state) order by c.updated_at desc,c.id),'[]') into claims
  from public.portal_contractor_claims c join public.portal_profiles p on p.user_id=c.professional_id
  where c.entity_id=p_entity and c.period=p_period and (level='admin' or c.professional_id=auth.uid());
  if level='admin' then
    select jsonb_build_object('onboarding',s.onboarding,'channel',s.channel,'campaign',s.campaign,'engagement',s.legacy_engagement_id) into settings
    from public.portal_account_settings s where s.entity_id=p_entity;
    select coalesce(jsonb_agg(jsonb_build_object('id',id,'date',incurred_on,'reference',reference,'cents',amount_cents,'division',division)
      order by incurred_on desc,id),'[]') into costs from public.portal_fulfillment_costs
      where entity_id=p_entity and incurred_on>=p_period and incurred_on<p_period+interval '1 month';
  end if;
  perform portal_private.log_action(p_entity,'accounting.view',null);
  return jsonb_build_object('staff',staff,'claims',claims,'settings',settings,'costs',costs);
end; $$;

-- Net receipts are attributed to the original invoice paid_at month (UTC). Contractor costs
-- follow their service month; direct costs follow their incurred date.
create function portal_private.account_ops_finance(p_entity uuid,p_period date)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  if portal_private.entity_role(p_entity) is distinct from 'admin' then raise insufficient_privilege; end if;
  if p_period is null or extract(day from p_period)<>1 then raise exception 'Invalid period'; end if;
  perform portal_private.take_limit('accounting.finance',120,60);
  with entities as materialized (
    select e.id,e.name from public.portal_entities e where portal_private.entity_role(e.id)='admin'
  ), revenue as (
    select i.entity_id,
      coalesce(sum(i.tax_paid_cents-i.tax_refunded_cents) filter(where i.paid_at>=p_period::timestamp at time zone 'UTC' and i.paid_at<(p_period+interval '1 month') at time zone 'UTC'),0) tax,
      coalesce(sum(i.accounting_paid_cents-i.accounting_refunded_cents) filter(where i.paid_at>=p_period::timestamp at time zone 'UTC' and i.paid_at<(p_period+interval '1 month') at time zone 'UTC'),0) accounting,
      coalesce(sum(greatest(i.amount_remaining_cents,0)) filter(where i.status='open'),0) outstanding
    from public.portal_billing_invoices i join entities e on e.id=i.entity_id
    where i.currency='usd' group by i.entity_id
  ), contract as (
    select b.entity_id,sum(b.tax_monthly_cents) tax,sum(b.monthly_cents-b.tax_monthly_cents) accounting
    from public.portal_billing_engagements b join entities e on e.id=b.entity_id
    where b.status in ('signed','active','past_due') and b.starts_on <= current_date group by b.entity_id
  ), compensation as (
    select c.entity_id,sum(c.amount_cents) amount from public.portal_contractor_claims c join entities e on e.id=c.entity_id
    where c.period=p_period and c.state in ('Approved','Paid') group by c.entity_id
  ), costs as (
    select c.entity_id,sum(c.amount_cents) amount from public.portal_fulfillment_costs c join entities e on e.id=c.entity_id
    where c.incurred_on>=p_period and c.incurred_on<p_period+interval '1 month' group by c.entity_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'channel',coalesce(s.channel,'Unspecified'),
    'campaign',coalesce(s.campaign,''),'accounting',coalesce(r.accounting,0),'tax',coalesce(r.tax,0),
    'outstanding',coalesce(r.outstanding,0),'monthlyTax',coalesce(b.tax,0),'monthlyAccounting',coalesce(b.accounting,0),
    'contractor',coalesce(c.amount,0),'costs',coalesce(d.amount,0)) order by e.name,e.id),'[]') into result
  from entities e left join public.portal_account_settings s on s.entity_id=e.id left join revenue r on r.entity_id=e.id
  left join contract b on b.entity_id=e.id left join compensation c on c.entity_id=e.id left join costs d on d.entity_id=e.id;
  perform portal_private.log_action(p_entity,'accounting.finance_view',null);
  return result;
end; $$;

create function public.portal_account_ops_write(p_entity uuid,p_action text,p_data jsonb)
returns void language sql security invoker set search_path='' as $$ select portal_private.account_ops_write(p_entity,p_action,p_data) $$;
create function public.portal_account_ops_snapshot(p_entity uuid,p_period date)
returns jsonb language sql security invoker set search_path='' as $$ select portal_private.account_ops_snapshot(p_entity,p_period) $$;
create function public.portal_account_ops_finance(p_entity uuid,p_period date)
returns jsonb language sql security invoker set search_path='' as $$ select portal_private.account_ops_finance(p_entity,p_period) $$;

do $$
declare f regprocedure;
begin
  foreach f in array array['portal_private.account_ops_write(uuid,text,jsonb)'::regprocedure,'public.portal_account_ops_write(uuid,text,jsonb)'::regprocedure,
    'portal_private.account_ops_snapshot(uuid,date)'::regprocedure,'public.portal_account_ops_snapshot(uuid,date)'::regprocedure,
    'portal_private.account_ops_finance(uuid,date)'::regprocedure,'public.portal_account_ops_finance(uuid,date)'::regprocedure] loop
    execute format('revoke all on function %s from public,anon,authenticated',f);
    execute format('grant execute on function %s to authenticated',f);
  end loop;
end; $$;
commit;
