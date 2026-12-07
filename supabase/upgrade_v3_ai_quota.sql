-- NutriScan AI: atomic, account-based AI usage limits.
-- Apply after reviewing the limits and upgrade_v2.sql.
begin;

create table if not exists public.ai_usage_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null check (feature in ('nutrition_chat','food_scan')),
  usage_date date not null,
  daily_count integer not null default 0 check (daily_count >= 0),
  minute_started_at timestamptz not null default now(),
  minute_count integer not null default 0 check (minute_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, feature, usage_date)
);

alter table public.ai_usage_limits enable row level security;
revoke all on table public.ai_usage_limits from public, anon, authenticated;

create index if not exists ai_usage_limits_date_idx on public.ai_usage_limits(usage_date);

create or replace function public.consume_ai_quota(p_feature text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
  v_day date := (v_now at time zone 'Asia/Jakarta')::date;
  v_daily_limit integer;
  v_minute_limit integer := 5;
  v_usage public.ai_usage_limits%rowtype;
  v_minute_count integer;
  v_minute_started timestamptz;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  case p_feature
    when 'nutrition_chat' then v_daily_limit := 30;
    when 'food_scan' then v_daily_limit := 50;
    else raise exception 'Unknown AI feature' using errcode = '22023';
  end case;

  insert into public.ai_usage_limits(user_id,feature,usage_date,minute_started_at)
  values(v_user,p_feature,v_day,v_now)
  on conflict (user_id,feature,usage_date) do nothing;

  select * into v_usage
  from public.ai_usage_limits
  where user_id=v_user and feature=p_feature and usage_date=v_day
  for update;

  if v_usage.daily_count >= v_daily_limit then
    return false;
  end if;

  if v_now >= v_usage.minute_started_at + interval '1 minute' then
    v_minute_count := 0;
    v_minute_started := v_now;
  else
    v_minute_count := v_usage.minute_count;
    v_minute_started := v_usage.minute_started_at;
  end if;

  if v_minute_count >= v_minute_limit then
    return false;
  end if;

  update public.ai_usage_limits
  set daily_count=daily_count+1,
      minute_count=v_minute_count+1,
      minute_started_at=v_minute_started,
      updated_at=v_now
  where user_id=v_user and feature=p_feature and usage_date=v_day;

  return true;
end;
$$;

revoke all on function public.consume_ai_quota(text) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(text) to authenticated;

create or replace function public.get_my_ai_usage()
returns table(feature text, used_today integer, daily_limit integer, remaining_today integer)
language sql
stable
security definer
set search_path = ''
as $$
  select limits.feature,
         coalesce(u.daily_count,0),
         limits.daily_limit,
         greatest(0,limits.daily_limit-coalesce(u.daily_count,0))
  from (values ('nutrition_chat'::text,30),('food_scan'::text,50)) as limits(feature,daily_limit)
  left join public.ai_usage_limits u
    on u.feature=limits.feature
   and u.user_id=auth.uid()
   and u.usage_date=(now() at time zone 'Asia/Jakarta')::date
  where auth.uid() is not null;
$$;

revoke all on function public.get_my_ai_usage() from public, anon, authenticated;
grant execute on function public.get_my_ai_usage() to authenticated;

commit;
