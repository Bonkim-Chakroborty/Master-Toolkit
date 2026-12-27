-- =============================================================================
-- Master All-in-One Toolkit — PROPOSAL ONLY (NOT EXECUTED)
-- File: supabase/proposals/005_trainer_signoff_and_member_display_proposal.sql
--
-- IMPORTANT:
--   This file is a REVIEWABLE SQL PROPOSAL ONLY. It has NOT been executed.
--   Do NOT run this script without reviewing it in the Supabase SQL Editor.
--
-- Purpose:
--   1. Optional server-persisted trainer sign-off records for the Computer
--      Fundamentals Syllabus (so trainers can verify learner module completion).
--   2. Safe SECURITY DEFINER RPC `get_workspace_member_directory(uuid)` returning
--      non-sensitive display names (`full_name`) alongside membership rows
--      ONLY for callers who are verified members of that workspace.
--      It intentionally omits email addresses to preserve privacy unless a
--      super_admin-scoped policy is explicitly approved.
--
-- Compatibility:
--   - Purely additive; does NOT alter existing tables, roles, or RLS policies.
--   - Uses existing Phase 1 helpers:
--       public.is_workspace_member(uuid)
--       public.has_workspace_role(uuid, public.workspace_role[])
-- =============================================================================

-- 1. Optional trainer sign-off tracking table
create table if not exists public.training_syllabus_signoffs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  learner_id uuid not null references public.profiles(id) on delete cascade,
  module_id text not null check (char_length(module_id) between 1 and 80),
  status text not null check (status in ('pending', 'verified', 'needs_review')),
  trainer_note text not null default '' check (char_length(trainer_note) <= 1000),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz not null default now(),
  unique (workspace_id, learner_id, module_id)
);

alter table public.training_syllabus_signoffs enable row level security;

revoke all on table public.training_syllabus_signoffs from anon;
revoke all on table public.training_syllabus_signoffs from public;
grant select, insert, update, delete on table public.training_syllabus_signoffs to authenticated;

drop policy if exists "syllabus_signoffs_select_member" on public.training_syllabus_signoffs;
create policy "syllabus_signoffs_select_member"
  on public.training_syllabus_signoffs
  for select
  to authenticated
  using (
    public.is_workspace_member(workspace_id)
    and (
      learner_id = auth.uid()
      or public.has_workspace_role(
        workspace_id,
        array['super_admin', 'admin_trainer']::public.workspace_role[]
      )
    )
  );

drop policy if exists "syllabus_signoffs_write_trainer" on public.training_syllabus_signoffs;
create policy "syllabus_signoffs_write_trainer"
  on public.training_syllabus_signoffs
  for all
  to authenticated
  using (
    public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    )
  )
  with check (
    public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    )
    and reviewed_by = auth.uid()
  );

-- 2. Safe workspace member directory RPC (display name only, zero email leak)
create or replace function public.get_workspace_member_directory(target_workspace_id uuid)
returns table (
  workspace_id uuid,
  user_id uuid,
  role public.workspace_role,
  invited_by uuid,
  joined_at timestamptz,
  full_name text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    wm.workspace_id,
    wm.user_id,
    wm.role,
    wm.invited_by,
    wm.joined_at,
    nullif(trim(p.full_name), '') as full_name
  from public.workspace_members wm
  left join public.profiles p on p.id = wm.user_id
  where wm.workspace_id = target_workspace_id
    and public.is_workspace_member(target_workspace_id)
  order by wm.joined_at asc
  limit 200;
$$;

revoke all on function public.get_workspace_member_directory(uuid) from public;
revoke execute on function public.get_workspace_member_directory(uuid) from anon;
grant execute on function public.get_workspace_member_directory(uuid) to authenticated;
