-- =============================================================================
-- Master All-in-One Toolkit — PROPOSAL ONLY (NOT EXECUTED)
-- File: supabase/proposals/006_quiz_assessments_and_invitations_proposal.sql
--
-- IMPORTANT:
--   This file is a REVIEWABLE, PURELY ADDITIVE, SECURITY-HARDENED SQL PROPOSAL.
--   It has NOT been executed against any database.
--   Review thoroughly in the Supabase SQL Editor before applying.
--   Requires:
--     - 001_phase1_foundation.sql (public.workspaces, public.profiles,
--       public.workspace_members, public.is_workspace_member,
--       public.has_workspace_role, public.workspace_role enum)
--   Recommended companion (applied before 006 for full UI experience):
--     - 005_trainer_signoff_and_member_display_proposal.sql
--
-- Security guarantees enforced at the PostgreSQL layer (not only Express):
--   1. Assigned quiz SELECT policy explicitly qualifies assessment_quizzes.id
--      and enforces published + availability window + assignment membership.
--   2. Raw assessment_questions table is trainer/admin-only; students fetch
--      sanitized prompts via get_student_quiz_questions(uuid).
--   3. Direct table SELECT/INSERT/UPDATE/DELETE on assessment_submissions is
--      REVOKED from anon, public, and authenticated so students can NEVER read
--      unreleased scores/feedback or forge scores/grading states via PostgREST.
--      All access goes through strictly validated SECURITY DEFINER RPCs:
--        - submit_student_quiz_attempt(uuid, jsonb)   [server-validated, lock-safe]
--        - get_my_quiz_submissions(uuid)              [hides scores until release]
--        - get_trainer_quiz_submissions(uuid)         [trainer/admin only]
--        - get_trainer_quiz_submission_by_id(uuid)    [trainer/admin only]
--        - save_trainer_submission_grade(...)         [trainer/admin only, clamped]
--   4. workspace_invitations prevents admin_trainer from inviting admin_trainer
--      or super_admin directly via PostgREST, locks immutable columns via
--      column-level UPDATE grants and trigger guards, and keeps expiry/revoke.
--   5. Partial unique indexes prevent duplicate NULL (all-learners) assignments
--      across all PostgreSQL 15+ versions.
--   6. Dedicated BEFORE INSERT OR UPDATE immutability & updated_at triggers on
--      assessment_quizzes, assessment_questions, assessment_submissions, and
--      workspace_invitations.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Assessment Quizzes
-- ---------------------------------------------------------------------------
create table if not exists public.assessment_quizzes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  instructions text not null default '' check (char_length(instructions) <= 4000),
  status text not null default 'draft' check (status in ('draft', 'published', 'closed', 'archived')),
  time_limit_minutes integer check (time_limit_minutes is null or (time_limit_minutes between 1 and 480)),
  starts_at timestamptz,
  ends_at timestamptz,
  max_attempts integer not null default 1 check (max_attempts between 1 and 20),
  allow_late_submissions boolean not null default false,
  release_results boolean not null default false,
  pass_percent numeric(5,2) not null default 60 check (pass_percent between 0 and 100),
  audience_label text not null default 'All assigned learners' check (char_length(audience_label) <= 160),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at),
  constraint uq_assessment_quizzes_id_workspace unique (id, workspace_id)
);

-- Idempotent compatibility guard for older pre-hardened Proposal 006 installs
-- so composite foreign keys below can safely reference (id, workspace_id).
do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'assessment_quizzes'
      and c.conname = 'uq_assessment_quizzes_id_workspace'
  ) then
    alter table public.assessment_quizzes
      add constraint uq_assessment_quizzes_id_workspace unique (id, workspace_id);
  end if;
end $$;

create index if not exists idx_assessment_quizzes_workspace_status
  on public.assessment_quizzes (workspace_id, status, updated_at desc);

create or replace function public.protect_and_timestamp_assessment_quiz()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Quiz id cannot be changed.' using errcode = '42501';
  end if;
  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'Quiz workspace_id cannot be changed.' using errcode = '42501';
  end if;
  if new.created_by is distinct from old.created_by then
    raise exception 'Quiz created_by cannot be changed.' using errcode = '42501';
  end if;
  if new.created_at is distinct from old.created_at then
    raise exception 'Quiz created_at cannot be changed.' using errcode = '42501';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.protect_and_timestamp_assessment_quiz() from public, anon;
grant execute on function public.protect_and_timestamp_assessment_quiz() to authenticated;

drop trigger if exists trg_assessment_quizzes_before_write on public.assessment_quizzes;
create trigger trg_assessment_quizzes_before_write
  before insert or update on public.assessment_quizzes
  for each row
  execute function public.protect_and_timestamp_assessment_quiz();

alter table public.assessment_quizzes enable row level security;
revoke all on table public.assessment_quizzes from anon, public, authenticated;
grant select, insert, delete on table public.assessment_quizzes to authenticated;
grant update (
  title,
  description,
  instructions,
  status,
  time_limit_minutes,
  starts_at,
  ends_at,
  max_attempts,
  allow_late_submissions,
  release_results,
  pass_percent,
  audience_label
) on table public.assessment_quizzes to authenticated;

drop policy if exists "quizzes_select_trainer" on public.assessment_quizzes;
create policy "quizzes_select_trainer"
  on public.assessment_quizzes
  for select
  to authenticated
  using (
    public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    )
  );

