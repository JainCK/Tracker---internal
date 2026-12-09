-- Migration 005: Skip pending follow-ups whenever a lead moves to a closed status (BR-6)

create function public.cancel_followups_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_behavior text;
begin
  if new.status_id is distinct from old.status_id and new.status_id is not null then
    select behavior into v_behavior
    from public.options
    where id = new.status_id;

    if v_behavior = 'closed' then
      update public.followups
      set state = 'skipped'
      where lead_id = new.id
        and state = 'pending';
    end if;
  end if;
  return null;
end;
$$;

create trigger leads_cancel_followups_on_close
after update of status_id on public.leads
for each row execute function public.cancel_followups_on_close();
