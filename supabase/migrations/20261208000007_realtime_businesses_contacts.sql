-- Migration 007: Include businesses and contacts in supabase_realtime so inline grid edits sync across browsers (P11-1)

alter publication supabase_realtime add table
  public.businesses,
  public.contacts;
