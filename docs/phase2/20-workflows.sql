-- Review in an isolated, synthetic Phase 2 database after 10-identity.
begin;
create table public.portal_work_items (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null references public.portal_entities(id),
  kind text not null check (kind in ('question','transaction','thread','task','document_request','bookkeeping','tax_prep','tax_strategy','estimated_payment','deadline','appointment','service')),
  title text not null check (length(trim(title)) between 1 and 180),
  description text not null default '' check (length(description)<=4000),
  due_date date,
  status text not null default 'open' check (status in ('open','answered','under_review','resolved')),
  -- Keep money in exact cents across the browser and database.
  amount_cents bigint check (abs(amount_cents)<=999999999999),
  transaction_date date,
  merchant text check(length(trim(merchant)) between 1 and 180),
  account_last4 text check(account_last4 ~ '^[0-9]{4}$'),
  proposed_category text check(length(proposed_category)<=120),
  import_key text check(length(import_key)<=600),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  last_actor uuid not null,
  updated_at timestamptz not null default now(),
  unique(entity_id,id),
  unique(entity_id,import_key),
  check(kind<>'transaction' or (amount_cents is not null and transaction_date is not null and merchant is not null and account_last4 is not null and import_key is not null))
);
create index portal_work_queue on public.portal_work_items(entity_id,updated_at desc,id);
create index portal_work_deadlines on public.portal_work_items(entity_id,due_date) where status<>'resolved';
create table public.portal_work_entries (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null,
  item_id uuid not null,
  author_id uuid not null,
  author_role text not null,
  body text not null check(length(trim(body)) between 1 and 4000),
  document_id uuid,
  status_after text check(status_after in ('open','answered','under_review','resolved')),
  created_at timestamptz not null default clock_timestamp(),
  foreign key(entity_id,item_id) references public.portal_work_items(entity_id,id)
);
create index portal_work_history on public.portal_work_entries(entity_id,item_id,created_at desc,id);
create table public.portal_work_reads (
  entity_id uuid not null,
  item_id uuid not null,
  viewer_id uuid not null,
  through_at timestamptz not null,
  primary key(entity_id,item_id,viewer_id),
  foreign key(entity_id,item_id) references public.portal_work_items(entity_id,id)
);
create table public.portal_financial_reports (
  id uuid primary key default gen_random_uuid(),
  entity_id uuid not null references public.portal_entities(id),
  period date not null check(extract(day from period)=1),
  revenue_cents bigint not null check(abs(revenue_cents)<=999999999999),
  expenses_cents bigint not null check(abs(expenses_cents)<=999999999999),
  net_cents bigint not null check(abs(net_cents)<=999999999999),
  document_id uuid not null,
  approved_by uuid not null,
  approved_at timestamptz not null default now(),
  unique(entity_id,period)
);

create table public.portal_report_approvals (
  entity_id uuid not null references public.portal_entities(id),
  document_id uuid not null,
  approved_by uuid not null,
  approved_at timestamptz not null default now(),
  primary key(entity_id,document_id)
);

create table public.portal_realized_savings (
  entity_id uuid not null,
  tax_year integer not null,
  period_end date not null,
  document_id uuid not null,
  amount_cents bigint not null check(amount_cents between 0 and 999999999999),
  source_note text not null check(length(trim(source_note)) between 1 and 300),
  approved_by uuid not null,
  approved_at timestamptz not null default now(),
  primary key(entity_id,tax_year),
  check(extract(year from period_end)=tax_year),
  foreign key(entity_id,document_id) references public.portal_report_approvals(entity_id,document_id) on delete cascade
);
alter table public.portal_realized_savings enable row level security;
revoke all on public.portal_realized_savings from public,anon,authenticated;

