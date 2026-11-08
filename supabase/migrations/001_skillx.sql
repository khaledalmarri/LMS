-- Run in the destination Supabase SQL editor only. Does not change the source DB.
begin;
create table if not exists public.waitlist (
  id serial primary key,
  full_name text not null, email text not null unique, career_goal text not null,
  career_goal_other text not null default '', phone text not null default '',
  user_agent text not null default '', source text not null default '', visitor_id text,
  situation text not null default '', weekly_hours text not null default '',
  top_feature text not null default '', pilot_interest text not null default '',
  country text not null default '', note text not null default '',
  consent boolean not null, created_at timestamptz not null default now()
);
create table if not exists public.visits (
  id uuid primary key, visitor_id uuid not null, utm_source text not null,
  device text not null, created_at timestamptz not null default now()
);
create index if not exists visits_channel_visitor_idx on public.visits(utm_source, visitor_id);
create table if not exists public.study_activity (
  id uuid primary key,
  event text not null check (event in ('study_started', 'exam_completed')),
  score integer,
  created_at timestamptz not null default now(),
  check ((event = 'study_started' and score is null) or
         (event = 'exam_completed' and score is not null and score between 0 and 5))
);
create table if not exists public.study_rate_limits (
  bucket text primary key, count integer not null,
  expires_at timestamptz not null
);
alter table public.waitlist enable row level security;
alter table public.visits enable row level security;
alter table public.study_activity enable row level security;
alter table public.study_rate_limits enable row level security;
-- No visitor policies. All browser reads/writes are denied, including admin data.
revoke all on public.waitlist, public.visits, public.study_activity, public.study_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on public.waitlist, public.visits, public.study_activity, public.study_rate_limits to service_role;
revoke all on sequence public.waitlist_id_seq from public, anon, authenticated;
grant usage, select on sequence public.waitlist_id_seq to service_role;

create or replace function public.consume_study_limit(p_key text, p_kind text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare
  hour_bucket text;
  day_bucket text;
  hour_limit integer;
  day_limit integer;
  hourly integer;
  daily integer;
  stamp timestamptz := now();
begin
  if p_kind not in ('ai', 'activity') or p_key !~ '^[a-f0-9]{64}$' then
    raise exception 'invalid limiter input';
  end if;
  hour_limit := case when p_kind = 'ai' then 5 else 120 end;
  day_limit := case when p_kind = 'ai' then 100 else 10000 end;
  hour_bucket := p_kind || ':' || p_key || ':' || floor(extract(epoch from stamp)/3600)::text;
  day_bucket := p_kind || ':global:' || floor(extract(epoch from stamp)/86400)::text;
  -- One short lock makes checking + consuming both budgets atomic across instances.
  perform pg_advisory_xact_lock(73918264);
  delete from public.study_rate_limits where expires_at < stamp;
  select count into hourly from public.study_rate_limits where bucket = hour_bucket;
  select count into daily from public.study_rate_limits where bucket = day_bucket;
  if coalesce(hourly,0) >= hour_limit or coalesce(daily,0) >= day_limit then return false; end if;
  insert into public.study_rate_limits(bucket,count,expires_at) values(hour_bucket,1,stamp + interval '2 hours')
    on conflict(bucket) do update set count = study_rate_limits.count + 1;
  insert into public.study_rate_limits(bucket,count,expires_at) values(day_bucket,1,stamp + interval '2 days')
    on conflict(bucket) do update set count = study_rate_limits.count + 1;
  return true;
end;
$$;
revoke all on function public.consume_study_limit(text,text) from public, anon, authenticated;
grant execute on function public.consume_study_limit(text,text) to service_role;
commit;
