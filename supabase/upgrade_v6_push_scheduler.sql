-- NutriScan AI: server-side reminder scheduling.
-- Apply after upgrade_v6_push_notifications.sql.
begin;

create or replace function public.enqueue_due_notifications()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  queued_count integer;
begin
  with accounts as (
    select s.user_id, s.language, z.name as timezone,
      coalesce(p.quiet_hours_enabled,false) as quiet_enabled,
      p.quiet_start, p.quiet_end,
      w.is_enabled as water_enabled, w.interval_minutes,
      w.start_time, w.end_time,
      f.meal_reminders_enabled, f.breakfast_time, f.lunch_time, f.dinner_time,
      f.diary_reminder_enabled, f.diary_reminder_time
    from public.user_settings s
    join pg_catalog.pg_timezone_names z on z.name = s.timezone
    left join public.push_preferences p on p.user_id = s.user_id
    left join public.water_reminders w on w.user_id = s.user_id
    left join public.wellness_preferences f on f.user_id = s.user_id
    where s.notifications_enabled = true
      and exists (select 1 from public.push_subscriptions d where d.user_id=s.user_id and d.enabled)
  ), slots as (
    select a.*, slot as scheduled_at,
      slot at time zone a.timezone as local_slot,
      (now() at time zone a.timezone)::time as current_local_time
    from accounts a
    cross join lateral generate_series(date_trunc('minute',now()) - interval '4 minutes',date_trunc('minute',now()),interval '1 minute') slot
  ), clock_values as (
    select s.*, local_slot::time as local_time,
      mod((extract(epoch from local_slot::time)/60)::integer - (extract(epoch from start_time)/60)::integer + 1440,1440) as water_elapsed
    from slots s
  ), due as (
    select c.*, r.kind
    from clock_values c
    cross join lateral (values
      ('water',coalesce(c.water_enabled,false) and c.interval_minutes between 15 and 1440 and c.start_time <> c.end_time and c.water_elapsed > 0 and mod(c.water_elapsed,greatest(1,c.interval_minutes))=0 and ((c.start_time<c.end_time and c.local_time between c.start_time and c.end_time) or (c.start_time>c.end_time and (c.local_time>=c.start_time or c.local_time<=c.end_time)))),
      ('breakfast',coalesce(c.meal_reminders_enabled,false) and c.local_time=c.breakfast_time),
      ('lunch',coalesce(c.meal_reminders_enabled,false) and c.local_time=c.lunch_time),
      ('dinner',coalesce(c.meal_reminders_enabled,false) and c.local_time=c.dinner_time),
      ('diary',coalesce(c.diary_reminder_enabled,false) and c.local_time=c.diary_reminder_time)
    ) r(kind,is_due)
    where r.is_due
      and not (c.quiet_enabled and ((c.quiet_start<c.quiet_end and (c.local_time>=c.quiet_start and c.local_time<c.quiet_end or c.current_local_time>=c.quiet_start and c.current_local_time<c.quiet_end)) or (c.quiet_start>c.quiet_end and (c.local_time>=c.quiet_start or c.local_time<c.quiet_end or c.current_local_time>=c.quiet_start or c.current_local_time<c.quiet_end))))
      and exists (select 1 from public.push_subscriptions d where d.user_id=c.user_id and d.enabled and d.created_at<=c.scheduled_at)
  ), inserted as (
    insert into public.notification_history(user_id,event_key,kind,title,body,route,scheduled_at,expires_at)
    select user_id,kind || ':' || to_char(local_slot,'YYYY-MM-DD HH24:MI'),kind,
      case when language='en' then case kind when 'water' then 'Hydration reminder' when 'breakfast' then 'Breakfast reminder' when 'lunch' then 'Lunch reminder' when 'dinner' then 'Dinner reminder' else 'Food diary reminder' end
      else case kind when 'water' then 'Waktunya minum air' when 'breakfast' then 'Pengingat sarapan' when 'lunch' then 'Pengingat makan siang' when 'dinner' then 'Pengingat makan malam' else 'Pengingat Food Diary' end end,
      case when language='en' then case kind when 'water' then 'Take a moment to drink water according to your needs.' when 'diary' then 'Review your daily food records.' else 'It is time for your scheduled meal.' end
      else case kind when 'water' then 'Luangkan waktu untuk minum air sesuai kebutuhan tubuh Anda.' when 'diary' then 'Tinjau catatan makanan harian Anda.' else 'Jadwal makan Anda telah tiba.' end end,
      case kind when 'water' then '/app/water' when 'diary' then '/app/diary' else '/app/meal-planner' end,
      scheduled_at,scheduled_at+interval '10 minutes'
    from due
    on conflict(user_id,event_key) do nothing
    returning id,user_id,scheduled_at
  )
  insert into public.notification_deliveries(notification_id,subscription_id)
  select n.id,d.id from inserted n join public.push_subscriptions d on d.user_id=n.user_id
  where d.enabled and d.created_at<=n.scheduled_at
  on conflict do nothing;
  get diagnostics queued_count = row_count;
  return queued_count;
end;
$$;

revoke all on function public.enqueue_due_notifications() from public,anon,authenticated;
grant execute on function public.enqueue_due_notifications() to service_role;

commit;
