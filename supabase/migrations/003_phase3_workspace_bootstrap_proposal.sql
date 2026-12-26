-- =============================================================================
-- PROPOSAL ONLY — DO NOT EXECUTE AUTOMATICALLY
-- File: supabase/migrations/003_phase3_workspace_bootstrap_proposal.sql
--
-- Purpose:
--   Optional additive RPC allowing a newly registered authenticated user
--   (with no workspace membership yet) to atomically create their first
--   workspace AND receive the initial 'super_admin' membership inside that
--   new workspace.
--
-- Why this is proposed (not executed):
--   Phase 1 RLS on public.workspace_members intentionally requires an existing
--   super_admin in that workspace before inserting members. Without an atomic
--   SECURITY DEFINER helper, a brand-new user cannot self-bootstrap a workspace
--   from the browser.
--
-- Safety guarantees:
--   - Purely additive (does NOT alter Phase 1 or Phase 2 tables/policies).
--   - Requires authenticated caller (auth.uid() is not null).
--   - Strictly scoped to creating a NEW workspace owned by auth.uid();
--     cannot join or escalate privileges in any existing workspace.
--   - Revokes execute from public and anon.
-- =============================================================================

create or replace function public.create_workspace_with_owner(
  workspace_name text,
  workspace_slug text default null,
  preferred_locale text default 'en'
)
returns public.workspaces
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(workspace_name, ''));
  v_locale text := case when preferred_locale = 'bn' then 'bn' else 'en' end;
  v_slug text;
  v_workspace public.workspaces;
begin
  if v_uid is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if char_length(v_name) < 2 or char_length(v_name) > 100 then
    raise exception 'Workspace name must be between 2 and 100 characters.' using errcode = '22023';
  end if;

  -- Ensure profile row exists if user was created before trigger setup
  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'User profile record is missing.' using errcode = '23503';
  end if;

  v_slug := regexp_replace(lower(coalesce(nullif(btrim(workspace_slug), ''), v_name)), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from v_slug);
  if char_length(v_slug) < 2 then
    v_slug := 'workspace';
  end if;
  v_slug := left(v_slug, 48) || '-' || substr(gen_random_uuid()::text, 1, 8);

  insert into public.workspaces (name, slug, default_locale, created_by)
  values (v_name, v_slug, v_locale, v_uid)
  returning * into v_workspace;

  insert into public.workspace_members (workspace_id, user_id, role, invited_by)
  values (v_workspace.id, v_uid, 'super_admin'::public.workspace_role, v_uid);

  insert into public.audit_events (workspace_id, actor_id, action, target_type, target_id, metadata)
  values (
    v_workspace.id,
    v_uid,
    'workspace.created',
    'workspace',
    v_workspace.id::text,
    jsonb_build_object('name', v_name, 'slug', v_slug)
  );

  return v_workspace;
end;
$$;

revoke all on function public.create_workspace_with_owner(text, text, text) from public;
revoke execute on function public.create_workspace_with_owner(text, text, text) from anon;
grant execute on function public.create_workspace_with_owner(text, text, text) to authenticated;
