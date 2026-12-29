-- =============================================================================
-- Master All-in-One Toolkit — PROPOSAL ONLY (NOT EXECUTED)
-- File: supabase/proposals/005_trainer_signoff_and_member_display_proposal.sql
--
-- IMPORTANT:
--   This file is a REVIEWABLE, PURELY ADDITIVE SQL PROPOSAL ONLY.
--   It has NOT been executed against any database.
--   Review thoroughly in the Supabase SQL Editor before applying.
--
-- Purpose:
--   1. Server-persisted trainer sign-off records for the Computer Fundamentals
--      Syllabus (`public.training_syllabus_signoffs`) with immutable key guards,
--      server-enforced timestamps, and trainer-only write policies.
--   2. Safe SECURITY DEFINER RPC `get_workspace_member_directory(uuid)` returning
--      non-sensitive display names (`full_name`) alongside membership rows
--      ONLY for verified members of that workspace (email omitted).
--
-- Compatibility:
--   - Purely additive; does NOT alter existing tables, roles, or RLS policies.
--   - Uses existing Phase 1 helpers:
--       public.is_workspace_member(uuid)
--       public.has_workspace_role(uuid, public.workspace_role[])
-- =============================================================================

begin;

-- 1. Trainer sign-off tracking table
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

-- Index supporting chronological sign-off history lookups per workspace
create index if not exists idx_training_syllabus_signoffs_workspace_reviewed
  on public.training_syllabus_signoffs (workspace_id, reviewed_at desc);

-- Immutability & server-enforced timestamp/reviewer trigger guard
create or replace function public.protect_and_timestamp_syllabus_signoff()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Sign-off id cannot be changed.' using errcode = '42501';
  end if;

  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'Sign-off workspace_id cannot be changed.' using errcode = '42501';
  end if;

  if new.learner_id is distinct from old.learner_id then
    raise exception 'Sign-off learner_id cannot be changed.' using errcode = '42501';
  end if;

  if new.module_id is distinct from old.module_id then
    raise exception 'Sign-off module_id cannot be changed.' using errcode = '42501';
  end if;

  new.reviewed_by := auth.uid();
  new.reviewed_at := now();
  return new;
end;
$$;

revoke all on function public.protect_and_timestamp_syllabus_signoff() from public, anon;
grant execute on function public.protect_and_timestamp_syllabus_signoff() to authenticated;

drop trigger if exists trg_training_syllabus_signoffs_before_write on public.training_syllabus_signoffs;
create trigger trg_training_syllabus_signoffs_before_write
  before insert or update on public.training_syllabus_signoffs
  for each row
  execute function public.protect_and_timestamp_syllabus_signoff();

-- Row-Level Security & least-privilege column grants
alter table public.training_syllabus_signoffs enable row level security;

revoke all on table public.training_syllabus_signoffs from anon, public, authenticated;
grant select, insert, delete on table public.training_syllabus_signoffs to authenticated;
grant update (status, trainer_note) on table public.training_syllabus_signoffs to authenticated;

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
drop policy if exists "syllabus_signoffs_insert_trainer" on public.training_syllabus_signoffs;
create policy "syllabus_signoffs_insert_trainer"
  on public.training_syllabus_signoffs
  for insert
  to authenticated
  with check (
    public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    )
    and reviewed_by = auth.uid()
  );

drop policy if exists "syllabus_signoffs_update_trainer" on public.training_syllabus_signoffs;
create policy "syllabus_signoffs_update_trainer"
  on public.training_syllabus_signoffs
  for update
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

drop policy if exists "syllabus_signoffs_delete_trainer" on public.training_syllabus_signoffs;
create policy "syllabus_signoffs_delete_trainer"
  on public.training_syllabus_signoffs
  for delete
  to authenticated
  using (
    public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    )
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
set search_path = public, pg_temp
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
  where auth.uid() is not null
    and wm.workspace_id = target_workspace_id
    and public.is_workspace_member(target_workspace_id)
  order by wm.joined_at asc
  limit 200;
$$;

revoke all on function public.get_workspace_member_directory(uuid) from public, anon;
grant execute on function public.get_workspace_member_directory(uuid) to authenticated;

commit;

-- =============================================================================
-- Safe Rollback Instructions (Manual Review Only — Do NOT run blindly)
-- =============================================================================
-- To reverse Proposal 005 WITHOUT deleting existing sign-off records:
--   begin;
--     revoke execute on function public.get_workspace_member_directory(uuid) from authenticated;
--     drop function if exists public.get_workspace_member_directory(uuid);
--     drop trigger if exists trg_training_syllabus_signoffs_before_write on public.training_syllabus_signoffs;
--     drop function if exists public.protect_and_timestamp_syllabus_signoff();
--     drop policy if exists "syllabus_signoffs_select_member" on public.training_syllabus_signoffs;
--     drop policy if exists "syllabus_signoffs_insert_trainer" on public.training_syllabus_signoffs;
--     drop policy if exists "syllabus_signoffs_update_trainer" on public.training_syllabus_signoffs;
--     drop policy if exists "syllabus_signoffs_delete_trainer" on public.training_syllabus_signoffs;
--   commit;
-- Export and back up all rows from public.training_syllabus_signoffs before ever removing the table manually.