-- API roles receive no direct table access. Audited operations below enforce
-- session assurance, membership and entity-level access on every request.
alter table public.portal_work_items enable row level security;
alter table public.portal_work_entries enable row level security;
alter table public.portal_work_reads enable row level security;
alter table public.portal_report_approvals enable row level security;
alter table public.portal_financial_reports enable row level security;
revoke all on public.portal_work_items,public.portal_work_entries,public.portal_work_reads,public.portal_financial_reports,public.portal_report_approvals from public,anon,authenticated;

create function portal_private.workflow_role(p_entity uuid, p_staff boolean default false)
returns text language plpgsql stable security invoker set search_path='' as $$
declare r text:=portal_private.entity_role(p_entity);
begin
  if r is null or (p_staff and r not in ('professional','admin')) then
    raise exception 'Access unavailable' using errcode='42501';
  end if;
  return r;
end; $$;

create function portal_private.work_snapshot(p_entity uuid,p_page integer,p_kinds text[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare viewer uuid:=auth.uid(); result jsonb;
begin
  perform portal_private.workflow_role(p_entity);
  if p_page is null or p_page not between 0 and 10000 then raise exception 'Invalid page'; end if;
  perform portal_private.take_limit('workspace.read',180,60);
  perform portal_private.log_action(p_entity,'work.view',null);
  with all_items as materialized (
    select w.*, (w.last_actor<>viewer and coalesce(r.through_at < w.updated_at,true)) as unread
    from public.portal_work_items w left join public.portal_work_reads r
    on (r.entity_id,r.item_id,r.viewer_id)=(w.entity_id,w.id,viewer)
    where w.entity_id=p_entity
  ), page as (
    select * from all_items where p_kinds is null or kind=any(p_kinds) or (unread and 'unread'=any(p_kinds)) order by updated_at desc,id limit 50 offset (50*p_page)
  ), report_rows as (
    select f.* from public.portal_financial_reports f
    join public.portal_documents d on (d.entity_id,d.id)=(f.entity_id,f.document_id) and d.status='available'
    where f.entity_id=p_entity order by period desc limit 24
  )
  select jsonb_build_object(
    'items',coalesce((select jsonb_agg(to_jsonb(p) - 'import_key' order by updated_at desc,id) from page p),'[]'::jsonb),
    'total',(select count(*) from all_items where p_kinds is null or kind=any(p_kinds) or (unread and 'unread'=any(p_kinds))),
    'unread',(select count(*) from all_items where unread),
    'due',(select count(*) from all_items where due_date<current_date and status<>'resolved'),
    'questions',(select count(*) from all_items where kind in ('question','document_request','transaction') and status='open'),
    'appointments',coalesce((select jsonb_agg(to_jsonb(a) order by due_date) from (select title,due_date from all_items where kind='appointment' and due_date>=current_date and status<>'resolved' order by due_date limit 5) a),'[]'::jsonb),
    'next_actions',coalesce((select jsonb_agg(to_jsonb(a) order by due_date nulls last,id) from (select id,title,kind,due_date,status from all_items where kind<>'thread' and status<>'resolved' order by due_date nulls last,id limit 6) a),'[]'::jsonb),
    'progress',coalesce((select jsonb_agg(to_jsonb(a)) from (select distinct on(kind) kind,title,status,due_date from all_items where kind in ('bookkeeping','tax_prep') order by kind,coalesce(due_date,created_at::date) desc,updated_at desc) a),'[]'::jsonb),
    'realized_savings',case when 'tax_strategy'=any(p_kinds) then coalesce((
      select jsonb_agg(to_jsonb(v) order by v.tax_year desc) from (
        select s.tax_year,s.period_end,s.amount_cents,s.source_note,s.document_id,s.approved_at,
          d.display_name as report_name
        from public.portal_realized_savings s
        join public.portal_documents d on (d.entity_id,d.id)=(s.entity_id,s.document_id)
        where s.entity_id=p_entity and d.category='tax_planning_report'
          and d.tax_year=s.tax_year and portal_private.vault_can_share(p_entity,d.id)
        order by s.tax_year desc
      ) v
    ),'[]'::jsonb) else '[]'::jsonb end,
    'report_documents',coalesce((select jsonb_agg(to_jsonb(rd) order by approved_at desc) from (
      select d.id,d.display_name,d.category,d.tax_year,a.approved_at from public.portal_report_approvals a
      join public.portal_documents d on (d.entity_id,d.id)=(a.entity_id,a.document_id) and d.status='available'
      where a.entity_id=p_entity and d.category in ('profit_and_loss','cash_flow','balance_sheet') order by a.approved_at desc limit 200) rd),'[]'::jsonb),
    'reports',coalesce((select jsonb_agg(to_jsonb(f) order by period desc) from report_rows f),'[]'::jsonb)
  ) into result;
  return result;
end; $$;

create function portal_private.create_work(p_entity uuid,p_kind text,p_title text,p_body text,p_due date,p_cents bigint,p_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare r text:=portal_private.workflow_role(p_entity); viewer uuid:=auth.uid();
begin
  if p_kind is null or p_kind='transaction' or (p_kind<>'thread' and r='client') then raise exception 'Unavailable action' using errcode='42501'; end if;
  if p_kind in ('estimated_payment','appointment','deadline') and p_due is null then raise exception 'Date required'; end if;
  if p_cents is not null and (p_kind<>'estimated_payment' or p_cents<0) then raise exception 'Invalid payment'; end if;
  perform portal_private.take_limit('work.create',40,60);
  insert into public.portal_work_items(id,entity_id,kind,title,description,due_date,amount_cents,created_by,last_actor,status)
  values(p_id,p_entity,p_kind,trim(p_title),trim(p_body),p_due,p_cents,viewer,viewer,case when p_kind='service' then 'resolved' else 'open' end)
  on conflict(id) do nothing;
  if not exists(select 1 from public.portal_work_items where entity_id=p_entity and id=p_id and created_by=viewer) then raise exception 'Request unavailable'; end if;
  perform portal_private.log_action(p_entity,'work.create',p_id);
  return p_id;
end; $$;

create function portal_private.import_transactions(p_entity uuid,p_rows jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare t jsonb; added integer:=0; n integer; key text; viewer uuid:=auth.uid(); merchant_name text; cents bigint; last4 text;
begin
  perform portal_private.workflow_role(p_entity,true);
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 250 or octet_length(p_rows::text)>1200000 then raise exception 'Invalid import'; end if;
  perform portal_private.take_limit('work.import',10,60);
  for t in select value from jsonb_array_elements(p_rows) loop
    merchant_name:=trim(t->>'merchant'); cents:=(t->>'amount_cents')::bigint; last4:=t->>'account_last4';
    if coalesce(length(trim(t->>'question')),0) not between 1 and 4000 or t->>'transaction_date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or length(t->>'reference')>100 then raise exception 'Invalid transaction'; end if;
    key:=case when nullif(trim(t->>'reference'),'') is not null then 'ref:'||last4||':'||trim(t->>'reference')
      else 'txn:'||jsonb_build_array(last4,t->>'transaction_date',lower(merchant_name),cents)::text end;
    insert into public.portal_work_items(entity_id,kind,title,description,due_date,amount_cents,transaction_date,merchant,account_last4,proposed_category,import_key,created_by,last_actor)
    values(p_entity,'transaction',merchant_name,trim(t->>'question'),nullif(t->>'due_date','')::date,cents,(t->>'transaction_date')::date,merchant_name,last4,trim(t->>'proposed_category'),key,viewer,viewer)
    on conflict(entity_id,import_key) do nothing;
    get diagnostics n=row_count; added:=added+n;
  end loop;
  perform portal_private.log_action(p_entity,'transactions.import',null);
  return added;
end; $$;

create function portal_private.work_history(p_entity uuid,p_item uuid,p_before timestamptz,p_before_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item public.portal_work_items; entries jsonb;
begin
  perform portal_private.workflow_role(p_entity);
  perform portal_private.take_limit('work.history',120,60);
  select * into strict item from public.portal_work_items where id=p_item and entity_id=p_entity;
  select coalesce(jsonb_agg(to_jsonb(e) order by created_at desc,id desc),'[]'::jsonb) into entries from
    (select id,author_id,author_role,body,case when document_id is not null and portal_private.vault_can_share(p_entity,document_id) then document_id end as document_id,status_after,created_at from public.portal_work_entries
     where item_id=p_item and entity_id=p_entity and (p_before is null or (created_at,id)<(p_before,p_before_id))
     order by created_at desc,id desc limit 50) e;
  if p_before is null then
    insert into public.portal_work_reads values(p_entity,p_item,auth.uid(),item.updated_at)
    on conflict(entity_id,item_id,viewer_id) do update set through_at=greatest(portal_work_reads.through_at,excluded.through_at);
  end if;
  perform portal_private.log_action(p_entity,'work.open',p_item);
  return jsonb_build_object('item',to_jsonb(item)-'import_key','entries',entries);
end; $$;

create function portal_private.reply_work(p_entity uuid,p_replies jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare r text:=portal_private.workflow_role(p_entity); a jsonb; w public.portal_work_items; attachment uuid; next_state text; eid uuid; viewer uuid:=auth.uid(); changed_at timestamptz;
begin
  if jsonb_typeof(p_replies) is distinct from 'array' or jsonb_array_length(p_replies) not between 1 and 50 then raise exception 'Invalid response'; end if;
  perform portal_private.take_limit('work.reply',60,60);
  for a in select value from jsonb_array_elements(p_replies) order by value->>'item_id' loop
    select * into strict w from public.portal_work_items where entity_id=p_entity and id=(a->>'item_id')::uuid for update;
    eid:=(a->>'id')::uuid;
    if exists(select 1 from public.portal_work_entries where entity_id=p_entity and item_id=w.id and id=eid and author_id=viewer) then continue; end if;
    if w.status='resolved' then raise exception 'Already resolved'; end if;
    attachment:=nullif(a->>'document_id','')::uuid;
    if attachment is not null and not portal_private.vault_can_share(p_entity,attachment) then raise exception 'Document unavailable'; end if;
    next_state:=coalesce(a->>'status',case when r='client' and w.kind<>'thread' then 'answered' else w.status end);
    if r='client' and next_state<>(case when w.kind='thread' then w.status else 'answered' end) then raise exception 'Unavailable action' using errcode='42501'; end if;
    changed_at:=clock_timestamp();
    insert into public.portal_work_entries(id,entity_id,item_id,author_id,author_role,body,document_id,status_after,created_at)
    values(eid,p_entity,w.id,viewer,r,trim(a->>'body'),attachment,next_state,changed_at);
    update public.portal_work_items set status=next_state,last_actor=viewer,updated_at=changed_at where id=w.id;
    perform portal_private.log_action(p_entity,'work.reply',w.id);
  end loop;
end; $$;

create function portal_private.approve_report_document(p_entity uuid,p_document uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform portal_private.workflow_role(p_entity,true);
  perform portal_private.take_limit('reports.publish',20,60);
  if not exists(select 1 from public.portal_documents where entity_id=p_entity and id=p_document and status='available' and category in('profit_and_loss','balance_sheet','cash_flow','tax_return','tax_planning_report')) then
    raise exception 'Available report required';
  end if;
  insert into public.portal_report_approvals(entity_id,document_id,approved_by) values(p_entity,p_document,auth.uid())
  on conflict(entity_id,document_id) do update set approved_by=excluded.approved_by,approved_at=now();
  perform portal_private.log_action(p_entity,'reports.publish',p_document);
end; $$;

create function portal_private.approve_financials(p_entity uuid,p_period date,p_document uuid,p_revenue bigint,p_expenses bigint,p_net bigint)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform portal_private.workflow_role(p_entity,true);
  perform portal_private.take_limit('reports.approve',20,60);
  if p_period>current_date or not exists(select 1 from public.portal_documents where entity_id=p_entity and id=p_document and status='available' and category='profit_and_loss') then raise exception 'Verified P&L required'; end if;
  insert into public.portal_financial_reports(entity_id,period,document_id,revenue_cents,expenses_cents,net_cents,approved_by)
  values(p_entity,p_period,p_document,p_revenue,p_expenses,p_net,auth.uid())
  on conflict(entity_id,period) do update set document_id=excluded.document_id,revenue_cents=excluded.revenue_cents,expenses_cents=excluded.expenses_cents,net_cents=excluded.net_cents,approved_by=auth.uid(),approved_at=clock_timestamp();
  perform portal_private.approve_report_document(p_entity,p_document);
  perform portal_private.log_action(p_entity,'reports.approve',p_document);
end; $$;

create function portal_private.approve_realized_savings(
  p_entity uuid,p_document uuid,p_period_end date,p_amount_cents bigint,p_source_note text
) returns void language plpgsql security definer set search_path='' as $$
declare source_year integer;
begin
  perform portal_private.workflow_role(p_entity,true);
  perform portal_private.take_limit('tax.savings_approve',20,60);
  select d.tax_year into strict source_year from public.portal_documents d
    join public.portal_report_approvals a on (a.entity_id,a.document_id)=(d.entity_id,d.id)
    where d.entity_id=p_entity and d.id=p_document and d.category='tax_planning_report'
      and d.status='available' for share of d,a;
  if p_period_end is null or p_period_end>current_date or extract(year from p_period_end)<>source_year then
    raise exception 'Choose a completed reporting period in the source tax year';
  end if;
  insert into public.portal_realized_savings(entity_id,tax_year,period_end,document_id,amount_cents,source_note,approved_by)
    values(p_entity,source_year,p_period_end,p_document,p_amount_cents,trim(p_source_note),auth.uid())
    on conflict(entity_id,tax_year) do update set period_end=excluded.period_end,document_id=excluded.document_id,
      amount_cents=excluded.amount_cents,source_note=excluded.source_note,approved_by=excluded.approved_by,
      approved_at=clock_timestamp()
      where portal_realized_savings.period_end<=excluded.period_end;
  if not found then raise exception 'A later reporting period is already published for this tax year'; end if;
  perform portal_private.log_action(p_entity,'tax.savings_approve',p_document);
end; $$;

create function portal_private.staff_workload()
returns table(entity_id uuid,entity_name text,overdue bigint,unanswered bigint,month_due bigint,month_completed bigint,next_due date)
language plpgsql security definer set search_path='' as $$
begin
  perform portal_private.take_limit('workload.read',60,60);
  return query
    select e.id,e.name,
      count(w.id) filter(where w.due_date<current_date and w.status<>'resolved'),
      count(w.id) filter(where w.kind in('question','transaction','document_request') and w.status='open'),
      count(w.id) filter(where w.due_date>=date_trunc('month',current_date) and w.due_date<date_trunc('month',current_date)+interval '1 month' and w.status<>'resolved'),
      count(w.id) filter(where w.status='resolved' and w.updated_at>=date_trunc('month',current_date)),
      min(w.due_date) filter (where w.status<>'resolved')
    from public.portal_entities e left join public.portal_work_items w on w.entity_id=e.id
    where portal_private.entity_role(e.id) in ('admin','professional')
    group by e.id,e.name order by e.name,e.id;
end; $$;

-- Only these narrow, authenticated entry points have execution privileges.
create function public.portal_work_snapshot(p_entity uuid,p_page integer default 0,p_kinds text[] default null) returns jsonb
language sql security invoker set search_path='' as $$ select portal_private.work_snapshot(p_entity,p_page,p_kinds) $$;
create function public.portal_work_create(p_entity uuid,p_kind text,p_title text,p_body text,p_due date,p_cents bigint,p_id uuid) returns uuid
language sql security invoker set search_path='' as $$ select portal_private.create_work(p_entity,p_kind,p_title,p_body,p_due,p_cents,p_id) $$;
create function public.portal_transactions_import(p_entity uuid,p_rows jsonb) returns integer
language sql security invoker set search_path='' as $$ select portal_private.import_transactions(p_entity,p_rows) $$;
create function public.portal_work_history(p_entity uuid,p_item uuid,p_before timestamptz default null,p_before_id uuid default null) returns jsonb
language sql security invoker set search_path='' as $$ select portal_private.work_history(p_entity,p_item,p_before,p_before_id) $$;
create function public.portal_work_reply(p_entity uuid,p_replies jsonb) returns void
language sql security invoker set search_path='' as $$ select portal_private.reply_work(p_entity,p_replies) $$;
create function public.portal_report_publish(p_entity uuid,p_document uuid) returns void
language sql security invoker set search_path='' as $$ select portal_private.approve_report_document(p_entity,p_document) $$;
create function public.portal_financial_approve(p_entity uuid,p_period date,p_document uuid,p_revenue bigint,p_expenses bigint,p_net bigint) returns void
language sql security invoker set search_path='' as $$ select portal_private.approve_financials(p_entity,p_period,p_document,p_revenue,p_expenses,p_net) $$;
create function public.portal_realized_savings_approve(
  p_entity uuid,p_document uuid,p_period_end date,p_amount_cents bigint,p_source_note text
) returns void language sql security invoker set search_path='' as $$
  select portal_private.approve_realized_savings(p_entity,p_document,p_period_end,p_amount_cents,p_source_note)
$$;
create function public.portal_staff_workload() returns table(entity_id uuid,entity_name text,overdue bigint,unanswered bigint,month_due bigint,month_completed bigint,next_due date)
language sql security invoker set search_path='' as $$ select * from portal_private.staff_workload() $$;

revoke all on function portal_private.workflow_role(uuid,boolean) from public,anon,authenticated;
do $$
declare f regprocedure;
begin
  foreach f in array array[
    'portal_private.work_snapshot(uuid,integer,text[])'::regprocedure, 'public.portal_work_snapshot(uuid,integer,text[])'::regprocedure,
    'portal_private.create_work(uuid,text,text,text,date,bigint,uuid)'::regprocedure,'public.portal_work_create(uuid,text,text,text,date,bigint,uuid)'::regprocedure,
    'portal_private.import_transactions(uuid,jsonb)'::regprocedure,'public.portal_transactions_import(uuid,jsonb)'::regprocedure,
    'portal_private.work_history(uuid,uuid,timestamptz,uuid)'::regprocedure,'public.portal_work_history(uuid,uuid,timestamptz,uuid)'::regprocedure,
    'portal_private.reply_work(uuid,jsonb)'::regprocedure,'public.portal_work_reply(uuid,jsonb)'::regprocedure,
    'portal_private.approve_report_document(uuid,uuid)'::regprocedure,'public.portal_report_publish(uuid,uuid)'::regprocedure,
    'portal_private.approve_financials(uuid,date,uuid,bigint,bigint,bigint)'::regprocedure,'public.portal_financial_approve(uuid,date,uuid,bigint,bigint,bigint)'::regprocedure,
    'portal_private.approve_realized_savings(uuid,uuid,date,bigint,text)'::regprocedure,
    'public.portal_realized_savings_approve(uuid,uuid,date,bigint,text)'::regprocedure,
    'portal_private.staff_workload()'::regprocedure,'public.portal_staff_workload()'::regprocedure] loop
    execute format('revoke all on function %s from public,anon,authenticated',f);
    execute format('grant execute on function %s to authenticated',f);
  end loop;
end; $$;
commit;