drop policy if exists "quizzes_select_assigned_student" on public.assessment_quizzes;
create policy "quizzes_select_assigned_student"
  on public.assessment_quizzes
  for select
  to authenticated
  using (
    assessment_quizzes.status = 'published'
    and public.is_workspace_member(assessment_quizzes.workspace_id)
    and (assessment_quizzes.starts_at is null or assessment_quizzes.starts_at <= now())
    and (
      assessment_quizzes.ends_at is null
      or assessment_quizzes.ends_at >= now()
      or assessment_quizzes.allow_late_submissions = true
    )
    and exists (
      select 1
      from public.assessment_assignments aa
      where aa.quiz_id = assessment_quizzes.id
        and aa.workspace_id = assessment_quizzes.workspace_id
        and (aa.student_user_id = auth.uid() or aa.student_user_id is null)
    )
  );

drop policy if exists "quizzes_manage_trainer" on public.assessment_quizzes;
drop policy if exists "quizzes_insert_trainer" on public.assessment_quizzes;
create policy "quizzes_insert_trainer"
  on public.assessment_quizzes
  for insert
  to authenticated
  with check (
    public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    )
    and created_by = auth.uid()
  );

drop policy if exists "quizzes_update_trainer" on public.assessment_quizzes;
create policy "quizzes_update_trainer"
  on public.assessment_quizzes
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

drop policy if exists "quizzes_delete_trainer" on public.assessment_quizzes;
create policy "quizzes_delete_trainer"
  on public.assessment_quizzes
  for delete
  to authenticated
  using (
    public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    )
  );

-- ---------------------------------------------------------------------------
-- 2. Assessment Questions (RAW TABLE RESTRICTED TO TRAINERS/ADMINS ONLY)
--    Correct answers & explanations must NEVER be exposed directly to students.
-- ---------------------------------------------------------------------------
create table if not exists public.assessment_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  sort_order integer not null default 0,
  question_type text not null check (
    question_type in ('mcq', 'multi_select', 'true_false', 'short_answer', 'long_answer', 'practical')
  ),
  category text not null default 'General' check (char_length(category) <= 80),
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  prompt text not null check (char_length(prompt) between 1 and 4000),
  options jsonb not null default '[]'::jsonb,
  correct_answers jsonb not null default '[]'::jsonb,
  explanation text not null default '' check (char_length(explanation) <= 2000),
  rubric text not null default '' check (char_length(rubric) <= 2000),
  marks numeric(6,2) not null default 1 check (marks > 0 and marks <= 1000),
  negative_marks numeric(6,2) not null default 0 check (negative_marks >= 0 and negative_marks <= marks),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fk_assessment_questions_quiz_workspace
    foreign key (quiz_id, workspace_id)
    references public.assessment_quizzes(id, workspace_id)
    on delete cascade
);

-- Compatibility note & read-only diagnostic (no automatic deletion of rows):
-- On an older pre-hardened Proposal 006 database, inspect for any mismatched
-- quiz/workspace pairs before adding the composite FK:
--   select q.id, q.quiz_id, q.workspace_id as question_workspace_id,
--          z.workspace_id as quiz_workspace_id
--   from public.assessment_questions q
--   left join public.assessment_quizzes z on z.id = q.quiz_id
--   where z.id is null or q.workspace_id is distinct from z.workspace_id;
-- If any rows are returned, resolve them manually; otherwise the constraint
-- below fails loudly with SQLSTATE 23503 rather than silently deleting data.
do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'assessment_questions'
      and c.conname = 'fk_assessment_questions_quiz_workspace'
  ) then
    alter table public.assessment_questions
      add constraint fk_assessment_questions_quiz_workspace
      foreign key (quiz_id, workspace_id)
      references public.assessment_quizzes(id, workspace_id)
      on delete cascade;
  end if;
end $$;

create index if not exists idx_assessment_questions_quiz_order
  on public.assessment_questions (quiz_id, sort_order asc);

create or replace function public.protect_and_timestamp_assessment_question()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Question id cannot be changed.' using errcode = '42501';
  end if;
  if new.quiz_id is distinct from old.quiz_id then
    raise exception 'Question quiz_id cannot be changed.' using errcode = '42501';
  end if;
  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'Question workspace_id cannot be changed.' using errcode = '42501';
  end if;
  if new.created_at is distinct from old.created_at then
    raise exception 'Question created_at cannot be changed.' using errcode = '42501';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.protect_and_timestamp_assessment_question() from public, anon;
grant execute on function public.protect_and_timestamp_assessment_question() to authenticated;

drop trigger if exists trg_assessment_questions_before_write on public.assessment_questions;
create trigger trg_assessment_questions_before_write
  before insert or update on public.assessment_questions
  for each row
  execute function public.protect_and_timestamp_assessment_question();

alter table public.assessment_questions enable row level security;
revoke all on table public.assessment_questions from anon, public, authenticated;
grant select, insert, delete on table public.assessment_questions to authenticated;
grant update (
  sort_order,
  question_type,
  category,
  difficulty,
  prompt,
  options,
  correct_answers,
  explanation,
  rubric,
  marks,
  negative_marks
) on table public.assessment_questions to authenticated;

