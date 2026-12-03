-- =============================================================================
-- Clair — Complete Supabase PostgreSQL Schema & Row Level Security (RLS)
-- =============================================================================
-- Run this entire script inside:
--   Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- Features:
--   1. Auto-creates user profiles on Google OAuth or Email signup.
--   2. Composite primary keys (user_id, id) prevent ID collisions across users.
--   3. Strict Row Level Security (RLS): users can ONLY read/write their own rows.
--   4. Supports soft-deletes (deleted_at) and updated_at timestamps for clean sync.
-- =============================================================================

-- Ensure UUID extension is available
create extension if not exists "pgcrypto";

-- Shared trigger helper to keep updated_at current on every UPDATE
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =============================================================================
-- 1. User Profiles (Account, Persona Role & Subscription Tier)
-- =============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  role text not null default 'both' check (role in ('developer', 'qa', 'both')),
  plan text not null default 'free' check (plan in ('free', 'pro', 'team')),
  stripe_customer_id text,
  stripe_subscription_id text,
  plan_expires_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- Automatically provision a profile row whenever a user signs up (Google / Email)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture')
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    avatar_url = coalesce(nullif(excluded.avatar_url, ''), public.profiles.avatar_url),
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- 2. User Preferences (Theme, Default View, Hidden Modules, QA Templates)
-- =============================================================================
create table if not exists public.user_preferences (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null,
  value jsonb not null default 'null'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

alter table public.user_preferences enable row level security;

drop policy if exists "Users manage own preferences" on public.user_preferences;
create policy "Users manage own preferences"
  on public.user_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- =============================================================================
-- 3. Core Workspace Entities (Exact 1:1 Mapping to ClairDB Tables)
-- =============================================================================
-- Every entity table uses composite PK (user_id, id), searchable indexed columns,
-- soft-delete support (deleted_at), sync order (seq), and full record JSONB (data).

-- 3.1 Projects
create table if not exists public.projects (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  seq integer not null default 0,
  name text not null default '',
  client_name text,
  project_type text default 'web',
  overall_status text,
  jira_project_key text,
  data jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 3.2 Developers
create table if not exists public.developers (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  seq integer not null default 0,
  name text not null default '',
  data jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 3.3 Tasks (Includes Kanban Tasks & Auto-QA Ticket Closing Tasks)
create table if not exists public.tasks (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  seq integer not null default 0,
  title text not null default '',
  status text default 'To-Do',
  priority text default 'Medium',
  start_date text,
  end_date text,
  completed_date text,
  is_auto_qa boolean not null default false,
  data jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 3.4 Project Insights (Clair table: tests)
create table if not exists public.insights (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  seq integer not null default 0,
  project_id text,
  title text not null default '',
  type text,
  status text,
  assigned_status text,
  data jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 3.5 Release Management
create table if not exists public.releases (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  seq integer not null default 0,
  name text not null default '',
  status text default 'Draft',
  release_date text,
  manager_name text,
  work_items text,
  data jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 3.6 Release Points
create table if not exists public.release_points (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  seq integer not null default 0,
  title text not null default '',
  release_id text,
  release_type text default 'upcoming',
  is_completed boolean not null default false,
  data jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 3.7 Test Case Modules (Clair table: modules)
create table if not exists public.test_modules (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  seq integer not null default 0,
  project_id text,
  name text not null default '',
  data jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 3.8 Test Cases
create table if not exists public.test_cases (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  seq integer not null default 0,
  project_id text,
  module_id text,
  title text,
  status text default 'Untested',
  priority text default 'Medium',
  severity text,
  defect_id text,
  data jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 3.9 Note Folders
create table if not exists public.note_folders (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  seq integer not null default 0,
  project_id text,
  parent_id text,
  name text not null default '',
  data jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 3.10 Notes
create table if not exists public.notes (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  seq integer not null default 0,
  project_id text,
  folder_id text,
  title text not null default '',
  data jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 3.11 Activity Logs (Clair table: activity)
create table if not exists public.activity_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  seq integer not null default 0,
  text text,
  kind text,
  data jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 3.12 Jira Auto-QA Deduplication & Sync Checkpoints (Clair table: jiraQa)
-- Syncing jiraQa prevents duplicate "Ticket closing" QA tasks across devices.
-- Jira API tokens themselves remain strictly local in chrome.storage.local.
create table if not exists public.jira_qa_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  seq integer not null default 0,
  kind text,
  data jsonb not null default '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- =============================================================================
-- 4. Indexes, Triggers & Strict RLS Policies for All Entity Tables
-- =============================================================================
do $$
declare
  tbl text;
  tbls text[] := array[
    'projects', 'developers', 'tasks', 'insights', 'releases',
    'release_points', 'test_modules', 'test_cases', 'note_folders',
    'notes', 'activity_logs', 'jira_qa_state'
  ];
begin
  foreach tbl in array tbls loop
    -- Updated-at trigger
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()', tbl, tbl);

    -- Fast incremental sync index (user_id, updated_at)
    execute format('create index if not exists idx_%I_user_updated on public.%I (user_id, updated_at desc)', tbl, tbl);
    execute format('create index if not exists idx_%I_user_seq on public.%I (user_id, seq)', tbl, tbl);

    -- Strict RLS
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists "Users manage own rows" on public.%I', tbl);
    execute format('create policy "Users manage own rows" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', tbl);
  end loop;
end $$;
