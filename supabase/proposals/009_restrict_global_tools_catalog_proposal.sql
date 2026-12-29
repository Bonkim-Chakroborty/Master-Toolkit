-- =============================================================================
-- Master All-in-One Toolkit — PROPOSAL ONLY (NOT EXECUTED)
-- File: supabase/proposals/009_restrict_global_tools_catalog_proposal.sql
--
-- IMPORTANT:
--   This file is a REVIEWABLE SQL PROPOSAL ONLY.
--   It has NOT been executed against any database.
--   Test in an isolated STAGING Supabase project before production approval.
--
-- Purpose:
--   Restrict global `public.tools` catalog administration (INSERT, UPDATE,
--   DELETE) strictly to `super_admin` accounts, preventing an `admin_trainer`
--   from any workspace from modifying shared platform-wide tool metadata.
--
-- Why this matters:
--   `public.tools` is a global table with no `workspace_id` column. In
--   `001_phase1_foundation.sql`, policy `tools_manage_admins` allowed
--   `has_any_workspace_role(array['super_admin', 'admin_trainer'])`.
--   This proposal aligns database RLS with the approved four-role policy:
--     - `tools:manage_registry` belongs strictly to `super_admin`.
--     - All authenticated users retain read-only access to enabled catalog
--       metadata so locked tools display accurately in the UI.
--
-- Compatibility:
--   - Preserves all existing rows in `public.tools`.
--   - Keeps the exact four approved roles:
--       super_admin, admin_trainer, team_member, student_viewer
--   - Leaves `service_role` unaffected (RLS bypass).
--   - Safe to re-run (idempotent).
--
-- Pre-flight inspection (read-only):
--   select policyname, cmd, qual, with_check
--   from pg_policies
--   where schemaname = 'public' and tablename = 'tools'
--   order by policyname;
-- =============================================================================

begin;

alter table public.tools enable row level security;

-- Harden table grants to least privilege (RLS enforces super_admin writes)
revoke all on table public.tools from public, anon, authenticated;
grant select, insert, update, delete on table public.tools to authenticated;

-- Remove overly broad Phase 1 write policy allowing admin_trainer
drop policy if exists "tools_manage_admins" on public.tools;

-- Ensure read-only catalog visibility remains intact for signed-in users
drop policy if exists "tools_select_authenticated" on public.tools;
create policy "tools_select_authenticated" on public.tools
  for select to authenticated
  using (is_enabled = true or public.has_any_workspace_role(array['super_admin'::public.workspace_role]));

-- Explicit super_admin-only write policies for global catalog governance
drop policy if exists "tools_insert_super_admin" on public.tools;
create policy "tools_insert_super_admin" on public.tools
  for insert to authenticated
  with check (public.has_any_workspace_role(array['super_admin'::public.workspace_role]));

drop policy if exists "tools_update_super_admin" on public.tools;
create policy "tools_update_super_admin" on public.tools
  for update to authenticated
  using (public.has_any_workspace_role(array['super_admin'::public.workspace_role]))
  with check (public.has_any_workspace_role(array['super_admin'::public.workspace_role]));

drop policy if exists "tools_delete_super_admin" on public.tools;
create policy "tools_delete_super_admin" on public.tools
  for delete to authenticated
  using (public.has_any_workspace_role(array['super_admin'::public.workspace_role]));

commit;

-- =============================================================================
-- STAGING VERIFICATION (run manually as each role on STAGING):
--   1. Authenticated `student_viewer`, `team_member`, and `admin_trainer`:
--      - SELECT enabled rows from `public.tools` -> succeeds.
--      - INSERT / UPDATE / DELETE on `public.tools` -> denied (RLS 42501 / 0 rows).
--   2. Authenticated `super_admin`:
--      - SELECT (including disabled rows), INSERT, UPDATE, DELETE -> succeeds.
--   3. Unauthenticated `anon`:
--      - SELECT / INSERT / UPDATE / DELETE -> denied (42501).
--
-- ROLLBACK INSTRUCTIONS (restores Phase 1 `001_phase1_foundation.sql` policies):
--   begin;
--     drop policy if exists "tools_insert_super_admin" on public.tools;
--     drop policy if exists "tools_update_super_admin" on public.tools;
--     drop policy if exists "tools_delete_super_admin" on public.tools;
--     drop policy if exists "tools_select_authenticated" on public.tools;
--     create policy "tools_select_authenticated" on public.tools
--       for select using (auth.role() = 'authenticated' and is_enabled = true);
--     create policy "tools_manage_admins" on public.tools
--       for all
--       using (public.has_any_workspace_role(array['super_admin'::public.workspace_role, 'admin_trainer'::public.workspace_role]))
--       with check (public.has_any_workspace_role(array['super_admin'::public.workspace_role, 'admin_trainer'::public.workspace_role]));
--   commit;
-- =============================================================================
