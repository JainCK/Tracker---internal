-- Migration 010: Remove high-churn/secondary tables (businesses, contacts, touchpoints) from supabase_realtime
-- Keeps core collaboration tables: leads, followups, lead_notes, tasks, notifications.

do $$
begin
  if exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'businesses'
  ) then
    alter publication supabase_realtime drop table public.businesses;
  end if;

  if exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'contacts'
  ) then
    alter publication supabase_realtime drop table public.contacts;
  end if;

  if exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'touchpoints'
  ) then
    alter publication supabase_realtime drop table public.touchpoints;
  end if;
end $$;
