-- NutriScan AI: authenticated device test notification queue.
-- Apply after the notification schema and queue migrations.
begin;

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

commit;
