-- =============================================================================
-- Master All-in-One Toolkit — PROPOSAL ONLY (NOT EXECUTED)
-- File: supabase/proposals/008_protect_last_super_admin_proposal.sql
--
-- IMPORTANT:
--   This file is a REVIEWABLE SQL PROPOSAL ONLY.
--   It has NOT been executed against any database.
--   Test in an isolated STAGING Supabase project before production approval.
--
-- Purpose:
--   Enforce database-level protection preventing deletion, demotion, or
--   workspace reassignment of the last remaining 'super_admin' inside any
--   active workspace in `public.workspace_members`.
--
-- Why this matters:
--   Application and Express API guards (`canChangeMemberRole`, workspaceRoutes)
--   already block last-admin removal, but direct Supabase REST/SQL calls by a
--   super_admin are only protected by RLS (`members_manage_super_admin`).
--   This trigger closes that gap even for direct database writes and guards
--   against concurrent two-admin demotion/deletion races via advisory lock.
--
-- Compatibility:
--   - Preserves all existing rows and roles (no data modified or deleted).
--   - Keeps the exact four approved roles:
--       super_admin, admin_trainer, team_member, student_viewer
--   - Still permits deleting an entire workspace (ON DELETE CASCADE) because
--     it checks whether the parent workspace row still exists.
--   - Safe to re-run (idempotent).
--
-- Pre-flight diagnostic (read-only — run manually before applying):
--   select w.id, w.slug, count(*) filter (where wm.role = 'super_admin') as super_admin_count
--   from public.workspaces w
--   left join public.workspace_members wm on wm.workspace_id = w.id
--   group by w.id, w.slug
--   order by super_admin_count asc, w.slug asc;
-- =============================================================================

begin;

create or replace function public.prevent_last_super_admin_removal()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_remaining_super_admins bigint;
  v_workspace_exists boolean;
begin
  -- Never permit moving a membership row to a different workspace
  if tg_op = 'UPDATE' and new.workspace_id is distinct from old.workspace_id then
    raise exception 'Cannot reassign workspace_id on an existing workspace_members row.'
      using errcode = '42501';
  end if;

  -- Only guard rows that are currently super_admin and losing that role / being deleted
  if old.role is distinct from 'super_admin'::public.workspace_role then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  if tg_op = 'UPDATE' and new.role = 'super_admin'::public.workspace_role then
    return new;
  end if;

  -- Serialize concurrent super_admin changes for the same workspace
  perform pg_advisory_xact_lock(hashtextextended('ws_last_super_admin:' || old.workspace_id::text, 0));

  -- Allow cascading removal if the parent workspace itself is being deleted
  select exists (
    select 1
    from public.workspaces w
    where w.id = old.workspace_id
  ) into v_workspace_exists;

  if not v_workspace_exists then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  select count(*)
  into v_remaining_super_admins
  from public.workspace_members wm
  where wm.workspace_id = old.workspace_id
    and wm.role = 'super_admin'::public.workspace_role
    and wm.user_id <> old.user_id;

  if v_remaining_super_admins < 1 then
    raise exception 'Cannot remove or demote the last remaining super_admin in workspace %.', old.workspace_id
      using errcode = 'P0001';
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function public.prevent_last_super_admin_removal() from public, anon, authenticated;

drop trigger if exists trg_workspace_members_protect_last_super_admin on public.workspace_members;
create trigger trg_workspace_members_protect_last_super_admin
  before update or delete on public.workspace_members
  for each row execute function public.prevent_last_super_admin_removal();

commit;

-- =============================================================================
-- STAGING VERIFICATION (run manually in a rolled-back transaction on STAGING):
--   begin;
--     -- 1. Attempt to demote the sole super_admin -> expect error P0001
--     update public.workspace_members
--       set role = 'admin_trainer'
--       where workspace_id = '<SINGLE_ADMIN_WS_ID>' and role = 'super_admin';
--     -- 2. Attempt to delete the sole super_admin -> expect error P0001
--     delete from public.workspace_members
--       where workspace_id = '<SINGLE_ADMIN_WS_ID>' and role = 'super_admin';
--     -- 3. Attempt to change workspace_id on any membership -> expect error 42501
--     update public.workspace_members
--       set workspace_id = '<OTHER_WS_ID>'
--       where workspace_id = '<SINGLE_ADMIN_WS_ID>';
--   rollback;
--
-- ROLLBACK INSTRUCTIONS (does not delete any data):
--   begin;
--     drop trigger if exists trg_workspace_members_protect_last_super_admin on public.workspace_members;
--     drop function if exists public.prevent_last_super_admin_removal();
--   commit;
-- =============================================================================