drop policy if exists "questions_trainer_only" on public.assessment_questions;
create policy "questions_trainer_only"
  on public.assessment_questions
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
    and exists (
      select 1
      from public.assessment_quizzes z
      where z.id = assessment_questions.quiz_id
        and z.workspace_id = assessment_questions.workspace_id
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Assessment Assignments (partial unique indexes prevent duplicate NULLs)
-- ---------------------------------------------------------------------------
create table if not exists public.assessment_assignments (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  student_user_id uuid references public.profiles(id) on delete cascade,
  assigned_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint fk_assessment_assignments_quiz_workspace
    foreign key (quiz_id, workspace_id)
    references public.assessment_quizzes(id, workspace_id)
    on delete cascade
);

-- Compatibility note & read-only diagnostic (no automatic deletion of rows):
-- On an older pre-hardened Proposal 006 database, inspect for any mismatched
-- quiz/workspace pairs before adding the composite FK:
--   select a.id, a.quiz_id, a.workspace_id as assignment_workspace_id,
--          z.workspace_id as quiz_workspace_id
--   from public.assessment_assignments a
--   left join public.assessment_quizzes z on z.id = a.quiz_id
--   where z.id is null or a.workspace_id is distinct from z.workspace_id;
-- If any rows are returned, resolve them manually; otherwise the constraint
-- below fails loudly with SQLSTATE 23503 rather than silently deleting data.
do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'assessment_assignments'
      and c.conname = 'fk_assessment_assignments_quiz_workspace'
  ) then
    alter table public.assessment_assignments
      add constraint fk_assessment_assignments_quiz_workspace
      foreign key (quiz_id, workspace_id)
      references public.assessment_quizzes(id, workspace_id)
      on delete cascade;
  end if;
end $$;

-- Drop legacy non-NULL-safe unique constraint if present on pre-hardened installs
alter table public.assessment_assignments
  drop constraint if exists assessment_assignments_quiz_id_student_user_id_key;

create unique index if not exists idx_assessment_assignments_quiz_student
  on public.assessment_assignments (quiz_id, student_user_id)
  where student_user_id is not null;

-- Compatibility note (no automatic deletion of existing data):
-- If an older pre-hardened draft of Proposal 006 was previously executed and
-- already contains duplicate all-learners rows (student_user_id is null),
-- creating idx_assessment_assignments_quiz_all_learners will fail with SQLSTATE
-- 23505. Before re-running, inspect manually with this read-only query:
--   select quiz_id, count(*)
--   from public.assessment_assignments
--   where student_user_id is null
--   group by quiz_id
--   having count(*) > 1;
-- Resolve any reported duplicates intentionally before creating the index.
create unique index if not exists idx_assessment_assignments_quiz_all_learners
  on public.assessment_assignments (quiz_id)
  where student_user_id is null;

create index if not exists idx_assessment_assignments_workspace_student
  on public.assessment_assignments (workspace_id, student_user_id);

-- Enforce server-generated created_at and assigned_by on INSERT and block
-- tampering with immutable assignment keys on UPDATE.
create or replace function public.protect_and_timestamp_assessment_assignment()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    new.assigned_by := auth.uid();
    new.created_at := now();
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Assignment id cannot be changed.' using errcode = '42501';
  end if;
  if new.quiz_id is distinct from old.quiz_id then
    raise exception 'Assignment quiz_id cannot be changed.' using errcode = '42501';
  end if;
  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'Assignment workspace_id cannot be changed.' using errcode = '42501';
  end if;
  if new.student_user_id is distinct from old.student_user_id then
    raise exception 'Assignment student_user_id cannot be changed.' using errcode = '42501';
  end if;
  if new.assigned_by is distinct from old.assigned_by then
    raise exception 'Assignment assigned_by cannot be changed.' using errcode = '42501';
  end if;
  if new.created_at is distinct from old.created_at then
    raise exception 'Assignment created_at cannot be changed.' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.protect_and_timestamp_assessment_assignment() from public, anon;
grant execute on function public.protect_and_timestamp_assessment_assignment() to authenticated;

drop trigger if exists trg_assessment_assignments_before_write on public.assessment_assignments;
create trigger trg_assessment_assignments_before_write
  before insert or update on public.assessment_assignments
  for each row
  execute function public.protect_and_timestamp_assessment_assignment();

alter table public.assessment_assignments enable row level security;
revoke all on table public.assessment_assignments from anon, public, authenticated;
grant select, insert, delete on table public.assessment_assignments to authenticated;

drop policy if exists "assignments_select_member" on public.assessment_assignments;
create policy "assignments_select_member"
  on public.assessment_assignments
  for select
  to authenticated
  using (
    public.is_workspace_member(workspace_id)
    and (
      student_user_id = auth.uid()
      or student_user_id is null
      or public.has_workspace_role(
        workspace_id,
        array['super_admin', 'admin_trainer']::public.workspace_role[]
      )
    )
  );

drop policy if exists "assignments_manage_trainer" on public.assessment_assignments;
drop policy if exists "assignments_insert_trainer" on public.assessment_assignments;
create policy "assignments_insert_trainer"
  on public.assessment_assignments
  for insert
  to authenticated
  with check (
    public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    )
    and assigned_by = auth.uid()
    and exists (
      select 1
      from public.assessment_quizzes z
      where z.id = assessment_assignments.quiz_id
        and z.workspace_id = assessment_assignments.workspace_id
    )
  );

drop policy if exists "assignments_delete_trainer" on public.assessment_assignments;
create policy "assignments_delete_trainer"
  on public.assessment_assignments
  for delete
  to authenticated
  using (
    public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    )
  );

