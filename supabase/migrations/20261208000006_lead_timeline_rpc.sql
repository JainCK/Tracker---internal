-- Migration 006: Read-only RPC exposing per-lead status changes from audit_log for active users (P6-2)

create function public.lead_status_history(p_lead uuid)
returns table (
  id bigint,
  at timestamptz,
  actor uuid,
  old_status_id uuid,
  new_status_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_active_user() then
    raise exception 'Unauthorized';
  end if;

  if not exists (
    select 1
    from public.leads l
    where l.id = p_lead
      and l.deleted_at is null
  ) then
    return;
  end if;

  return query
  select
    a.id,
    a.at,
    a.actor,
    nullif(a.changes -> 'status_id' ->> 'old', '')::uuid as old_status_id,
    nullif(a.changes -> 'status_id' ->> 'new', '')::uuid as new_status_id
  from public.audit_log a
  where a.table_name = 'leads'
    and a.row_id = p_lead
    and a.action = 'UPDATE'
    and a.changes ? 'status_id'
  order by a.at desc
  limit 100;
end;
$$;

revoke all on function public.lead_status_history(uuid) from anon;
grant execute on function public.lead_status_history(uuid) to authenticated;
