-- Migration 008: Single-query lead_tab_counts() RPC to replace 5 separate HEAD count requests

create or replace function public.lead_tab_counts()
returns table (
  today_count bigint,
  overdue_count bigint,
  upcoming_count bigint,
  all_count bigint,
  closed_count bigint
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_today date := public.today_ist();
  v_upcoming_end date := public.today_ist() + 7;
begin
  if not public.is_active_user() then
    raise exception 'Unauthorized';
  end if;

  return query
  select
    count(*) filter (
      where not coalesce(s.behavior = 'closed', false)
        and l.next_followup_date = v_today
    ) as today_count,
    count(*) filter (
      where not coalesce(s.behavior = 'closed', false)
        and l.next_followup_date < v_today
    ) as overdue_count,
    count(*) filter (
      where not coalesce(s.behavior = 'closed', false)
        and l.next_followup_date > v_today
        and l.next_followup_date <= v_upcoming_end
    ) as upcoming_count,
    count(*) as all_count,
    count(*) filter (
      where coalesce(s.behavior = 'closed', false)
    ) as closed_count
  from public.leads l
  join public.businesses b on b.id = l.business_id and b.deleted_at is null
  join public.contacts c on c.id = l.contact_id and c.deleted_at is null
  left join public.options s on s.id = l.status_id
  where l.deleted_at is null;
end;
$$;

revoke all on function public.lead_tab_counts() from anon;
grant execute on function public.lead_tab_counts() to authenticated;