-- ---------------------------------------------------------------------------
-- 4. Assessment Submissions
--    NO direct SELECT/INSERT/UPDATE/DELETE grants to authenticated/anon/public!
--    All reads and writes flow through validated SECURITY DEFINER RPCs below.
-- ---------------------------------------------------------------------------
create table if not exists public.assessment_submissions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  student_user_id uuid not null references public.profiles(id) on delete cascade,
  attempt_number integer not null default 1 check (attempt_number >= 1),
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  question_grades jsonb not null default '[]'::jsonb,
  objective_score numeric(8,2) not null default 0 check (objective_score >= 0),
  manual_score numeric(8,2) not null default 0 check (manual_score >= 0),
  total_score numeric(8,2) not null default 0 check (total_score >= 0),
  max_score numeric(8,2) not null default 0 check (max_score >= 0),
  percentage numeric(5,2) not null default 0 check (percentage between 0 and 100),
  passed boolean,
  grading_status text not null default 'pending_review' check (
    grading_status in ('auto_graded', 'pending_review', 'graded')
  ),
  is_late boolean not null default false,
  overall_feedback text not null default '' check (char_length(overall_feedback) <= 2000),
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  graded_at timestamptz,
  graded_by uuid references public.profiles(id) on delete set null,
  unique (quiz_id, student_user_id, attempt_number),
  constraint fk_assessment_submissions_quiz_workspace
    foreign key (quiz_id, workspace_id)
    references public.assessment_quizzes(id, workspace_id)
    on delete cascade,
  constraint chk_assessment_submissions_question_grades_array
    check (jsonb_typeof(question_grades) = 'array')
);

-- Idempotent compatibility guard for older pre-hardened Proposal 006 installs
-- created before updated_at existed on public.assessment_submissions.
alter table public.assessment_submissions
  add column if not exists updated_at timestamptz not null default now();

-- Compatibility note & read-only diagnostics (no automatic deletion/mutation):
-- On a pre-existing Proposal 006 database, inspect for inconsistent legacy rows
-- before adding the composite FK and JSON array CHECK constraint:
--   select s.id, s.quiz_id, s.workspace_id as submission_workspace_id,
--          z.workspace_id as quiz_workspace_id
--   from public.assessment_submissions s
--   left join public.assessment_quizzes z on z.id = s.quiz_id
--   where z.id is null or s.workspace_id is distinct from z.workspace_id;
--
--   select id, quiz_id, jsonb_typeof(question_grades) as actual_type
--   from public.assessment_submissions
--   where jsonb_typeof(question_grades) is distinct from 'array';
-- If any rows are returned, resolve them manually; otherwise PostgreSQL fails
-- loudly with SQLSTATE 23503 / 23514 rather than silently deleting legacy data.
do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'assessment_submissions'
      and c.conname = 'fk_assessment_submissions_quiz_workspace'
  ) then
    alter table public.assessment_submissions
      add constraint fk_assessment_submissions_quiz_workspace
      foreign key (quiz_id, workspace_id)
      references public.assessment_quizzes(id, workspace_id)
      on delete cascade;
  end if;

  if not exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'assessment_submissions'
      and c.conname = 'chk_assessment_submissions_question_grades_array'
  ) then
    alter table public.assessment_submissions
      add constraint chk_assessment_submissions_question_grades_array
      check (jsonb_typeof(question_grades) = 'array');
  end if;
end $$;

create index if not exists idx_assessment_submissions_quiz
  on public.assessment_submissions (quiz_id, submitted_at desc);

create index if not exists idx_assessment_submissions_workspace_student
  on public.assessment_submissions (workspace_id, student_user_id, submitted_at desc);

create or replace function public.protect_and_timestamp_assessment_submission()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    new.submitted_at := now();
    new.updated_at := now();
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Submission id cannot be changed.' using errcode = '42501';
  end if;
  if new.quiz_id is distinct from old.quiz_id then
    raise exception 'Submission quiz_id cannot be changed.' using errcode = '42501';
  end if;
  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'Submission workspace_id cannot be changed.' using errcode = '42501';
  end if;
  if new.student_user_id is distinct from old.student_user_id then
    raise exception 'Submission student_user_id cannot be changed.' using errcode = '42501';
  end if;
  if new.attempt_number is distinct from old.attempt_number then
    raise exception 'Submission attempt_number cannot be changed.' using errcode = '42501';
  end if;
  if new.submitted_at is distinct from old.submitted_at then
    raise exception 'Submission submitted_at cannot be changed.' using errcode = '42501';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.protect_and_timestamp_assessment_submission() from public, anon;
grant execute on function public.protect_and_timestamp_assessment_submission() to authenticated;

drop trigger if exists trg_assessment_submissions_before_write on public.assessment_submissions;
create trigger trg_assessment_submissions_before_write
  before insert or update on public.assessment_submissions
  for each row
  execute function public.protect_and_timestamp_assessment_submission();

alter table public.assessment_submissions enable row level security;

-- Lock down ALL direct table access from client roles (PostgREST defense-in-depth)
revoke all on table public.assessment_submissions from anon, public, authenticated;

-- Defense-in-depth RLS policies (trainer-only; students have zero direct table access)
drop policy if exists "submissions_select_own_or_trainer" on public.assessment_submissions;
drop policy if exists "submissions_select_trainer_only" on public.assessment_submissions;
create policy "submissions_select_trainer_only"
  on public.assessment_submissions
  for select
  to authenticated
  using (
    public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    )
  );

drop policy if exists "submissions_insert_own" on public.assessment_submissions;
drop policy if exists "submissions_grade_trainer" on public.assessment_submissions;
create policy "submissions_grade_trainer"
  on public.assessment_submissions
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

