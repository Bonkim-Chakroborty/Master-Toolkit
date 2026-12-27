-- =============================================================================
-- MANUAL PROPOSAL ONLY — DO NOT EXECUTE AUTOMATICALLY
-- File: supabase/proposals/004_owner_provisioning_and_onboarding.sql
--
-- Purpose:
--   Safely inspect and provision the existing project owner account as
--   'super_admin' in Supabase PostgreSQL WITHOUT:
--     - resetting the database
--     - deleting any users or data
--     - disabling or weakening Row-Level Security (RLS)
--     - creating duplicate owner accounts or workspaces
--     - modifying migrations 001 or 002
--     - executing migration 003
--
-- Instructions:
--   Run Step 1 first (read-only) in the Supabase Dashboard → SQL Editor to
--   verify your existing auth user UUID, profile, workspace, and membership.
--   Then review and run Step 2 after replacing '<OWNER_EMAIL>' with your
--   exact owner email address.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- STEP 1: READ-ONLY INSPECTION (SAFE TO RUN ANYTIME)
-- Shows your existing Auth user, profile, workspace(s), and assigned role(s).
-- -----------------------------------------------------------------------------
select
  u.id as auth_user_id,
  u.email as auth_email,
  u.created_at as auth_created_at,
  u.raw_user_meta_data ->> 'requested_account_type' as requested_account_type,
  p.id as profile_id,
  w.id as workspace_id,
  w.name as workspace_name,
  w.slug as workspace_slug,
  wm.role as assigned_role,
  wm.joined_at
from auth.users u
left join public.profiles p on p.id = u.id
left join public.workspace_members wm on wm.user_id = u.id
left join public.workspaces w on w.id = wm.workspace_id
order by u.created_at asc;

-- -----------------------------------------------------------------------------
-- STEP 2: SAFE, IDEMPOTENT OWNER PROVISIONING (RUN ONLY AFTER OWNER APPROVAL)
-- Promotes ONE existing Auth user to 'super_admin' inside the primary workspace
-- ('master-toolkit'). Preserves all existing data and never disables RLS.
--
-- Replace '<OWNER_EMAIL>' below with your exact Supabase Auth email.
-- -----------------------------------------------------------------------------
/*
do $$
declare
  v_owner_email text := lower(btrim('<OWNER_EMAIL>'));
  v_owner_id uuid;
  v_owner_name text;
  v_workspace_id uuid;
begin
  if v_owner_email = '' or v_owner_email = '<owner_email>' then
    raise exception 'Replace <OWNER_EMAIL> with the project owner email before running.';
  end if;

  select u.id, coalesce(u.raw_user_meta_data ->> 'full_name', '')
    into v_owner_id, v_owner_name
  from auth.users u
  where lower(u.email) = v_owner_email
  limit 1;

  if v_owner_id is null then
    raise exception 'No existing auth.users account found for email %.', v_owner_email;
  end if;

  -- Ensure 1:1 profile row exists without overwriting existing user data
  insert into public.profiles (id, email, full_name)
  values (v_owner_id, v_owner_email, v_owner_name)
  on conflict (id) do nothing;

  -- Reuse existing primary workspace if present; otherwise create it once
  select id into v_workspace_id
  from public.workspaces
  where slug = 'master-toolkit'
  limit 1;

  if v_workspace_id is null then
    insert into public.workspaces (name, slug, created_by)
    values ('Master Toolkit', 'master-toolkit', v_owner_id)
    returning id into v_workspace_id;
  end if;

  -- Assign or promote ONLY the verified owner account to super_admin
  insert into public.workspace_members (workspace_id, user_id, role, invited_by)
  values (v_workspace_id, v_owner_id, 'super_admin'::public.workspace_role, v_owner_id)
  on conflict (workspace_id, user_id)
  do update set role = 'super_admin'::public.workspace_role;

  -- Record immutable audit log entry
  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    v_workspace_id,
    v_owner_id,
    'member.owner_provisioned',
    'workspace_member',
    v_owner_id::text,
    jsonb_build_object('role', 'super_admin', 'method', 'manual_sql_editor')
  );

  raise notice 'Verified owner % (%) assigned super_admin in workspace %.',
    v_owner_email, v_owner_id, v_workspace_id;
end $$;
*/

-- -----------------------------------------------------------------------------
-- STEP 3 (OPTIONAL FUTURE PROPOSAL — COMMENTED OUT, NOT ACTIVE):
-- Safe non-privileged default membership assignment for normal public signups.
-- Explicitly allows ONLY 'team_member' or 'student_viewer'.
-- NEVER grants 'super_admin' or 'admin_trainer'.
-- -----------------------------------------------------------------------------
/*
create or replace function public.handle_new_workspace_member_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_workspace_id uuid;
  v_requested text := lower(coalesce(new.raw_user_meta_data ->> 'requested_account_type', ''));
  v_safe_role public.workspace_role;
begin
  -- Strictly allow only non-privileged normal user roles
  if v_requested = 'student_viewer' then
    v_safe_role := 'student_viewer'::public.workspace_role;
  else
    v_safe_role := 'team_member'::public.workspace_role;
  end if;

  select id into v_workspace_id
  from public.workspaces
  where slug = 'master-toolkit'
  limit 1;

  if v_workspace_id is null then
    return new;
  end if;

  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_workspace_id, new.id, v_safe_role)
  on conflict (workspace_id, user_id) do nothing;

  return new;
end;
$$;

-- To enable ONLY after reviewing and approving with your team:
-- drop trigger if exists on_auth_user_workspace_onboarding on auth.users;
-- create trigger on_auth_user_workspace_onboarding
--   after insert on auth.users
--   for each row execute function public.handle_new_workspace_member_request();
*/
