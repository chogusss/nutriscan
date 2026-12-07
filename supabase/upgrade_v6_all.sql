-- NutriScan AI V6 combined migration
-- Apply after required previous migrations.
begin;

do $$ begin if to_regclass('public.wellness_preferences') is null or to_regclass('public.water_reminders') is null or to_regclass('public.user_settings') is null or to_regprocedure('public.set_updated_at()') is null then raise exception 'Required previous migrations are missing'; end if; end $$;

-- upgrade_v6_push_notifications.sql
-- NutriScan AI v6: background Web Push notification infrastructure.
-- Apply after previous migrations. No existing data is removed.

create table if not exists public.push_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  quiet_hours_enabled boolean not null default false,
  quiet_start time not null default '22:00',
  quiet_end time not null default '07:00',
  broadcast_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (quiet_start <> quiet_end)
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) between 10 and 2048),
  p256dh text not null check (char_length(p256dh) between 1 and 256),
  auth_secret text not null check (char_length(auth_secret) between 1 and 128),
  device_name text not null default 'Browser' check (char_length(device_name) <= 120),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists idx_push_subscriptions_user on public.push_subscriptions(user_id) where enabled;

create table if not exists public.notification_campaigns (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references auth.users(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 100),
  body text not null check (char_length(trim(body)) between 1 and 300),
  route text not null default '/app' check (route in ('/app','/app/water','/app/diary','/app/meal-planner','/app/report','/app/body-progress','/app/goals','/app/settings')),
  status text not null default 'draft' check (status in ('draft','queued','processing','completed','cancelled','failed')),
  scheduled_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.notification_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_key text not null check (char_length(event_key) <= 200),
  kind text not null check (kind in ('water','breakfast','lunch','dinner','diary','body','nutrition','summary','broadcast','test')),
  title text not null check (char_length(title) <= 100),
  body text not null check (char_length(body) <= 300),
  route text not null default '/app' check (route in ('/app','/app/water','/app/diary','/app/meal-planner','/app/report','/app/body-progress','/app/goals','/app/settings')),
  scheduled_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  campaign_id uuid references public.notification_campaigns(id) on delete set null,
  unique(user_id,event_key)
);
create index if not exists idx_notification_history_user on public.notification_history(user_id,created_at desc);

create table if not exists public.notification_deliveries (
  notification_id uuid not null references public.notification_history(id) on delete cascade,
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','processing','sent','failed','expired','cancelled')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  lease_until timestamptz,
  sent_at timestamptz,
  error_code text,
  created_at timestamptz not null default now(),
  primary key(notification_id,subscription_id)
);
create index if not exists idx_notification_delivery_queue on public.notification_deliveries(next_attempt_at) where status in ('pending','processing');

alter table public.push_preferences enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notification_history enable row level security;
alter table public.notification_deliveries enable row level security;
alter table public.notification_campaigns enable row level security;

-- Raw subscription credentials and delivery queues are server-only.
revoke all on public.push_subscriptions, public.notification_deliveries, public.notification_campaigns from public, anon, authenticated;
grant select,insert,update,delete on public.push_subscriptions, public.notification_deliveries, public.notification_campaigns to service_role;

revoke all on public.push_preferences, public.notification_history from public, anon, authenticated;
grant select,insert,update,delete on public.push_preferences to authenticated,service_role;
grant select on public.notification_history to authenticated;
grant select,insert,update,delete on public.notification_history to service_role;

drop policy if exists push_preferences_owner on public.push_preferences;
create policy push_preferences_owner on public.push_preferences for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists notification_history_owner on public.notification_history;
create policy notification_history_owner on public.notification_history for select to authenticated using (user_id = auth.uid());

drop trigger if exists push_preferences_updated_at on public.push_preferences;
create trigger push_preferences_updated_at before update on public.push_preferences for each row execute function public.set_updated_at();
drop trigger if exists push_subscriptions_updated_at on public.push_subscriptions;
create trigger push_subscriptions_updated_at before update on public.push_subscriptions for each row execute function public.set_updated_at();

-- upgrade_v6_push_scheduler.sql
-- NutriScan AI: server-side reminder scheduling.
-- Apply after upgrade_v6_push_notifications.sql.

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

-- upgrade_v6_push_queue.sql
-- NutriScan AI: atomic notification queue claiming.
-- Apply after upgrade_v6_push_scheduler.sql.

