-- REVIEW ONLY: do not execute on shared production database without approval.
begin;
create table public.assessment_rate_limits (
 bucket text primary key,
 window_start timestamptz not null,
 hits integer not null check (hits > 0)
);
alter table public.assessment_rate_limits enable row level security;
revoke all on public.assessment_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on public.assessment_rate_limits to service_role;
create function public.consume_assessment_limit(p_bucket text,p_seconds integer,p_limit integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare n integer; t timestamptz := clock_timestamp();
begin
 if p_seconds not in (3600,86400) or p_limit not in (3,5) or length(p_bucket)>100 then raise exception 'Invalid limit'; end if;
 insert into public.assessment_rate_limits as b(bucket,window_start,hits) values(p_bucket,t,1)
 on conflict(bucket) do update set
 hits=case when b.window_start <= t-make_interval(secs=>p_seconds) then 1 else least(b.hits+1,p_limit+1) end,
 window_start=case when b.window_start <= t-make_interval(secs=>p_seconds) then t else b.window_start end
 returning hits into n;
 return n<=p_limit;
end;
$$;
revoke all on function public.consume_assessment_limit(text,integer,integer) from public, anon, authenticated;
grant execute on function public.consume_assessment_limit(text,integer,integer) to service_role;
commit;
-- Operational cleanup: delete rows older than 48 hours using a trusted scheduled job.
