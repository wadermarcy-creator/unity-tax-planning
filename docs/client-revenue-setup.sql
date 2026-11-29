-- Review and run explicitly; not an automatic migration.
begin;
create table public.client_engagements (
 id uuid primary key default gen_random_uuid(),
 lead_id uuid references public.tax_leads(id) on delete restrict,
 client_name text not null check (char_length(client_name) between 1 and 200),
 plan text not null check(plan in ('Essential','Advanced','Private Advisory','Standalone')),
 monthly_fee numeric(12,2) not null check(monthly_fee>=0),
 initial_fee numeric(12,2) not null check(initial_fee>=0),
 signed_on date not null,
 starts_on date not null,
 ends_on date check(ends_on>=starts_on),
 status text not null check(status in ('Active','Paused','Ended')),
 payment_status text not null default 'Not recorded' check(payment_status in ('Not recorded','Current','Overdue')),
 created_at timestamptz not null default now(),
 check(plan<>'Standalone' or monthly_fee=0)
);
alter table public.client_engagements enable row level security;
revoke all on public.client_engagements from public, anon, authenticated;
grant select,insert,update on public.client_engagements to authenticated;
create policy engagement_read on public.client_engagements for select to authenticated using ((select auth.uid())='0781a63f-69ff-435b-9b82-3df205cd4662'::uuid);
create policy engagement_insert on public.client_engagements for insert to authenticated with check ((select auth.uid())='0781a63f-69ff-435b-9b82-3df205cd4662'::uuid);
create policy engagement_update on public.client_engagements for update to authenticated using ((select auth.uid())='0781a63f-69ff-435b-9b82-3df205cd4662'::uuid) with check ((select auth.uid())='0781a63f-69ff-435b-9b82-3df205cd4662'::uuid);
commit;