create or replace function public.claim_push_deliveries(p_limit integer default 30)
returns table (
  notification_id uuid,
  subscription_id uuid,
  user_id uuid,
  endpoint text,
  p256dh text,
  auth_secret text,
  kind text,
  title text,
  body text,
  route text,
  event_key text,
  attempts integer,
  lease_until timestamptz,
  expires_at timestamptz
)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.notification_deliveries q
  set status='expired',lease_until=null
  from public.notification_history n
  where q.notification_id=n.id
    and q.status in ('pending','processing')
    and n.expires_at<=now()
    and (q.lease_until is null or q.lease_until<=now());

  update public.notification_deliveries q
  set status='failed',lease_until=null,error_code='attempt_limit'
  where q.status in ('pending','processing')
    and q.attempts>=3
    and (q.lease_until is null or q.lease_until<=now());

  return query
  with candidates as (
    select q.notification_id,q.subscription_id
    from public.notification_deliveries q
    join public.notification_history n on n.id=q.notification_id
    join public.push_subscriptions d on d.id=q.subscription_id and d.user_id=n.user_id
    join public.user_settings s on s.user_id=n.user_id
    join pg_catalog.pg_timezone_names z on z.name=s.timezone
    left join public.push_preferences p on p.user_id=n.user_id
    left join public.notification_campaigns c on c.id=n.campaign_id
    where q.status in ('pending','processing')
      and q.next_attempt_at<=now()
      and (q.lease_until is null or q.lease_until<=now())
      and q.attempts<3
      and n.scheduled_at<=now()
      and n.expires_at>now()
      and d.enabled=true
      and s.notifications_enabled=true
      and (n.kind<>'broadcast' or (coalesce(p.broadcast_enabled,false) and c.status in ('queued','processing')))
      and (n.kind='test' or not coalesce(p.quiet_hours_enabled,false) or not (
        (p.quiet_start<p.quiet_end and (now() at time zone z.name)::time>=p.quiet_start and (now() at time zone z.name)::time<p.quiet_end)
        or (p.quiet_start>p.quiet_end and ((now() at time zone z.name)::time>=p.quiet_start or (now() at time zone z.name)::time<p.quiet_end))
      ))
    order by q.next_attempt_at,n.created_at
    limit least(50,greatest(1,coalesce(p_limit,30)))
    for update of q skip locked
  ), claimed as (
    update public.notification_deliveries q
    set status='processing',attempts=q.attempts+1,lease_until=now()+interval '2 minutes'
    from candidates x
    where q.notification_id=x.notification_id and q.subscription_id=x.subscription_id
    returning q.notification_id,q.subscription_id,q.attempts,q.lease_until
  )
  select x.notification_id,x.subscription_id,n.user_id,d.endpoint,d.p256dh,d.auth_secret,n.kind,n.title,n.body,n.route,n.event_key,x.attempts,x.lease_until,n.expires_at
  from claimed x
  join public.notification_history n on n.id=x.notification_id
  join public.push_subscriptions d on d.id=x.subscription_id and d.user_id=n.user_id;
end;
$$;

revoke all on function public.claim_push_deliveries(integer) from public,anon,authenticated;
grant execute on function public.claim_push_deliveries(integer) to service_role;

-- upgrade_v6_push_test.sql
-- NutriScan AI: authenticated device test notification queue.
-- Apply after the notification schema and queue migrations.

