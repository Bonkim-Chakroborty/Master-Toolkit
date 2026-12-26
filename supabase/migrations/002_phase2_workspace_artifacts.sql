-- =============================================================================
-- Master All-in-One Toolkit — Phase 2 Additive Migration
-- File: supabase/migrations/002_phase2_workspace_artifacts.sql
--
-- Purpose:
--   Stores workspace-scoped outputs created in Phase 2 workbenches:
--   - ai_copy       (AI Story & Ad Copy Generator outputs)
--   - seo_audit     (Page Audit, Meta/OG, CRO, Technical SEO checklists)
--   - woo_catalog   (Normalized WooCommerce CSV catalog drafts)
--   - client_report (Structured client reports for CSV/JSON/TXT/DOCX export)
--
-- Safety & compatibility guarantees:
--   - Purely additive (does NOT alter, drop, or truncate any Phase 1 table or policy).
--   - Self-contained timestamp & immutability trigger (does NOT assume or overwrite
--     Phase 1 public.set_updated_at()).
--   - Uses now() directly for TIMESTAMPTZ columns (avoids session-timezone shifts
--     caused by casting timezone('utc', now()) back to TIMESTAMPTZ).
--   - Forces server-generated created_at and updated_at on INSERT.
--   - Enforces immutable id, workspace_id, created_by, and created_at on UPDATE via
--     both column-level grants and a BEFORE INSERT OR UPDATE trigger guard.
--   - Idempotent (safe to execute multiple times).
--   - Enables Row-Level Security (RLS) using existing non-recursive Phase 1 helpers:
--       public.is_workspace_member(uuid)
--       public.has_workspace_role(uuid, public.workspace_role[])
--   - Explicitly revokes all access from anon and public roles.
--   - Denies student_viewer on INSERT, UPDATE, and DELETE.
-- =============================================================================

create table if not exists public.workspace_artifacts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  tool_slug text not null check (char_length(tool_slug) between 1 and 80),
  artifact_type text not null check (
    artifact_type in ('ai_copy', 'seo_audit', 'woo_catalog', 'client_report')
  ),
  title text not null check (char_length(title) between 1 and 160),
  locale text not null default 'en' check (locale in ('en', 'bn')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workspace_artifacts_workspace_updated
  on public.workspace_artifacts (workspace_id, updated_at desc);

create index if not exists idx_workspace_artifacts_type
  on public.workspace_artifacts (workspace_id, artifact_type);

-- Dedicated additive trigger function:
-- - On INSERT: forces server-generated now() for both created_at and updated_at
--   so clients cannot spoof backdated or future timestamps.
-- - On UPDATE: prevents any change to id, workspace_id, created_by, or created_at
--   (closing the PostgreSQL RLS gap where WITH CHECK cannot compare OLD vs NEW)
--   and always refreshes updated_at to now().
create or replace function public.protect_and_timestamp_workspace_artifact()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Artifact id cannot be changed.' using errcode = '42501';
  end if;

  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'Artifact workspace_id cannot be changed.' using errcode = '42501';
  end if;

  if new.created_by is distinct from old.created_by then
    raise exception 'Artifact created_by ownership cannot be changed.' using errcode = '42501';
  end if;

  if new.created_at is distinct from old.created_at then
    raise exception 'Artifact created_at cannot be changed.' using errcode = '42501';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.protect_and_timestamp_workspace_artifact() from public;
revoke execute on function public.protect_and_timestamp_workspace_artifact() from anon;
grant execute on function public.protect_and_timestamp_workspace_artifact() to authenticated;

-- Clean up any prior trigger names for safe re-execution
drop trigger if exists trg_workspace_artifacts_updated_at on public.workspace_artifacts;
drop trigger if exists trg_workspace_artifacts_before_update on public.workspace_artifacts;
drop trigger if exists trg_workspace_artifacts_before_insert on public.workspace_artifacts;
drop trigger if exists trg_workspace_artifacts_before_write on public.workspace_artifacts;

create trigger trg_workspace_artifacts_before_write
  before insert or update on public.workspace_artifacts
  for each row
  execute function public.protect_and_timestamp_workspace_artifact();

-- Enable strict Row-Level Security
alter table public.workspace_artifacts enable row level security;

-- Defensive privilege hardening:
-- - Zero access for anon and public.
-- - Column-level UPDATE grant blocks direct edits to id, workspace_id, created_by,
--   created_at, and updated_at (the BEFORE INSERT OR UPDATE trigger manages timestamps).
revoke all on table public.workspace_artifacts from anon;
revoke all on table public.workspace_artifacts from public;
revoke all on table public.workspace_artifacts from authenticated;
grant select, insert, delete on table public.workspace_artifacts to authenticated;
grant update (tool_slug, artifact_type, title, locale, payload)
  on table public.workspace_artifacts to authenticated;

-- Clean up any prior policy names for safe re-execution
drop policy if exists "workspace_artifacts_select_member" on public.workspace_artifacts;
drop policy if exists "workspace_artifacts_insert_member" on public.workspace_artifacts;
drop policy if exists "workspace_artifacts_update_owner_or_admin" on public.workspace_artifacts;
drop policy if exists "workspace_artifacts_update_owner" on public.workspace_artifacts;
drop policy if exists "workspace_artifacts_update_admin" on public.workspace_artifacts;
drop policy if exists "workspace_artifacts_delete_owner_or_admin" on public.workspace_artifacts;

-- SELECT: any verified member of the workspace can read artifacts in that workspace
create policy "workspace_artifacts_select_member"
  on public.workspace_artifacts
  for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

-- INSERT: verified team_member, admin_trainer, or super_admin creating as themselves
-- (student_viewer is explicitly excluded)
create policy "workspace_artifacts_insert_member"
  on public.workspace_artifacts
  for insert
  to authenticated
  with check (
    auth.uid() = created_by
    and public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer', 'team_member']::public.workspace_role[]
    )
  );

-- UPDATE (owner): creator who holds team_member+ in the same workspace
-- Both USING and WITH CHECK enforce auth.uid() = created_by and workspace membership;
-- column-level grants + BEFORE INSERT OR UPDATE trigger also lock workspace_id and created_by.
create policy "workspace_artifacts_update_owner"
  on public.workspace_artifacts
  for update
  to authenticated
  using (
    auth.uid() = created_by
    and public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer', 'team_member']::public.workspace_role[]
    )
  )
  with check (
    auth.uid() = created_by
    and public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer', 'team_member']::public.workspace_role[]
    )
  );

-- UPDATE (workspace admin): admin_trainer or super_admin strictly within the same workspace
-- Cannot move artifacts across workspaces or reassign ownership (blocked by grants + trigger).
create policy "workspace_artifacts_update_admin"
  on public.workspace_artifacts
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
  );

-- DELETE: creator who still holds team_member+ in that workspace, OR workspace admin_trainer/super_admin
-- (student_viewer is explicitly excluded)
create policy "workspace_artifacts_delete_owner_or_admin"
  on public.workspace_artifacts
  for delete
  to authenticated
  using (
    (
      auth.uid() = created_by
      and public.has_workspace_role(
        workspace_id,
        array['super_admin', 'admin_trainer', 'team_member']::public.workspace_role[]
      )
    )
    or public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    )
  );
