-- Migration 009: Mirror non-empty touchpoint notes into lead_notes and expose latest_note on lead_rows

create or replace view public.lead_rows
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
  coalesce(s.behavior = 'closed', false) as is_closed,
  ln.latest_note
from public.leads l
join public.businesses b on b.id = l.business_id and b.deleted_at is null
join public.contacts c on c.id = l.contact_id and c.deleted_at is null
left join public.options s on s.id = l.status_id
left join lateral (
  select n.body as latest_note
  from public.lead_notes n
  where n.lead_id = l.id
  order by n.created_at desc
  limit 1
) ln on true
where l.deleted_at is null;

create or replace function public.log_touchpoint(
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
  v_clean_note text;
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

  v_clean_note := nullif(trim(coalesce(p_note, '')), '');

  -- 1. Insert touchpoint and mirror non-empty notes into lead_notes
  insert into public.touchpoints (lead_id, channel, outcome, note, happened_at, created_by)
  values (p_lead, p_channel, p_outcome, v_clean_note, now(), auth.uid());

  if v_clean_note is not null then
    insert into public.lead_notes (lead_id, body, created_by)
    values (p_lead, v_clean_note, auth.uid());
  end if;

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

-- Backfill existing non-empty touchpoint notes into lead_notes idempotently
insert into public.lead_notes (lead_id, body, created_by, created_at)
select t.lead_id, trim(t.note), t.created_by, t.happened_at
from public.touchpoints t
where t.note is not null
  and length(trim(t.note)) > 0
  and not exists (
    select 1
    from public.lead_notes n
    where n.lead_id = t.lead_id
      and n.body = trim(t.note)
      and abs(extract(epoch from (n.created_at - t.happened_at))) < 5
  );