-- ---------------------------------------------------------------------------
-- 5. Safe Student & Trainer RPCs (SECURITY DEFINER with strict auth checks)
-- ---------------------------------------------------------------------------

-- 5A. Sanitized quiz questions for assigned students (zero answer key leak)
create or replace function public.get_student_quiz_questions(target_quiz_id uuid)
returns table (
  id uuid,
  sort_order integer,
  question_type text,
  category text,
  difficulty text,
  prompt text,
  options jsonb,
  marks numeric,
  negative_marks numeric
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    q.id,
    q.sort_order,
    q.question_type,
    q.category,
    q.difficulty,
    q.prompt,
    q.options,
    q.marks,
    q.negative_marks
  from public.assessment_questions q
  join public.assessment_quizzes z
    on z.id = q.quiz_id
   and q.workspace_id = z.workspace_id
  where auth.uid() is not null
    and q.quiz_id = target_quiz_id
    and z.status = 'published'
    and public.is_workspace_member(z.workspace_id)
    and (z.starts_at is null or z.starts_at <= now())
    and (z.ends_at is null or z.ends_at >= now() or z.allow_late_submissions = true)
    and exists (
      select 1
      from public.assessment_assignments aa
      where aa.quiz_id = z.id
        and aa.workspace_id = z.workspace_id
        and (aa.student_user_id = auth.uid() or aa.student_user_id is null)
    )
  order by q.sort_order asc;
$$;

revoke all on function public.get_student_quiz_questions(uuid) from public, anon;
grant execute on function public.get_student_quiz_questions(uuid) to authenticated;

-- 5B. Server-validated student submission RPC (race-safe, zero forged scores)
create or replace function public.submit_student_quiz_attempt(
  target_quiz_id uuid,
  submitted_answers jsonb
)
returns table (
  results_released boolean,
  submission_id uuid,
  attempt_number integer,
  submitted_at timestamptz,
  is_late boolean,
  grading_status text,
  total_score numeric,
  max_score numeric,
  percentage numeric,
  passed boolean,
  overall_feedback text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_quiz public.assessment_quizzes%rowtype;
  v_is_assigned boolean;
  v_is_late boolean := false;
  v_next_attempt integer;
  v_max_score numeric(8,2) := 0;
  v_inserted public.assessment_submissions%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if submitted_answers is null or jsonb_typeof(submitted_answers) <> 'object' then
    raise exception 'Submitted answers must be a JSON object.' using errcode = '22023';
  end if;

  -- Serialize concurrent submissions from the same student for the same quiz
  perform pg_advisory_xact_lock(hashtext(v_user_id::text || ':' || target_quiz_id::text));

  select * into v_quiz
  from public.assessment_quizzes z
  where z.id = target_quiz_id;

  if not found then
    raise exception 'Quiz not found.' using errcode = 'P0002';
  end if;

  if not public.is_workspace_member(v_quiz.workspace_id) then
    raise exception 'Workspace membership required.' using errcode = '42501';
  end if;

  if v_quiz.status <> 'published' then
    raise exception 'Quiz is not published for submissions.' using errcode = '42501';
  end if;

  select exists (
    select 1
    from public.assessment_assignments aa
    where aa.quiz_id = v_quiz.id
      and aa.workspace_id = v_quiz.workspace_id
      and (aa.student_user_id = v_user_id or aa.student_user_id is null)
  ) into v_is_assigned;

  if not v_is_assigned then
    raise exception 'Quiz is not assigned to this learner.' using errcode = '42501';
  end if;

  if v_quiz.starts_at is not null and now() < v_quiz.starts_at then
    raise exception 'Quiz has not opened yet.' using errcode = '42501';
  end if;

  if v_quiz.ends_at is not null and now() > v_quiz.ends_at then
    if not v_quiz.allow_late_submissions then
      raise exception 'Quiz deadline has passed and late submissions are disabled.' using errcode = '42501';
    end if;
    v_is_late := true;
  end if;

  select coalesce(max(s.attempt_number), 0) + 1
    into v_next_attempt
  from public.assessment_submissions s
  where s.quiz_id = v_quiz.id
    and s.student_user_id = v_user_id;

  if v_next_attempt > v_quiz.max_attempts then
    raise exception 'Maximum attempt limit reached.' using errcode = '42501';
  end if;

  select coalesce(sum(q.marks), 0)::numeric(8,2)
    into v_max_score
  from public.assessment_questions q
  where q.quiz_id = v_quiz.id
    and q.workspace_id = v_quiz.workspace_id;

  -- Never trust client-supplied scores, pass flags, or grading metadata.
  -- Records strictly as pending_review until trainer/server grading completes.
  insert into public.assessment_submissions (
    quiz_id,
    workspace_id,
    student_user_id,
    attempt_number,
    answers,
    question_grades,
    objective_score,
    manual_score,
    total_score,
    max_score,
    percentage,
    passed,
    grading_status,
    is_late,
    overall_feedback,
    graded_at,
    graded_by
  ) values (
    v_quiz.id,
    v_quiz.workspace_id,
    v_user_id,
    v_next_attempt,
    submitted_answers,
    '[]'::jsonb,
    0,
    0,
    0,
    v_max_score,
    0,
    null,
    'pending_review',
    v_is_late,
    '',
    null,
    null
  ) returning * into v_inserted;

  return query select
    v_quiz.release_results,
    v_inserted.id,
    v_inserted.attempt_number,
    v_inserted.submitted_at,
    v_inserted.is_late,
    v_inserted.grading_status,
    case when v_quiz.release_results then v_inserted.total_score else null end,
    case when v_quiz.release_results then v_inserted.max_score else null end,
    case when v_quiz.release_results then v_inserted.percentage else null end,
    case when v_quiz.release_results then v_inserted.passed else null end,
    case when v_quiz.release_results then v_inserted.overall_feedback else null end;
end;
$$;

revoke all on function public.submit_student_quiz_attempt(uuid, jsonb) from public, anon;
grant execute on function public.submit_student_quiz_attempt(uuid, jsonb) to authenticated;

-- 5C. Student-safe submission history RPC (strictly hides scores until release)
create or replace function public.get_my_quiz_submissions(target_quiz_id uuid)
returns table (
  results_released boolean,
  submission_id uuid,
  attempt_number integer,
  submitted_at timestamptz,
  is_late boolean,
  grading_status text,
  total_score numeric,
  max_score numeric,
  percentage numeric,
  passed boolean,
  overall_feedback text,
  explanations jsonb
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    z.release_results as results_released,
    s.id as submission_id,
    s.attempt_number,
    s.submitted_at,
    s.is_late,
    s.grading_status,
    case when z.release_results then s.total_score else null end as total_score,
    case when z.release_results then s.max_score else null end as max_score,
    case when z.release_results then s.percentage else null end as percentage,
    case when z.release_results then s.passed else null end as passed,
    case when z.release_results then s.overall_feedback else null end as overall_feedback,
    case
      when z.release_results then coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'questionId', q.id,
            'prompt', q.prompt,
            'awardedMarks', coalesce((g.elem ->> 'awardedMarks')::numeric, 0),
            'maxMarks', q.marks,
            'correctAnswers', q.correct_answers,
            'explanation', q.explanation,
            'feedback', coalesce(g.elem ->> 'feedback', '')
          )
          order by q.sort_order asc
        )
        from public.assessment_questions q
        left join lateral (
          select elem
          from jsonb_array_elements(s.question_grades) as elem
          where elem ->> 'questionId' = q.id::text
          limit 1
        ) g on true
        where q.quiz_id = z.id
          and q.workspace_id = z.workspace_id
      ), '[]'::jsonb)
      else '[]'::jsonb
    end as explanations
  from public.assessment_submissions s
  join public.assessment_quizzes z
    on z.id = s.quiz_id
   and z.workspace_id = s.workspace_id
  where auth.uid() is not null
    and s.quiz_id = target_quiz_id
    and s.student_user_id = auth.uid()
    and public.is_workspace_member(z.workspace_id)
  order by s.attempt_number desc;
