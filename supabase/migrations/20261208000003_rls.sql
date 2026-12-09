-- Migration 003: RLS policies, column grants, anon lock-down, realtime (SECURITY §3, ARCHITECTURE §3.4)

-- Revoke all privileges from anon on public schema
revoke all on all tables in schema public from anon;
revoke all on all routines in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on routines from anon;
alter default privileges in schema public revoke all on sequences from anon;

-- Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.options enable row level security;
alter table public.businesses enable row level security;
alter table public.contacts enable row level security;
alter table public.leads enable row level security;
alter table public.followups enable row level security;
alter table public.touchpoints enable row level security;
alter table public.lead_notes enable row level security;
alter table public.tasks enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.audit_log enable row level security;

-- Column-level privilege escalation guards (SECURITY §3)
revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

revoke insert, update, delete on public.audit_log from authenticated;

-- profiles
create policy profiles_select on public.profiles
  for select to authenticated
  using (public.is_active_user());

create policy profiles_update on public.profiles
  for update to authenticated
  using ((id = auth.uid() and public.is_active_user()) or public.is_admin())
  with check ((id = auth.uid() and public.is_active_user()) or public.is_admin());

create policy profiles_admin_insert on public.profiles
  for insert to authenticated
  with check (public.is_admin());

create policy profiles_admin_delete on public.profiles
  for delete to authenticated
  using (public.is_admin());

-- app_settings
create policy app_settings_select on public.app_settings
  for select to authenticated
  using (public.is_active_user());

create policy app_settings_admin_all on public.app_settings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- options
create policy options_select on public.options
  for select to authenticated
  using (public.is_active_user());

create policy options_admin_all on public.options
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- businesses
create policy businesses_select on public.businesses
  for select to authenticated
  using (public.is_active_user() and (deleted_at is null or public.is_admin()));

create policy businesses_insert on public.businesses
  for insert to authenticated
  with check (public.is_active_user());

create policy businesses_update on public.businesses
  for update to authenticated
  using (public.is_active_user() and (deleted_at is null or public.is_admin()))
  with check (public.is_active_user());

create policy businesses_admin_delete on public.businesses
  for delete to authenticated
  using (public.is_admin());

-- contacts
create policy contacts_select on public.contacts
  for select to authenticated
  using (public.is_active_user() and (deleted_at is null or public.is_admin()));

create policy contacts_insert on public.contacts
  for insert to authenticated
  with check (public.is_active_user());

create policy contacts_update on public.contacts
  for update to authenticated
  using (public.is_active_user() and (deleted_at is null or public.is_admin()))
  with check (public.is_active_user());

create policy contacts_admin_delete on public.contacts
  for delete to authenticated
  using (public.is_admin());

-- leads
create policy leads_select on public.leads
  for select to authenticated
  using (public.is_active_user() and (deleted_at is null or public.is_admin()));

create policy leads_insert on public.leads
  for insert to authenticated
  with check (public.is_active_user());

create policy leads_update on public.leads
  for update to authenticated
  using (public.is_active_user() and (deleted_at is null or public.is_admin()))
  with check (public.is_active_user());

create policy leads_admin_delete on public.leads
  for delete to authenticated
  using (public.is_admin());

-- followups
create policy followups_select on public.followups
  for select to authenticated
  using (public.is_active_user());

create policy followups_insert on public.followups
  for insert to authenticated
  with check (public.is_active_user());

create policy followups_update on public.followups
  for update to authenticated
  using (public.is_active_user())
  with check (public.is_active_user());

create policy followups_admin_delete on public.followups
  for delete to authenticated
  using (public.is_admin());

-- touchpoints
create policy touchpoints_select on public.touchpoints
  for select to authenticated
  using (public.is_active_user());

create policy touchpoints_insert on public.touchpoints
  for insert to authenticated
  with check (public.is_active_user());

create policy touchpoints_update on public.touchpoints
  for update to authenticated
  using (public.is_active_user())
  with check (public.is_active_user());

create policy touchpoints_admin_delete on public.touchpoints
  for delete to authenticated
  using (public.is_admin());

-- lead_notes (append-only; author or admin can delete)
create policy lead_notes_select on public.lead_notes
  for select to authenticated
  using (public.is_active_user());

create policy lead_notes_insert on public.lead_notes
  for insert to authenticated
  with check (public.is_active_user() and (created_by is null or created_by = auth.uid()));

create policy lead_notes_delete on public.lead_notes
  for delete to authenticated
  using ((public.is_active_user() and created_by = auth.uid()) or public.is_admin());

create policy lead_notes_admin_update on public.lead_notes
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- tasks
create policy tasks_select on public.tasks
  for select to authenticated
  using (
    public.is_active_user()
    and (assigned_to = auth.uid() or assigned_by = auth.uid() or public.is_admin())
  );

create policy tasks_insert on public.tasks
  for insert to authenticated
  with check (
    (public.is_active_user() and assigned_to = auth.uid() and assigned_by = auth.uid())
    or public.is_admin()
  );

create policy tasks_update on public.tasks
  for update to authenticated
  using (
    (public.is_active_user() and assigned_to = auth.uid())
    or public.is_admin()
  )
  with check (
    (public.is_active_user() and assigned_to = auth.uid())
    or public.is_admin()
  );

create policy tasks_admin_delete on public.tasks
  for delete to authenticated
  using (public.is_admin());

-- notifications (own rows only)
create policy notifications_select on public.notifications
  for select to authenticated
  using (public.is_active_user() and user_id = auth.uid());

create policy notifications_update on public.notifications
  for update to authenticated
  using (public.is_active_user() and user_id = auth.uid())
  with check (public.is_active_user() and user_id = auth.uid());

-- push_subscriptions (own rows only)
create policy push_subscriptions_select on public.push_subscriptions
  for select to authenticated
  using (public.is_active_user() and user_id = auth.uid());

create policy push_subscriptions_insert on public.push_subscriptions
  for insert to authenticated
  with check (public.is_active_user() and user_id = auth.uid());

create policy push_subscriptions_update on public.push_subscriptions
  for update to authenticated
  using (public.is_active_user() and user_id = auth.uid())
  with check (public.is_active_user() and user_id = auth.uid());

create policy push_subscriptions_delete on public.push_subscriptions
  for delete to authenticated
  using (public.is_active_user() and user_id = auth.uid());

-- audit_log (admin select only)
create policy audit_log_admin_select on public.audit_log
  for select to authenticated
  using (public.is_admin());

-- Realtime publication
alter publication supabase_realtime add table
  public.leads,
  public.followups,
  public.touchpoints,
  public.lead_notes,
  public.tasks,
  public.notifications;
