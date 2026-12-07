-- NutriScan AI: atomic notification queue claiming.
-- Apply after upgrade_v6_push_scheduler.sql.
begin;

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

commit;