$$;

revoke all on function public.get_my_quiz_submissions(uuid) from public, anon;
grant execute on function public.get_my_quiz_submissions(uuid) to authenticated;

-- 5D. Trainer-only submission list RPC
create or replace function public.get_trainer_quiz_submissions(target_quiz_id uuid)
returns table (
  id uuid,
  quiz_id uuid,
  workspace_id uuid,
  student_user_id uuid,
  attempt_number integer,
  answers jsonb,
  question_grades jsonb,
  objective_score numeric,
  manual_score numeric,
  total_score numeric,
  max_score numeric,
  percentage numeric,
  passed boolean,
  grading_status text,
  is_late boolean,
  overall_feedback text,
  submitted_at timestamptz,
  graded_at timestamptz,
  graded_by uuid
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    s.id,
    s.quiz_id,
    s.workspace_id,
    s.student_user_id,
    s.attempt_number,
    s.answers,
    s.question_grades,
    s.objective_score,
    s.manual_score,
    s.total_score,
    s.max_score,
    s.percentage,
    s.passed,
    s.grading_status,
    s.is_late,
    s.overall_feedback,
    s.submitted_at,
    s.graded_at,
    s.graded_by
  from public.assessment_submissions s
  join public.assessment_quizzes z
    on z.id = s.quiz_id
   and z.workspace_id = s.workspace_id
  where auth.uid() is not null
    and s.quiz_id = target_quiz_id
    and public.has_workspace_role(
      z.workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    )
  order by s.submitted_at desc;
$$;

revoke all on function public.get_trainer_quiz_submissions(uuid) from public, anon;
grant execute on function public.get_trainer_quiz_submissions(uuid) to authenticated;

-- 5E. Trainer-only single submission lookup RPC
create or replace function public.get_trainer_quiz_submission_by_id(target_submission_id uuid)
returns table (
  id uuid,
  quiz_id uuid,
  workspace_id uuid,
  student_user_id uuid,
  attempt_number integer,
  answers jsonb,
  question_grades jsonb,
  objective_score numeric,
  manual_score numeric,
  total_score numeric,
  max_score numeric,
  percentage numeric,
  passed boolean,
  grading_status text,
  is_late boolean,
  overall_feedback text,
  submitted_at timestamptz,
  graded_at timestamptz,
  graded_by uuid
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    s.id,
    s.quiz_id,
    s.workspace_id,
    s.student_user_id,
    s.attempt_number,
    s.answers,
    s.question_grades,
    s.objective_score,
    s.manual_score,
    s.total_score,
    s.max_score,
    s.percentage,
    s.passed,
    s.grading_status,
    s.is_late,
    s.overall_feedback,
    s.submitted_at,
    s.graded_at,
    s.graded_by
  from public.assessment_submissions s
  where auth.uid() is not null
    and s.id = target_submission_id
    and public.has_workspace_role(
      s.workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    );
$$;

revoke all on function public.get_trainer_quiz_submission_by_id(uuid) from public, anon;
grant execute on function public.get_trainer_quiz_submission_by_id(uuid) to authenticated;

-- 5F. Trainer-only grading write RPC (server-clamped & workspace-scoped)
create or replace function public.save_trainer_submission_grade(
  target_submission_id uuid,
  next_question_grades jsonb,
  next_objective_score numeric,
  next_manual_score numeric,
  next_total_score numeric,
  next_max_score numeric,
  next_percentage numeric,
  next_passed boolean,
  next_grading_status text,
  next_overall_feedback text
)
returns table (
  id uuid,
  quiz_id uuid,
  workspace_id uuid,
  student_user_id uuid,
  attempt_number integer,
  answers jsonb,
  question_grades jsonb,
  objective_score numeric,
  manual_score numeric,
  total_score numeric,
  max_score numeric,
  percentage numeric,
  passed boolean,
  grading_status text,
  is_late boolean,
  overall_feedback text,
  submitted_at timestamptz,
  graded_at timestamptz,
  graded_by uuid
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing public.assessment_submissions%rowtype;
  v_safe_max numeric(8,2);
  v_safe_obj numeric(8,2);
  v_safe_man numeric(8,2);
  v_safe_total numeric(8,2);
  v_safe_pct numeric(5,2);
begin
  if v_user_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if next_grading_status not in ('auto_graded', 'pending_review', 'graded') then
    raise exception 'Invalid grading status.' using errcode = '22023';
  end if;

  if next_question_grades is not null and jsonb_typeof(next_question_grades) <> 'array' then
    raise exception 'question_grades must be a JSON array.' using errcode = '22023';
  end if;

  select * into v_existing
  from public.assessment_submissions s
  where s.id = target_submission_id;

  if not found then
    raise exception 'Submission not found.' using errcode = 'P0002';
  end if;

  if not public.has_workspace_role(
    v_existing.workspace_id,
    array['super_admin', 'admin_trainer']::public.workspace_role[]
  ) then
    raise exception 'Trainer role required to grade submissions.' using errcode = '42501';
  end if;

  v_safe_max := greatest(0, coalesce(next_max_score, 0))::numeric(8,2);
  v_safe_obj := least(v_safe_max, greatest(0, coalesce(next_objective_score, 0)))::numeric(8,2);
  v_safe_man := least(v_safe_max, greatest(0, coalesce(next_manual_score, 0)))::numeric(8,2);
  v_safe_total := least(v_safe_max, greatest(0, coalesce(next_total_score, 0)))::numeric(8,2);
  v_safe_pct := least(100, greatest(0, coalesce(next_percentage, 0)))::numeric(5,2);

  return query
  update public.assessment_submissions s
  set
    question_grades = coalesce(next_question_grades, '[]'::jsonb),
    objective_score = v_safe_obj,
    manual_score = v_safe_man,
    total_score = v_safe_total,
    max_score = v_safe_max,
    percentage = v_safe_pct,
    passed = next_passed,
    grading_status = next_grading_status,
    overall_feedback = left(coalesce(next_overall_feedback, ''), 2000),
    graded_at = now(),
    graded_by = v_user_id,
    updated_at = now()
  where s.id = target_submission_id
    and s.workspace_id = v_existing.workspace_id
  returning
    s.id,
    s.quiz_id,
    s.workspace_id,
    s.student_user_id,
    s.attempt_number,
    s.answers,
    s.question_grades,
    s.objective_score,
    s.manual_score,
    s.total_score,
    s.max_score,
    s.percentage,
    s.passed,
    s.grading_status,
    s.is_late,
    s.overall_feedback,
    s.submitted_at,
    s.graded_at,
    s.graded_by;
end;
$$;

revoke all on function public.save_trainer_submission_grade(
  uuid, jsonb, numeric, numeric, numeric, numeric, numeric, boolean, text, text
) from public, anon;
grant execute on function public.save_trainer_submission_grade(
  uuid, jsonb, numeric, numeric, numeric, numeric, numeric, boolean, text, text
) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Safe Workspace Invitations (strict DB-level privilege escalation guard)
-- ---------------------------------------------------------------------------
create table if not exists public.workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email text not null check (position('@' in email) > 1 and char_length(email) <= 254),
  intended_role public.workspace_role not null default 'team_member' check (
    intended_role in ('team_member', 'student_viewer', 'admin_trainer')
  ),
  status text not null default 'pending' check (
    status in ('pending', 'accepted', 'revoked', 'expired')
  ),
  note text not null default '' check (char_length(note) <= 400),
  invited_by uuid not null references public.profiles(id) on delete restrict,
  accepted_by uuid references public.profiles(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '14 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workspace_invitations_workspace_status
  on public.workspace_invitations (workspace_id, status, created_at desc);

create or replace function public.protect_and_timestamp_workspace_invitation()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if new.intended_role = 'super_admin'::public.workspace_role then
    raise exception 'Invitations can never grant super_admin.' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    new.invited_by := auth.uid();
    new.email := lower(btrim(new.email));
    new.status := 'pending';
    new.created_at := now();
    new.updated_at := now();
    if new.expires_at <= now() then
      raise exception 'Invitation expiry must be in the future.' using errcode = '22023';
    end if;
    return new;
  end if;

  -- Prevent tampering with immutable invitation fields on UPDATE
  if new.id is distinct from old.id then
    raise exception 'Invitation id cannot be changed.' using errcode = '42501';
  end if;
  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'Invitation workspace_id cannot be changed.' using errcode = '42501';
  end if;
  if new.email is distinct from old.email then
    raise exception 'Invitation email cannot be changed.' using errcode = '42501';
  end if;
  if new.intended_role is distinct from old.intended_role then
    raise exception 'Invitation intended_role cannot be changed.' using errcode = '42501';
  end if;
  if new.invited_by is distinct from old.invited_by then
    raise exception 'Invitation invited_by cannot be changed.' using errcode = '42501';
  end if;
  if new.expires_at is distinct from old.expires_at then
    raise exception 'Invitation expires_at cannot be changed.' using errcode = '42501';
  end if;
  if new.created_at is distinct from old.created_at then
    raise exception 'Invitation created_at cannot be changed.' using errcode = '42501';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.protect_and_timestamp_workspace_invitation() from public, anon;
grant execute on function public.protect_and_timestamp_workspace_invitation() to authenticated;

drop trigger if exists trg_workspace_invitations_before_write on public.workspace_invitations;
create trigger trg_workspace_invitations_before_write
  before insert or update on public.workspace_invitations
  for each row
  execute function public.protect_and_timestamp_workspace_invitation();

alter table public.workspace_invitations enable row level security;
revoke all on table public.workspace_invitations from anon, public, authenticated;
grant select, insert on table public.workspace_invitations to authenticated;
grant update (status) on table public.workspace_invitations to authenticated;

drop policy if exists "invitations_manage_admin_trainer" on public.workspace_invitations;
drop policy if exists "invitations_select_admin_trainer" on public.workspace_invitations;
create policy "invitations_select_admin_trainer"
  on public.workspace_invitations
  for select
  to authenticated
  using (
    public.has_workspace_role(
      workspace_id,
      array['super_admin', 'admin_trainer']::public.workspace_role[]
    )
  );

drop policy if exists "invitations_insert_role_scoped" on public.workspace_invitations;
create policy "invitations_insert_role_scoped"
  on public.workspace_invitations
  for insert
  to authenticated
  with check (
    invited_by = auth.uid()
    and status = 'pending'
    and expires_at > now()
    and (
      (
        public.has_workspace_role(
          workspace_id,
          array['super_admin']::public.workspace_role[]
        )
        and intended_role in ('team_member', 'student_viewer', 'admin_trainer')
      )
      or (
        public.has_workspace_role(
          workspace_id,
          array['admin_trainer']::public.workspace_role[]
        )
        and intended_role in ('team_member', 'student_viewer')
      )
    )
  );

drop policy if exists "invitations_update_role_scoped" on public.workspace_invitations;
create policy "invitations_update_role_scoped"
  on public.workspace_invitations
  for update
  to authenticated
  using (
    public.has_workspace_role(
      workspace_id,
      array['super_admin']::public.workspace_role[]
    )
    or (
      public.has_workspace_role(
        workspace_id,
        array['admin_trainer']::public.workspace_role[]
      )
      and intended_role in ('team_member', 'student_viewer')
    )
  )
  with check (
    status in ('revoked', 'expired')
    and (
      public.has_workspace_role(
        workspace_id,
        array['super_admin']::public.workspace_role[]
      )
      or (
        public.has_workspace_role(
          workspace_id,
          array['admin_trainer']::public.workspace_role[]
        )
        and intended_role in ('team_member', 'student_viewer')
      )
    )
  );

commit;

-- =============================================================================
-- Safe Rollback Instructions (Manual Review Only — Do NOT run blindly)
-- =============================================================================
-- To pause Proposal 006 RPCs and triggers WITHOUT deleting quiz, submission, or invitation rows:
--   begin;
--     drop function if exists public.get_student_quiz_questions(uuid);
--     drop function if exists public.submit_student_quiz_attempt(uuid, jsonb);
--     drop function if exists public.get_my_quiz_submissions(uuid);
--     drop function if exists public.get_trainer_quiz_submissions(uuid);
--     drop function if exists public.get_trainer_quiz_submission_by_id(uuid);
--     drop function if exists public.save_trainer_submission_grade(
--       uuid, jsonb, numeric, numeric, numeric, numeric, numeric, boolean, text, text
--     );
--     drop trigger if exists trg_assessment_quizzes_before_write on public.assessment_quizzes;
--     drop trigger if exists trg_assessment_questions_before_write on public.assessment_questions;
--     drop trigger if exists trg_assessment_assignments_before_write on public.assessment_assignments;
--     drop trigger if exists trg_assessment_submissions_before_write on public.assessment_submissions;
--     drop trigger if exists trg_workspace_invitations_before_write on public.workspace_invitations;
--     drop function if exists public.protect_and_timestamp_assessment_quiz();
--     drop function if exists public.protect_and_timestamp_assessment_question();
--     drop function if exists public.protect_and_timestamp_assessment_assignment();
--     drop function if exists public.protect_and_timestamp_assessment_submission();
--     drop function if exists public.protect_and_timestamp_workspace_invitation();
--     drop policy if exists "invitations_update_role_scoped" on public.workspace_invitations;
--   commit;
-- Export rows before ever dropping tables: assessment_submissions, assessment_assignments,
-- assessment_questions, assessment_quizzes, and workspace_invitations.
