-- Migration 001: Extensions, enums, tables, and indexes (ARCHITECTURE §3)

create extension if not exists pg_trgm;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create type public.app_role as enum ('admin', 'user');
create type public.channel as enum ('call', 'email', 'whatsapp', 'meeting');
create type public.fu_state as enum ('pending', 'done', 'skipped');
create type public.task_state as enum ('todo', 'in_progress', 'done');

create function public.today_ist()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Kolkata')::date;
$$;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 200),
  role public.app_role not null default 'user',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.app_settings (
  key text primary key,
  value jsonb not null
);

create table public.options (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('lead_status', 'call_stage', 'industry', 'whatsapp_status')),
  key text,
  label text not null check (length(trim(label)) between 1 and 100),
  color text,
  behavior text check (behavior in ('cold', 'warm', 'closed')),
  sort_order int not null default 0,
  is_active boolean not null default true,
  unique (category, label)
);
create unique index options_key_uq on public.options (category, key) where key is not null;
create index options_cat_order_idx on public.options (category, sort_order) where is_active;

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  name_norm text generated always as (regexp_replace(lower(name), '[^a-z0-9]', '', 'g')) stored,
  industry_id uuid references public.options,
  industry_other text check (industry_other is null or length(industry_other) <= 200),
  city text check (city is null or length(city) <= 200),
  website text check (website is null or website = '' or website ~* '^https?://'),
  created_by uuid references public.profiles,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index businesses_name_trgm on public.businesses using gin (name_norm gin_trgm_ops);
create index businesses_industry_idx on public.businesses (industry_id) where deleted_at is null;

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 1 and 200),
  phone_e164 text,
  email text,
  created_by uuid references public.profiles,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index contacts_phone_uq on public.contacts (phone_e164) where phone_e164 is not null and deleted_at is null;
create index contacts_email_idx on public.contacts (lower(email)) where deleted_at is null;

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses,
  contact_id uuid not null references public.contacts,
  contact_role text check (contact_role is null or length(contact_role) <= 100),
  status_id uuid references public.options,
  call_stage_id uuid references public.options,
  whatsapp_status_id uuid references public.options,
  assigned_to uuid references public.profiles,
  cold_attempts int not null default 0,
  next_followup_date date,
  next_followup_channel public.channel,
  last_touch_at timestamptz,
  created_by uuid references public.profiles,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index leads_pair_uq on public.leads (business_id, contact_id) where deleted_at is null;
create index leads_next_fu_idx on public.leads (next_followup_date) where deleted_at is null;
create index leads_assigned_idx on public.leads (assigned_to) where deleted_at is null;
create index leads_status_idx on public.leads (status_id) where deleted_at is null;

create table public.followups (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads on delete cascade,
  due_date date not null,
  channel public.channel not null,
  state public.fu_state not null default 'pending',
  attempt_no int,
  completed_at timestamptz,
  created_by uuid references public.profiles,
  created_at timestamptz not null default now()
);
create index followups_lead_idx on public.followups (lead_id, state);
create index followups_due_pending_idx on public.followups (due_date) where state = 'pending';

create table public.touchpoints (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads on delete cascade,
  channel public.channel not null,
  outcome text not null check (
    outcome in (
      'connected',
      'no_answer',
      'busy',
      'callback_requested',
      'not_interested',
      'wrong_number',
      'sent',
      'delivered',
      'replied',
      'no_response',
      'bounced'
    )
  ),
  note text check (note is null or length(note) <= 5000),
  happened_at timestamptz not null default now(),
  created_by uuid references public.profiles
);
create index touchpoints_lead_idx on public.touchpoints (lead_id, happened_at desc);

create table public.lead_notes (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads on delete cascade,
  body text not null check (length(body) between 1 and 5000),
  created_by uuid references public.profiles,
  created_at timestamptz not null default now()
);
create index lead_notes_lead_idx on public.lead_notes (lead_id, created_at desc);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 200),
  description text check (description is null or length(description) <= 5000),
  assigned_to uuid not null references public.profiles,
  assigned_by uuid not null references public.profiles,
  lead_id uuid references public.leads on delete set null,
  due_date date,
  priority smallint not null default 2 check (priority between 1 and 3),
  state public.task_state not null default 'todo',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index tasks_assigned_idx on public.tasks (assigned_to, state);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('followup_due', 'overdue', 'task_assigned', 'task_done', 'team_overdue')),
  ref_id uuid,
  message text not null check (length(message) between 1 and 1000),
  read_at timestamptz,
  pushed_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, read_at, created_at desc);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  subscription jsonb not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table public.audit_log (
  id bigserial primary key,
  table_name text not null,
  row_id uuid,
  action text not null,
  changes jsonb,
  actor uuid,
  at timestamptz not null default now()
);
create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_row_idx on public.audit_log (table_name, row_id);
