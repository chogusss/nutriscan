-- NutriScan AI v6: background Web Push notification infrastructure.
-- Apply after previous migrations. No existing data is removed.
begin;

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

commit;
