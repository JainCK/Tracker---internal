-- Migration 004: Views, RPCs, and daily_notifications pg_cron (ARCHITECTURE §3.1, §3.3, §5)

create view public.lead_rows
with (security_invoker = true) as
select
  l.id,
  l.business_id,
  b.name as business_name,
  b.city,
  b.industry_id,
  b.industry_other,
  l.contact_id,
  c.full_name as contact_name,
  c.phone_e164,
  c.email,
  l.contact_role,
  l.status_id,
  l.call_stage_id,
  l.whatsapp_status_id,
  l.assigned_to,
  l.cold_attempts,
  l.next_followup_date,
  l.next_followup_channel,
  l.last_touch_at,
  l.updated_at,
  coalesce(s.behavior = 'closed', false) as is_closed
from public.leads l
join public.businesses b on b.id = l.business_id and b.deleted_at is null
join public.contacts c on c.id = l.contact_id and c.deleted_at is null
left join public.options s on s.id = l.status_id
where l.deleted_at is null;

revoke all on public.lead_rows from anon;
grant select on public.lead_rows to authenticated;

create function public.log_touchpoint(
  p_lead uuid,
  p_channel public.channel,
  p_outcome text,
  p_note text default null,
  p_next_date date default null,
  p_next_channel public.channel default null,
  p_status_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_lead record;
  v_status_key text;
  v_behavior text;
  v_call_stage_key text;
  v_call_stage_id uuid;
  v_wa_status_key text;
  v_wa_status_id uuid;
  v_cold_followup_id uuid;
  v_cold_attempts int;
  v_max_attempts int := 3;
  v_gap_days int := 3;
  v_next_date date := null;
  v_next_channel public.channel;
  v_suggest_close boolean := false;
  v_prompt_status boolean := false;
begin
  if not public.is_active_user() then
    raise exception 'Unauthorized';
  end if;

  select id, status_id, cold_attempts
  into v_lead
  from public.leads
  where id = p_lead
    and deleted_at is null
  for update;

  if not found then
    raise exception 'Lead not found';
  end if;

  -- 1. Insert touchpoint
  insert into public.touchpoints (lead_id, channel, outcome, note, happened_at, created_by)
  values (p_lead, p_channel, p_outcome, nullif(trim(coalesce(p_note, '')), ''), now(), auth.uid());

  -- 2. Close pending follow-ups
  update public.followups
  set state = 'done',
      completed_at = now()
  where lead_id = p_lead
    and state = 'pending';

  -- 3. Map outcome to call_stage / whatsapp_status and update last_touch_at
  if p_channel = 'call' then
    v_call_stage_key := case p_outcome
      when 'connected' then 'connected'
      when 'no_answer' then 'no_answer'
      when 'busy' then 'no_answer'
      when 'callback_requested' then 'callback'
      when 'not_interested' then 'done'
      when 'wrong_number' then 'done'
      else null
    end;
    if v_call_stage_key is not null then
      select id into v_call_stage_id
      from public.options
      where category = 'call_stage' and key = v_call_stage_key
      limit 1;
    end if;
  elsif p_channel = 'whatsapp' then
    v_wa_status_key := case p_outcome
      when 'sent' then 'sent'
      when 'delivered' then 'delivered'
      when 'replied' then 'replied'
      when 'no_response' then 'no_response'
      else null
    end;
    if v_wa_status_key is not null then
      select id into v_wa_status_id
      from public.options
      where category = 'whatsapp_status' and key = v_wa_status_key
      limit 1;
    end if;
  end if;

  update public.leads
  set last_touch_at = now(),
      call_stage_id = coalesce(v_call_stage_id, call_stage_id),
      whatsapp_status_id = coalesce(v_wa_status_id, whatsapp_status_id),
      status_id = coalesce(p_status_id, status_id)
  where id = p_lead
  returning status_id, cold_attempts
  into v_lead.status_id, v_cold_attempts;

  -- 4. Inspect effective status behavior
  select key, behavior
  into v_status_key, v_behavior
  from public.options
  where id = v_lead.status_id;

  if v_behavior = 'closed' then
    update public.followups
    set state = 'skipped'
    where lead_id = p_lead
      and state = 'pending';

    return jsonb_build_object(
      'suggest_close', false,
      'prompt_status', false,
      'next_followup_date', null,
      'cold_attempts', v_cold_attempts
    );
  end if;

  -- 5. Load settings & apply cold/warm rules
  select coalesce((value::text)::int, 3) into v_max_attempts
  from public.app_settings where key = 'cold_max_attempts';
  v_max_attempts := coalesce(v_max_attempts, 3);

  select coalesce((value::text)::int, 3) into v_gap_days
  from public.app_settings where key = 'cold_gap_days';
  v_gap_days := coalesce(v_gap_days, 3);

  if v_behavior = 'cold' and p_outcome in ('no_answer', 'no_response', 'busy') then
    v_cold_attempts := v_cold_attempts + 1;

    if v_status_key = 'new' then
      select id into v_cold_followup_id
      from public.options
      where category = 'lead_status' and key = 'cold_followup'
      limit 1;
    end if;

    update public.leads
    set cold_attempts = v_cold_attempts,
        status_id = coalesce(v_cold_followup_id, status_id)
    where id = p_lead;

    if v_cold_attempts < v_max_attempts then
      v_next_date := coalesce(p_next_date, public.today_ist() + v_gap_days);
      v_next_channel := coalesce(p_next_channel, p_channel);
      insert into public.followups (lead_id, due_date, channel, state, attempt_no, created_by)
      values (p_lead, v_next_date, v_next_channel, 'pending', v_cold_attempts, auth.uid());
    else
      v_suggest_close := true;
    end if;
  elsif p_outcome in ('replied', 'connected') then
    v_cold_attempts := 0;
    update public.leads
    set cold_attempts = 0
    where id = p_lead;

    v_prompt_status := true;
    if p_next_date is not null then
      v_next_date := p_next_date;
      v_next_channel := coalesce(p_next_channel, p_channel);
      insert into public.followups (lead_id, due_date, channel, state, created_by)
      values (p_lead, v_next_date, v_next_channel, 'pending', auth.uid());
    end if;
  else
    if p_next_date is not null then
      v_next_date := p_next_date;
      v_next_channel := coalesce(p_next_channel, p_channel);
      insert into public.followups (lead_id, due_date, channel, state, created_by)
      values (p_lead, v_next_date, v_next_channel, 'pending', auth.uid());
    end if;
  end if;

  return jsonb_build_object(
    'suggest_close', v_suggest_close,
    'prompt_status', v_prompt_status,
    'next_followup_date', v_next_date,
    'cold_attempts', v_cold_attempts
  );
end;
$$;

create function public.set_next_followup(
  p_lead uuid,
  p_date date,
  p_channel public.channel default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_fu_id uuid;
begin
  if not public.is_active_user() then
    raise exception 'Unauthorized';
  end if;

  if p_date is null then
    update public.followups
    set state = 'skipped'
    where lead_id = p_lead
      and state = 'pending';
    return;
  end if;

  select id into v_fu_id
  from public.followups
  where lead_id = p_lead
    and state = 'pending'
  order by due_date asc, created_at asc
  limit 1
  for update;

  if found then
    update public.followups
    set due_date = p_date,
        channel = coalesce(p_channel, channel)
    where id = v_fu_id;
  else
    insert into public.followups (lead_id, due_date, channel, state, created_by)
    values (p_lead, p_date, coalesce(p_channel, 'call'::public.channel), 'pending', auth.uid());
  end if;
end;
$$;

create function public.find_duplicates(
  p_phone text default null,
  p_email text default null,
  p_business text default null
)
returns table (
  lead_id uuid,
  business_name text,
  contact_name text,
  reason text,
  score real
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with norm as (
    select
      nullif(trim(p_phone), '') as phone,
      nullif(lower(trim(p_email)), '') as email,
      regexp_replace(lower(coalesce(p_business, '')), '[^a-z0-9]', '', 'g') as biz_norm
  ),
  matches as (
    select
      l.id as lead_id,
      b.name as business_name,
      c.full_name as contact_name,
      case
        when norm.phone is not null and c.phone_e164 = norm.phone then 'phone'
        when norm.email is not null and lower(c.email) = norm.email then 'email'
        else 'business'
      end as reason,
      case
        when norm.phone is not null and c.phone_e164 = norm.phone then 1.0::real
        when norm.email is not null and lower(c.email) = norm.email then 1.0::real
        else similarity(b.name_norm, norm.biz_norm)::real
      end as score
    from public.leads l
    join public.businesses b on b.id = l.business_id and b.deleted_at is null
    join public.contacts c on c.id = l.contact_id and c.deleted_at is null
    cross join norm
    where l.deleted_at is null
      and (
        (norm.phone is not null and c.phone_e164 = norm.phone)
        or (norm.email is not null and lower(c.email) = norm.email)
        or (length(norm.biz_norm) >= 3 and similarity(b.name_norm, norm.biz_norm) > 0.6)
      )
  )
  select m.lead_id, m.business_name, m.contact_name, m.reason, m.score
  from matches m
  order by m.score desc
  limit 10;
$$;

create function public.generate_daily_notifications()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := public.today_ist();
  v_user_role_count int;
  v_single_bdm_id uuid;
  v_user record;
  v_due_count int;
  v_overdue_count int;
  v_team_overdue int;
begin
  select count(*) into v_user_role_count
  from public.profiles
  where role = 'user' and is_active = true;

  if v_user_role_count = 1 then
    select id into v_single_bdm_id
    from public.profiles
    where role = 'user' and is_active = true
    limit 1;
  end if;

  for v_user in
    select id, role
    from public.profiles
    where is_active = true
  loop
    select
      count(*) filter (where l.next_followup_date = v_today),
      count(*) filter (where l.next_followup_date < v_today)
    into v_due_count, v_overdue_count
    from public.leads l
    left join public.options s on s.id = l.status_id
    where l.deleted_at is null
      and coalesce(s.behavior, '') <> 'closed'
      and l.next_followup_date is not null
      and (
        l.assigned_to = v_user.id
        or (l.assigned_to is null and v_user.id = v_single_bdm_id)
      );

    if v_due_count > 0 and not exists (
      select 1 from public.notifications n
      where n.user_id = v_user.id
        and n.kind = 'followup_due'
        and (n.created_at at time zone 'Asia/Kolkata')::date = v_today
    ) then
      insert into public.notifications (user_id, kind, message)
      values (
        v_user.id,
        'followup_due',
        v_due_count || ' follow-up(s) due today'
      );
    end if;

    if v_overdue_count > 0 and not exists (
      select 1 from public.notifications n
      where n.user_id = v_user.id
        and n.kind = 'overdue'
        and (n.created_at at time zone 'Asia/Kolkata')::date = v_today
    ) then
      insert into public.notifications (user_id, kind, message)
      values (
        v_user.id,
        'overdue',
        v_overdue_count || ' overdue follow-up(s)'
      );
    end if;
  end loop;

  select count(*)
  into v_team_overdue
  from public.leads l
  left join public.options s on s.id = l.status_id
  where l.deleted_at is null
    and coalesce(s.behavior, '') <> 'closed'
    and l.next_followup_date < v_today;

  if v_team_overdue > 0 then
    for v_user in
      select id from public.profiles where role = 'admin' and is_active = true
    loop
      if not exists (
        select 1 from public.notifications n
        where n.user_id = v_user.id
          and n.kind = 'team_overdue'
          and (n.created_at at time zone 'Asia/Kolkata')::date = v_today
      ) then
        insert into public.notifications (user_id, kind, message)
        values (
          v_user.id,
          'team_overdue',
          'Team summary: ' || v_team_overdue || ' overdue follow-up(s)'
        );
      end if;
    end loop;
  end if;
end;
$$;

create function public.team_overview(p_from date, p_to date)
returns table (
  user_id uuid,
  full_name text,
  role public.app_role,
  calls_count bigint,
  emails_count bigint,
  whatsapp_count bigint,
  meetings_count bigint,
  touchpoints_total bigint,
  followups_done bigint,
  overdue_count bigint,
  leads_by_status jsonb
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden';
  end if;

  return query
  with touch_stats as (
    select
      t.created_by as uid,
      count(*) filter (where t.channel = 'call') as calls_count,
      count(*) filter (where t.channel = 'email') as emails_count,
      count(*) filter (where t.channel = 'whatsapp') as whatsapp_count,
      count(*) filter (where t.channel = 'meeting') as meetings_count,
      count(*) as touchpoints_total
    from public.touchpoints t
    where (t.happened_at at time zone 'Asia/Kolkata')::date between p_from and p_to
    group by t.created_by
  ),
  fu_stats as (
    select
      l.assigned_to as uid,
      count(*) filter (
        where f.state = 'done'
          and (f.completed_at at time zone 'Asia/Kolkata')::date between p_from and p_to
      ) as followups_done
    from public.followups f
    join public.leads l on l.id = f.lead_id and l.deleted_at is null
    group by l.assigned_to
  ),
  overdue_stats as (
    select
      l.assigned_to as uid,
      count(*) as overdue_count
    from public.leads l
    left join public.options s on s.id = l.status_id
    where l.deleted_at is null
      and coalesce(s.behavior, '') <> 'closed'
      and l.next_followup_date < public.today_ist()
    group by l.assigned_to
  ),
  status_counts as (
    select
      l.assigned_to as uid,
      coalesce(s.label, 'Unset') as status_label,
      count(*) as cnt
    from public.leads l
    left join public.options s on s.id = l.status_id
    where l.deleted_at is null
    group by l.assigned_to, coalesce(s.label, 'Unset')
  ),
  status_agg as (
    select
      sc.uid,
      jsonb_object_agg(sc.status_label, sc.cnt) as leads_by_status
    from status_counts sc
    group by sc.uid
  )
  select
    p.id as user_id,
    p.full_name,
    p.role,
    coalesce(ts.calls_count, 0) as calls_count,
    coalesce(ts.emails_count, 0) as emails_count,
    coalesce(ts.whatsapp_count, 0) as whatsapp_count,
    coalesce(ts.meetings_count, 0) as meetings_count,
    coalesce(ts.touchpoints_total, 0) as touchpoints_total,
    coalesce(fs.followups_done, 0) as followups_done,
    coalesce(os.overdue_count, 0) as overdue_count,
    coalesce(sa.leads_by_status, '{}'::jsonb) as leads_by_status
  from public.profiles p
  left join touch_stats ts on ts.uid = p.id
  left join fu_stats fs on fs.uid = p.id
  left join overdue_stats os on os.uid = p.id
  left join status_agg sa on sa.uid = p.id
  where p.is_active = true
  order by p.full_name asc;
end;
$$;

-- Tighten function permissions (no anon execution; generate_daily_notifications cron-only)
revoke all on function public.today_ist() from anon;
grant execute on function public.today_ist() to authenticated;

revoke all on function public.log_touchpoint(uuid, public.channel, text, text, date, public.channel, uuid) from anon;
grant execute on function public.log_touchpoint(uuid, public.channel, text, text, date, public.channel, uuid) to authenticated;

revoke all on function public.set_next_followup(uuid, date, public.channel) from anon;
grant execute on function public.set_next_followup(uuid, date, public.channel) to authenticated;

revoke all on function public.find_duplicates(text, text, text) from anon;
grant execute on function public.find_duplicates(text, text, text) to authenticated;

revoke all on function public.team_overview(date, date) from anon;
grant execute on function public.team_overview(date, date) to authenticated;

revoke all on function public.generate_daily_notifications() from public, anon, authenticated;

-- Schedule daily_notifications at 03:30 UTC (09:00 IST)
do $$
begin
  perform cron.unschedule('daily_notifications');
exception
  when others then null;
end;
$$;

select cron.schedule(
  'daily_notifications',
  '30 3 * * *',
  $$select public.generate_daily_notifications();$$
);
