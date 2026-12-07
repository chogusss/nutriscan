-- NutriScan AI: opt-in administrator notification campaigns.
-- Apply after the previous v6 migrations.
begin;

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
