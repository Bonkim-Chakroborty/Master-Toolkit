-- Master All-in-One Toolkit
-- Phase 1 Foundation — Supabase PostgreSQL Schema & Row-Level Security (RLS)
-- PostgreSQL 15+ compatible & fully idempotent (safe to re-run)
-- Apply via Supabase SQL Editor or `supabase db push`

create extension if not exists "pgcrypto";

-- 1. Role & Category Enumerations (4 Approved Roles)
do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'workspace_role' and n.nspname = 'public'
  ) then
    create type public.workspace_role as enum (
      'super_admin',
      'admin_trainer',
      'team_member',
      'student_viewer'
    );
  end if;
end$$;

do $$
begin
  if not exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where t.typname = 'tool_category' and n.nspname = 'public'
  ) then
    create type public.tool_category as enum (
      'web_dev',
      'marketing',
      'training'
    );
  end if;
end$$;

-- 2. Timestamp helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 3. User Profiles (linked 1:1 to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  preferred_locale text not null default 'en' check (preferred_locale in ('en', 'bn')),
  avatar_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Automatically mirror new Supabase Auth signups into public.profiles
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is null then
    return new;
  end if;

  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. Workspaces
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  default_locale text not null default 'en' check (default_locale in ('en', 'bn')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_workspaces_updated_at on public.workspaces;
create trigger trg_workspaces_updated_at
  before update on public.workspaces
  for each row execute function public.set_updated_at();

-- 5. Workspace Memberships & RBAC Role Assignments
create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.workspace_role not null default 'student_viewer',
  invited_by uuid references public.profiles(id) on delete set null,
  joined_at timestamptz not null default timezone('utc', now()),
  primary key (workspace_id, user_id)
);

create index if not exists idx_workspace_members_user on public.workspace_members(user_id);

-- 6. Modular Tool Registry Table
create table if not exists public.tools (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category public.tool_category not null,
  phase smallint not null check (phase in (1, 2, 3)),
  status text not null default 'planned' check (status in ('foundation_ready', 'planned', 'active', 'deprecated')),
  minimum_role public.workspace_role not null default 'student_viewer',
  name_en text not null,
  name_bn text not null,
  description_en text not null,
  description_bn text not null,
  is_enabled boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_tools_category_phase on public.tools(category, phase);

drop trigger if exists trg_tools_updated_at on public.tools;
create trigger trg_tools_updated_at
  before update on public.tools
  for each row execute function public.set_updated_at();

-- 7. User Tool Favorites / Pins
create table if not exists public.user_tool_favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  tool_slug text not null references public.tools(slug) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, tool_slug)
);

-- 8. Audit Events (read by Super Admin & Admin / Trainer)
create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_audit_events_workspace_created
  on public.audit_events(workspace_id, created_at desc);

-- 9. SECURITY DEFINER Helper Functions for RLS (prevents 42P17 policy recursion)
create or replace function public.is_workspace_member(
  target_workspace uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace
      and wm.user_id = auth.uid()
  );
$$;

create or replace function public.has_workspace_role(
  target_workspace uuid,
  allowed_roles public.workspace_role[]
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace
      and wm.user_id = auth.uid()
      and wm.role = any(allowed_roles)
  );
$$;

create or replace function public.has_any_workspace_role(
  allowed_roles public.workspace_role[]
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.user_id = auth.uid()
      and wm.role = any(allowed_roles)
  );
$$;

revoke all on function public.is_workspace_member(uuid) from public;
revoke execute on function public.is_workspace_member(uuid) from anon;
grant execute on function public.is_workspace_member(uuid) to authenticated;

revoke all on function public.has_workspace_role(uuid, public.workspace_role[]) from public;
revoke execute on function public.has_workspace_role(uuid, public.workspace_role[]) from anon;
grant execute on function public.has_workspace_role(uuid, public.workspace_role[]) to authenticated;

revoke all on function public.has_any_workspace_role(public.workspace_role[]) from public;
revoke execute on function public.has_any_workspace_role(public.workspace_role[]) from anon;
grant execute on function public.has_any_workspace_role(public.workspace_role[]) to authenticated;