create or replace function public.enqueue_test_notification(p_user_id uuid,p_subscription_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_language text;
  v_event_key text;
begin
  select s.language into v_language
  from public.user_settings s
  join public.push_subscriptions d on d.user_id=s.user_id
  where s.user_id=p_user_id and d.id=p_subscription_id
    and d.enabled=true and s.notifications_enabled=true;
  if not found then
    raise exception 'Device is not registered or notifications are disabled' using errcode='42501';
  end if;

  v_event_key := 'test:' || floor(extract(epoch from now())/60)::bigint::text;

  insert into public.notification_history(user_id,event_key,kind,title,body,route,scheduled_at,expires_at)
  values(p_user_id,v_event_key,'test','NutriScan AI',
    case when v_language='en' then 'Background notification test. Your device can receive reminders from NutriScan AI.'
    else 'Uji notifikasi latar belakang. Perangkat Anda dapat menerima pengingat dari NutriScan AI.' end,
    '/app/settings',now(),now()+interval '5 minutes')
  on conflict(user_id,event_key) do nothing
  returning id into v_id;

  if v_id is null then
    raise exception 'Only one test notification per minute is allowed' using errcode='P0001';
  end if;

  insert into public.notification_deliveries(notification_id,subscription_id)
  values(v_id,p_subscription_id);
  return v_id;
end;
$$;

revoke all on function public.enqueue_test_notification(uuid,uuid) from public,anon,authenticated;
grant execute on function public.enqueue_test_notification(uuid,uuid) to service_role;

-- upgrade_v6_push_campaigns.sql
-- NutriScan AI: opt-in administrator notification campaigns.
-- Apply after the previous v6 migrations.

create or replace function public.enqueue_due_campaigns()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  campaign record;
  batch_count integer;
  total_count integer := 0;
begin
  update public.notification_campaigns c
  set status='completed'
  where c.status in ('queued','processing')
    and c.scheduled_at + interval '24 hours' <= now();

  for campaign in
    select c.* from public.notification_campaigns c
    where c.status in ('queued','processing')
      and c.scheduled_at <= now()
      and c.scheduled_at + interval '24 hours' > now()
      and exists (
        select 1
        from public.user_settings s
        join public.push_preferences p on p.user_id=s.user_id
        join pg_catalog.pg_timezone_names z on z.name=s.timezone
        where s.notifications_enabled=true
          and p.broadcast_enabled=true
          and exists (select 1 from public.push_subscriptions d where d.user_id=s.user_id and d.enabled=true and d.created_at<=c.scheduled_at)
          and not exists (select 1 from public.notification_history n where n.user_id=s.user_id and n.event_key='broadcast:'||c.id::text)
          and not (p.quiet_hours_enabled and (
            (p.quiet_start<p.quiet_end and (now() at time zone z.name)::time>=p.quiet_start and (now() at time zone z.name)::time<p.quiet_end)
            or (p.quiet_start>p.quiet_end and ((now() at time zone z.name)::time>=p.quiet_start or (now() at time zone z.name)::time<p.quiet_end))
          ))
      )
    order by c.scheduled_at,c.id
    limit 5
    for update skip locked
  loop
    update public.notification_campaigns set status='processing' where id=campaign.id;

    with recipients as (
      select s.user_id
      from public.user_settings s
      join public.push_preferences p on p.user_id=s.user_id
      join pg_catalog.pg_timezone_names z on z.name=s.timezone
      where s.notifications_enabled=true and p.broadcast_enabled=true
        and exists(select 1 from public.push_subscriptions d where d.user_id=s.user_id and d.enabled=true and d.created_at<=campaign.scheduled_at)
        and not exists(select 1 from public.notification_history n where n.user_id=s.user_id and n.event_key='broadcast:'||campaign.id::text)
        and not (p.quiet_hours_enabled and (
          (p.quiet_start<p.quiet_end and (now() at time zone z.name)::time>=p.quiet_start and (now() at time zone z.name)::time<p.quiet_end)
          or (p.quiet_start>p.quiet_end and ((now() at time zone z.name)::time>=p.quiet_start or (now() at time zone z.name)::time<p.quiet_end))
        ))
      order by s.user_id
      limit 100
    ), inserted as (
      insert into public.notification_history(user_id,event_key,kind,title,body,route,scheduled_at,expires_at,campaign_id)
      select user_id,'broadcast:'||campaign.id::text,'broadcast',campaign.title,campaign.body,campaign.route,campaign.scheduled_at,campaign.scheduled_at+interval '24 hours',campaign.id
      from recipients
      on conflict(user_id,event_key) do nothing
      returning id,user_id
    )
    insert into public.notification_deliveries(notification_id,subscription_id)
    select n.id,d.id from inserted n
    join public.push_subscriptions d on d.user_id=n.user_id
    where d.enabled=true and d.created_at<=campaign.scheduled_at
    on conflict do nothing;

    get diagnostics batch_count = row_count;
    total_count := total_count + batch_count;
  end loop;
  return total_count;
end;
$$;

revoke all on function public.enqueue_due_campaigns() from public,anon,authenticated;
grant execute on function public.enqueue_due_campaigns() to service_role;

commit;
