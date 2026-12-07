-- NutriScan AI v4: admin monitoring and authorization hardening.
-- Requires schema.sql, upgrade_v2.sql and upgrade_v3_ai_quota.sql.
-- Review and test in a staging database before production deployment.

begin;

-- Prevent users from inserting their own profile with administrator privileges.
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
for insert to authenticated
with check (
  (id = auth.uid() and role = 'user')
  or public.is_admin()
);

-- Protect roles from unauthorized changes while retaining trusted SQL maintenance.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    if current_user in ('authenticated', 'anon') and not public.is_admin() then
      raise exception 'Role modification is forbidden' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- Ensure that a food log cannot reference another user's scan.
create or replace function public.validate_food_log_scan_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.food_scan_id is not null and not exists (
    select 1 from public.food_scans s
    where s.id = new.food_scan_id and s.user_id = new.user_id
  ) then
    raise exception 'Invalid food scan reference' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists validate_food_log_scan_owner on public.food_logs;
create trigger validate_food_log_scan_owner
before insert or update of food_scan_id, user_id on public.food_logs
for each row execute function public.validate_food_log_scan_owner();

-- Restrict administrator RPC execution to authenticated sessions.
revoke all on function public.admin_user_stats(text,text) from public, anon;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_user_stats(text,text) to authenticated;
grant execute on function public.admin_overview() to authenticated;

-- Aggregate AI quota consumption without exposing message contents or food photos.
create or replace function public.admin_ai_usage(p_days integer default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days integer := least(90, greatest(1, coalesce(p_days,7)));
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_start date;
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  v_start := v_today - (v_days - 1);

  with usage_rows as (
    select user_id, feature, usage_date, daily_count
    from public.ai_usage_limits
    where usage_date between v_start and v_today
  ),
  daily as (
    select (v_start + series.day_offset)::date as usage_date,
           coalesce(sum(u.daily_count) filter (where u.feature = 'food_scan'),0) as food_scan,
           coalesce(sum(u.daily_count) filter (where u.feature = 'nutrition_chat'),0) as nutrition_chat,
           count(distinct u.user_id) filter (where u.daily_count > 0) as active_accounts
    from generate_series(0,v_days-1) as series(day_offset)
    left join usage_rows u on u.usage_date = v_start + series.day_offset
    group by series.day_offset
  )
  select jsonb_build_object(
    'timezone','Asia/Jakarta',
    'start_date',v_start,
    'end_date',v_today,
    'period_days',v_days,
    'total_requests',coalesce((select sum(daily_count) from usage_rows),0),
    'scan_requests',coalesce((select sum(daily_count) from usage_rows where feature='food_scan'),0),
    'chat_requests',coalesce((select sum(daily_count) from usage_rows where feature='nutrition_chat'),0),
    'active_accounts',(select count(distinct user_id) from usage_rows where daily_count > 0),
    'requests_today',coalesce((select sum(daily_count) from usage_rows where usage_date=v_today),0),
    'scan_requests_today',coalesce((select sum(daily_count) from usage_rows where usage_date=v_today and feature='food_scan'),0),
    'chat_requests_today',coalesce((select sum(daily_count) from usage_rows where usage_date=v_today and feature='nutrition_chat'),0),
    'accounts_at_scan_limit',(select count(*) from usage_rows where usage_date=v_today and feature='food_scan' and daily_count >= 50),
    'accounts_at_chat_limit',(select count(*) from usage_rows where usage_date=v_today and feature='nutrition_chat' and daily_count >= 30),
    'limits',jsonb_build_object('food_scan_daily',50,'nutrition_chat_daily',30,'per_feature_per_minute',5),
    'daily',coalesce((select jsonb_agg(to_jsonb(d) order by d.usage_date) from daily d),'[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.admin_ai_usage(integer) from public, anon, authenticated;
grant execute on function public.admin_ai_usage(integer) to authenticated;

-- Align new registration defaults with explicit notification preferences.
alter table public.water_reminders alter column is_enabled set default false;
alter table public.user_settings alter column notifications_enabled set default false;

-- Permit persistent dark mode without removing existing preferences.
alter table public.user_settings drop constraint if exists user_settings_theme_check;
alter table public.user_settings add constraint user_settings_theme_check
check (theme in ('light','dark','auto'));

commit;
