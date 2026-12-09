-- Migration 002: Helper functions and triggers (ARCHITECTURE §3.2, SECURITY §3)

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and is_active = true
  );
$$;

create function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_active = true
  );
$$;

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger businesses_updated_at
before update on public.businesses
for each row execute function public.set_updated_at();

create trigger contacts_updated_at
before update on public.contacts
for each row execute function public.set_updated_at();

create trigger leads_updated_at
before update on public.leads
for each row execute function public.set_updated_at();

create function public.audit_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_changes jsonb := '{}'::jsonb;
  v_key text;
  v_row_id uuid := null;
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    if v_new ? 'id' then
      v_row_id := (v_new->>'id')::uuid;
    end if;
    insert into public.audit_log (table_name, row_id, action, changes, actor)
    values (tg_table_name, v_row_id, 'INSERT', v_new, auth.uid());
    return new;
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    if v_new ? 'id' then
      v_row_id := (v_new->>'id')::uuid;
    end if;
    for v_key in select jsonb_object_keys(v_new) loop
      if v_key = 'updated_at' then
        continue;
      end if;
      if (v_new -> v_key) is distinct from (v_old -> v_key) then
        v_changes := v_changes || jsonb_build_object(
          v_key,
          jsonb_build_object('old', v_old -> v_key, 'new', v_new -> v_key)
        );
      end if;
    end loop;
    if v_changes <> '{}'::jsonb then
      if tg_table_name = 'app_settings' and v_new ? 'key' then
        v_changes := v_changes || jsonb_build_object('key', v_new -> 'key');
      end if;
      insert into public.audit_log (table_name, row_id, action, changes, actor)
      values (tg_table_name, v_row_id, 'UPDATE', v_changes, auth.uid());
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    v_old := to_jsonb(old);
    if v_old ? 'id' then
      v_row_id := (v_old->>'id')::uuid;
    end if;
    insert into public.audit_log (table_name, row_id, action, changes, actor)
    values (tg_table_name, v_row_id, 'DELETE', v_old, auth.uid());
    return old;
  end if;
  return null;
end;
$$;

create trigger audit_leads after insert or update or delete on public.leads
for each row execute function public.audit_trigger();

create trigger audit_businesses after insert or update or delete on public.businesses
for each row execute function public.audit_trigger();

create trigger audit_contacts after insert or update or delete on public.contacts
for each row execute function public.audit_trigger();

create trigger audit_followups after insert or update or delete on public.followups
for each row execute function public.audit_trigger();

create trigger audit_options after insert or update or delete on public.options
for each row execute function public.audit_trigger();

create trigger audit_profiles after insert or update or delete on public.profiles
for each row execute function public.audit_trigger();

create trigger audit_tasks after insert or update or delete on public.tasks
for each row execute function public.audit_trigger();

create trigger audit_app_settings after insert or update or delete on public.app_settings
for each row execute function public.audit_trigger();

create function public.sync_next_followup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead_id uuid;
  v_due_date date;
  v_channel public.channel;
begin
  v_lead_id := coalesce(new.lead_id, old.lead_id);
  if v_lead_id is null then
    return null;
  end if;

  if not exists (select 1 from public.leads where id = v_lead_id) then
    return null;
  end if;

  select f.due_date, f.channel
  into v_due_date, v_channel
  from public.followups f
  where f.lead_id = v_lead_id
    and f.state = 'pending'
  order by f.due_date asc, f.created_at asc
  limit 1;

  update public.leads
  set next_followup_date = v_due_date,
      next_followup_channel = v_channel
  where id = v_lead_id;

  return null;
end;
$$;

create trigger followups_sync_next
after insert or update or delete on public.followups
for each row execute function public.sync_next_followup();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'User'
  );

  insert into public.profiles (id, full_name, role, is_active)
  values (new.id, left(v_name, 200), 'user', true)
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create function public.tasks_set_completed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.state = 'done' and old.state is distinct from 'done' then
    new.completed_at := coalesce(new.completed_at, now());
  elsif new.state <> 'done' and old.state = 'done' then
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create trigger tasks_completed_at_trg
before update on public.tasks
for each row execute function public.tasks_set_completed_at();

create function public.notify_task()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.assigned_to is distinct from new.assigned_by then
      insert into public.notifications (user_id, kind, ref_id, message)
      values (new.assigned_to, 'task_assigned', new.id, 'Task assigned: ' || new.title);
    end if;
  elsif tg_op = 'UPDATE' then
    if new.state = 'done' and old.state is distinct from 'done'
       and new.assigned_by is distinct from new.assigned_to then
      insert into public.notifications (user_id, kind, ref_id, message)
      values (new.assigned_by, 'task_done', new.id, 'Task completed: ' || new.title);
    end if;
  end if;
  return null;
end;
$$;

create trigger tasks_notify_trg
after insert or update on public.tasks
for each row execute function public.notify_task();

create function public.guard_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role or new.is_active is distinct from old.is_active then
      raise exception 'Only admins can update role or active status';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_update
before update on public.profiles
for each row execute function public.guard_profile_update();