-- 10. Enable Row-Level Security (RLS) on every Phase 1 table
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.tools enable row level security;
alter table public.user_tool_favorites enable row level security;
alter table public.audit_events enable row level security;

-- Restrict profile updates strictly to safe mutable columns
revoke update on public.profiles from authenticated;
grant update (full_name, preferred_locale, avatar_url) on public.profiles to authenticated;

-- Profiles: users read & update only their own record
drop policy if exists "profiles_select_self" on public.profiles;
create policy "profiles_select_self" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id);

-- Workspaces: visible to members; authenticated creators can initialize; super_admin manages
drop policy if exists "workspaces_select_member" on public.workspaces;
create policy "workspaces_select_member" on public.workspaces
  for select using (public.is_workspace_member(id));

drop policy if exists "workspaces_insert_authenticated" on public.workspaces;
create policy "workspaces_insert_authenticated" on public.workspaces
  for insert with check (auth.uid() = created_by);

drop policy if exists "workspaces_manage_super_admin" on public.workspaces;
create policy "workspaces_manage_super_admin" on public.workspaces
  for all
  using (public.has_workspace_role(id, array['super_admin'::public.workspace_role]))
  with check (public.has_workspace_role(id, array['super_admin'::public.workspace_role]));

-- Workspace Members: members view roster (non-recursive helper); super_admin manages roles
drop policy if exists "members_select_same_workspace" on public.workspace_members;
create policy "members_select_same_workspace" on public.workspace_members
  for select using (public.is_workspace_member(workspace_id));

drop policy if exists "members_manage_super_admin" on public.workspace_members;
create policy "members_manage_super_admin" on public.workspace_members
  for all
  using (public.has_workspace_role(workspace_id, array['super_admin'::public.workspace_role]))
  with check (public.has_workspace_role(workspace_id, array['super_admin'::public.workspace_role]));

-- Tools Registry:
-- Catalog metadata is readable by all authenticated users so restricted modules
-- display honestly as locked; execution/mutation requires authorized roles.
drop policy if exists "tools_select_authenticated" on public.tools;
create policy "tools_select_authenticated" on public.tools
  for select using (auth.role() = 'authenticated' and is_enabled = true);

drop policy if exists "tools_manage_admins" on public.tools;
create policy "tools_manage_admins" on public.tools
  for all
  using (public.has_any_workspace_role(array['super_admin'::public.workspace_role, 'admin_trainer'::public.workspace_role]))
  with check (public.has_any_workspace_role(array['super_admin'::public.workspace_role, 'admin_trainer'::public.workspace_role]));

-- Favorites: strictly scoped to owner
drop policy if exists "favorites_manage_self" on public.user_tool_favorites;
create policy "favorites_manage_self" on public.user_tool_favorites
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Audit Events: readable only by super_admin / admin_trainer; members may insert their own actor events
drop policy if exists "audit_select_admins" on public.audit_events;
create policy "audit_select_admins" on public.audit_events
  for select using (
    workspace_id is not null and
    public.has_workspace_role(
      workspace_id,
      array['super_admin'::public.workspace_role, 'admin_trainer'::public.workspace_role]
    )
  );

drop policy if exists "audit_insert_member" on public.audit_events;
create policy "audit_insert_member" on public.audit_events
  for insert with check (
    auth.uid() = actor_id and
    workspace_id is not null and
    public.is_workspace_member(workspace_id)
  );

-- Optional First-Admin Bootstrap (run manually after creating your first Auth user):
-- insert into public.workspaces (name, slug, created_by)
-- values ('Master Toolkit', 'master-toolkit', '<YOUR_AUTH_USER_UUID>')
-- on conflict (slug) do nothing;
--
-- insert into public.workspace_members (workspace_id, user_id, role)
-- select id, '<YOUR_AUTH_USER_UUID>', 'super_admin'::public.workspace_role
-- from public.workspaces where slug = 'master-toolkit'
-- on conflict (workspace_id, user_id) do update set role = 'super_admin'::public.workspace_role;
