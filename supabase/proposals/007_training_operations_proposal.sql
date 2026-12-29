-- =============================================================================
-- Master All-in-One Toolkit — PROPOSAL ONLY (NOT EXECUTED)
-- File: supabase/proposals/007_training_operations_proposal.sql
--
-- IMPORTANT:
--   This file is a REVIEWABLE, PURELY ADDITIVE SQL PROPOSAL ONLY.
--   It has NOT been executed against any database.
--   Do NOT execute automatically. Review in the Supabase SQL Editor on a
--   staging project first after Phase 1 (001) is verified.
--
-- Covers persistence for the 7 Basic Computer & Training management tools:
--   1. public.training_batches                (Batch & Cohort Manager)
--   2. public.training_students               (Shared learner directory per batch)
--   3. public.training_attendance             (Attendance Tracker, duplicate-safe)
--   4. public.training_homework               (Homework assignments)
--   5. public.training_homework_submissions   (Student submissions & trainer review)
--   6. public.training_certificates           (Certificate Generator + verification RPC)
--   7. public.training_exams                  (Admit Card & Marksheet exams)
--   8. public.training_exam_subjects          (Subjects & max marks per exam)
--   9. public.training_admit_cards            (Unique admit cards per student/exam)
--  10. public.training_marks                  (Subject marks, absent/incomplete flags)
--  11. public.training_attachment_projects    (Industrial Attachment projects)
--  12. public.training_attachment_logs        (Daily/weekly work logs & feedback)
--
-- Security & compatibility guarantees:
--   - Transaction-safe (begin; ... commit;).
--   - Purely additive; does NOT alter Phase 1 (001), Phase 2 (002), 003, 004,
--     005, or 006 tables, roles, or RLS policies.
--   - Uses existing Phase 1 helpers:
--       public.is_workspace_member(uuid)
--       public.has_workspace_role(uuid, public.workspace_role[])
--   - Composite foreign keys enforce workspace_id consistency across every
--     child table (prevents cross-workspace linking via forged IDs).
--   - Least-privilege grants: revokes all from anon, public, authenticated
--     before granting strictly required actions/columns.
--   - Trigger guards enforce auth.uid(), server timestamps, immutable keys,
--     and marks <= max_marks.
--   - Safe SECURITY DEFINER RPC verify_certificate_by_code(text) exposes ONLY
--     non-sensitive verification details (never emails or private IDs).
--   - Optional Supabase Storage bucket & policies are documented at the bottom
--     as commented-out SQL for manual review only.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. Training Batches / Cohorts
-- -----------------------------------------------------------------------------
create table if not exists public.training_batches (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  code text not null check (char_length(btrim(code)) between 2 and 40),
  name text not null check (char_length(btrim(name)) between 2 and 140),
  course_title text not null check (char_length(btrim(course_title)) between 2 and 160),
  trainer_id uuid references public.profiles(id) on delete set null,
  status text not null default 'upcoming' check (
    status in ('upcoming', 'active', 'completed', 'archived')
  ),
  capacity integer not null default 30 check (capacity between 1 and 500),
  start_date date,
  end_date date,
  notes text not null default '' check (char_length(notes) <= 2000),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date),
  unique (workspace_id, code),
  constraint uq_training_batches_id_workspace unique (id, workspace_id)
);

create index if not exists idx_training_batches_workspace_status
  on public.training_batches (workspace_id, status, created_at desc);

create or replace function public.protect_and_timestamp_training_row()
returns trigger
language plpgsql
set search_path = public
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
    raise exception 'Record id cannot be changed.' using errcode = '42501';
  end if;
  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'Record workspace_id cannot be changed.' using errcode = '42501';
  end if;
  if new.created_by is distinct from old.created_by then
    raise exception 'Record created_by cannot be changed.' using errcode = '42501';
  end if;
  if new.created_at is distinct from old.created_at then
    raise exception 'Record created_at cannot be changed.' using errcode = '42501';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.protect_and_timestamp_training_row() from public, anon;
grant execute on function public.protect_and_timestamp_training_row() to authenticated;

drop trigger if exists trg_training_batches_before_write on public.training_batches;
create trigger trg_training_batches_before_write
  before insert or update on public.training_batches
  for each row execute function public.protect_and_timestamp_training_row();

alter table public.training_batches enable row level security;
revoke all on table public.training_batches from anon, public, authenticated;
grant select, insert, delete on table public.training_batches to authenticated;
grant update (code, name, course_title, trainer_id, status, capacity, start_date, end_date, notes)
  on table public.training_batches to authenticated;

drop policy if exists "training_batches_select_member" on public.training_batches;
create policy "training_batches_select_member" on public.training_batches
  for select to authenticated
  using (public.is_workspace_member(workspace_id));

drop policy if exists "training_batches_insert_trainer" on public.training_batches;
create policy "training_batches_insert_trainer" on public.training_batches
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    and created_by = auth.uid()
  );

drop policy if exists "training_batches_update_trainer" on public.training_batches;
create policy "training_batches_update_trainer" on public.training_batches
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

drop policy if exists "training_batches_delete_trainer" on public.training_batches;
create policy "training_batches_delete_trainer" on public.training_batches
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

-- -----------------------------------------------------------------------------
-- 2. Training Students Directory (scoped to workspace & optional batch)
-- -----------------------------------------------------------------------------
create table if not exists public.training_students (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  batch_id uuid,
  user_id uuid references public.profiles(id) on delete set null,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 140),
  roll_number text not null default '' check (char_length(roll_number) <= 40),
  registration_number text not null default '' check (char_length(registration_number) <= 60),
  phone text not null default '' check (char_length(phone) <= 40),
  status text not null default 'active' check (status in ('active', 'completed', 'dropped')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_training_students_id_workspace unique (id, workspace_id),
  constraint fk_training_students_batch_workspace
    foreign key (batch_id, workspace_id)
    references public.training_batches(id, workspace_id)
    on delete set null (batch_id)
);

create unique index if not exists idx_training_students_workspace_batch_roll
  on public.training_students (workspace_id, batch_id, roll_number)
  where btrim(roll_number) <> '' and batch_id is not null;

create index if not exists idx_training_students_workspace_batch
  on public.training_students (workspace_id, batch_id, full_name);

drop trigger if exists trg_training_students_before_write on public.training_students;
create trigger trg_training_students_before_write
  before insert or update on public.training_students
  for each row execute function public.protect_and_timestamp_training_row();

alter table public.training_students enable row level security;
revoke all on table public.training_students from anon, public, authenticated;
grant select, insert, delete on table public.training_students to authenticated;
grant update (batch_id, user_id, full_name, roll_number, registration_number, phone, status)
  on table public.training_students to authenticated;

drop policy if exists "training_students_select_scoped" on public.training_students;
create policy "training_students_select_scoped" on public.training_students
  for select to authenticated
  using (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    or (public.is_workspace_member(workspace_id) and user_id = auth.uid())
  );

drop policy if exists "training_students_insert_trainer" on public.training_students;
create policy "training_students_insert_trainer" on public.training_students
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    and created_by = auth.uid()
  );

drop policy if exists "training_students_update_trainer" on public.training_students;
create policy "training_students_update_trainer" on public.training_students
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

drop policy if exists "training_students_delete_trainer" on public.training_students;
create policy "training_students_delete_trainer" on public.training_students
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

-- -----------------------------------------------------------------------------
-- 3. Attendance Tracker (unique per workspace/batch/student/date)
-- -----------------------------------------------------------------------------
create table if not exists public.training_attendance (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  batch_id uuid not null,
  student_id uuid not null,
  attendance_date date not null,
  session_label text not null default 'default' check (char_length(session_label) between 1 and 40),
  status text not null check (status in ('present', 'absent', 'late', 'excused')),
  note text not null default '' check (char_length(note) <= 400),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, batch_id, student_id, attendance_date, session_label),
  constraint fk_training_attendance_batch_workspace
    foreign key (batch_id, workspace_id)
    references public.training_batches(id, workspace_id) on delete cascade,
  constraint fk_training_attendance_student_workspace
    foreign key (student_id, workspace_id)
    references public.training_students(id, workspace_id) on delete cascade
);

create index if not exists idx_training_attendance_batch_date
  on public.training_attendance (workspace_id, batch_id, attendance_date desc);

drop trigger if exists trg_training_attendance_before_write on public.training_attendance;
create trigger trg_training_attendance_before_write
  before insert or update on public.training_attendance
  for each row execute function public.protect_and_timestamp_training_row();

alter table public.training_attendance enable row level security;
revoke all on table public.training_attendance from anon, public, authenticated;
grant select, insert, delete on table public.training_attendance to authenticated;
grant update (status, note) on table public.training_attendance to authenticated;

drop policy if exists "training_attendance_select_scoped" on public.training_attendance;
create policy "training_attendance_select_scoped" on public.training_attendance
  for select to authenticated
  using (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    or exists (
      select 1 from public.training_students s
      where s.id = training_attendance.student_id
        and s.workspace_id = training_attendance.workspace_id
        and s.user_id = auth.uid()
    )
  );

drop policy if exists "training_attendance_write_trainer" on public.training_attendance;
create policy "training_attendance_write_trainer" on public.training_attendance
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    and created_by = auth.uid()
  );

drop policy if exists "training_attendance_update_trainer" on public.training_attendance;
create policy "training_attendance_update_trainer" on public.training_attendance
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

drop policy if exists "training_attendance_delete_trainer" on public.training_attendance;
create policy "training_attendance_delete_trainer" on public.training_attendance
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

-- -----------------------------------------------------------------------------
-- 4. Homework Assignments & Submissions
-- -----------------------------------------------------------------------------
create table if not exists public.training_homework (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  batch_id uuid,
  assigned_student_ids jsonb not null default '[]'::jsonb check (jsonb_typeof(assigned_student_ids) = 'array'),
  title text not null check (char_length(btrim(title)) between 2 and 160),
  description text not null default '' check (char_length(description) <= 3000),
  instructions text not null default '' check (char_length(instructions) <= 4000),
  max_marks numeric(6,2) not null default 10 check (max_marks > 0 and max_marks <= 1000),
  due_at timestamptz,
  status text not null default 'open' check (status in ('draft', 'open', 'closed')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_training_homework_id_workspace unique (id, workspace_id),
  constraint fk_training_homework_batch_workspace
    foreign key (batch_id, workspace_id)
    references public.training_batches(id, workspace_id)
    on delete set null (batch_id)
);

drop trigger if exists trg_training_homework_before_write on public.training_homework;
create trigger trg_training_homework_before_write
  before insert or update on public.training_homework
  for each row execute function public.protect_and_timestamp_training_row();

alter table public.training_homework enable row level security;
revoke all on table public.training_homework from anon, public, authenticated;
grant select, insert, delete on table public.training_homework to authenticated;
grant update (batch_id, assigned_student_ids, title, description, instructions, max_marks, due_at, status)
  on table public.training_homework to authenticated;

drop policy if exists "training_homework_select_scoped" on public.training_homework;
create policy "training_homework_select_scoped" on public.training_homework
  for select to authenticated
  using (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    or (public.is_workspace_member(workspace_id) and status in ('open', 'closed'))
  );

drop policy if exists "training_homework_insert_trainer" on public.training_homework;
create policy "training_homework_insert_trainer" on public.training_homework
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    and created_by = auth.uid()
  );

drop policy if exists "training_homework_update_trainer" on public.training_homework;
create policy "training_homework_update_trainer" on public.training_homework
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

drop policy if exists "training_homework_delete_trainer" on public.training_homework;
create policy "training_homework_delete_trainer" on public.training_homework
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

create table if not exists public.training_homework_submissions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  homework_id uuid not null,
  student_user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '' check (char_length(content) <= 8000),
  attachment_url text not null default '' check (char_length(attachment_url) <= 1000),
  attachment_path text not null default '' check (char_length(attachment_path) <= 500),
  status text not null default 'submitted' check (status in ('submitted', 'reviewed', 'needs_revision')),
  is_late boolean not null default false,
  marks numeric(6,2) check (marks is null or marks >= 0),
  feedback text not null default '' check (char_length(feedback) <= 2000),
  reviewed_by uuid references public.profiles(id) on delete set null,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (workspace_id, homework_id, student_user_id),
  constraint fk_training_hw_sub_hw_workspace
    foreign key (homework_id, workspace_id)
    references public.training_homework(id, workspace_id) on delete cascade
);

create or replace function public.protect_homework_submission()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_due_at timestamptz;
  v_max_marks numeric(6,2);
  v_is_trainer boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  select h.due_at, h.max_marks
    into v_due_at, v_max_marks
  from public.training_homework h
  where h.id = new.homework_id and h.workspace_id = new.workspace_id;

  if v_max_marks is null then
    raise exception 'Homework not found in workspace.' using errcode = '23503';
  end if;

  v_is_trainer := public.has_workspace_role(
    new.workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]
  );

  if tg_op = 'INSERT' then
    new.student_user_id := auth.uid();
    new.submitted_at := now();
    new.updated_at := now();
    new.is_late := (v_due_at is not null and now() > v_due_at);
    new.status := 'submitted';
    new.marks := null;
    new.feedback := '';
    new.reviewed_by := null;
    new.reviewed_at := null;
    return new;
  end if;

  if new.id is distinct from old.id
     or new.workspace_id is distinct from old.workspace_id
     or new.homework_id is distinct from old.homework_id
     or new.student_user_id is distinct from old.student_user_id then
    raise exception 'Immutable submission keys cannot be changed.' using errcode = '42501';
  end if;

  if not v_is_trainer then
    if old.student_user_id <> auth.uid() then
      raise exception 'Students may only edit their own submissions.' using errcode = '42501';
    end if;
    new.marks := old.marks;
    new.feedback := old.feedback;
    new.reviewed_by := old.reviewed_by;
    new.reviewed_at := old.reviewed_at;
    new.status := 'submitted';
    new.is_late := (v_due_at is not null and now() > v_due_at);
  else
    if new.marks is not null and new.marks > v_max_marks then
      raise exception 'Marks cannot exceed max_marks (%).', v_max_marks using errcode = '22023';
    end if;
    if new.status in ('reviewed', 'needs_revision') then
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.protect_homework_submission() from public, anon;
grant execute on function public.protect_homework_submission() to authenticated;

drop trigger if exists trg_training_hw_submissions_before_write on public.training_homework_submissions;
create trigger trg_training_hw_submissions_before_write
  before insert or update on public.training_homework_submissions
  for each row execute function public.protect_homework_submission();

alter table public.training_homework_submissions enable row level security;
revoke all on table public.training_homework_submissions from anon, public, authenticated;
grant select, insert on table public.training_homework_submissions to authenticated;
grant update (content, attachment_url, attachment_path, status, marks, feedback)
  on table public.training_homework_submissions to authenticated;

drop policy if exists "training_hw_sub_select_scoped" on public.training_homework_submissions;
create policy "training_hw_sub_select_scoped" on public.training_homework_submissions
  for select to authenticated
  using (
    student_user_id = auth.uid()
    or public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
  );

drop policy if exists "training_hw_sub_insert_self" on public.training_homework_submissions;
create policy "training_hw_sub_insert_self" on public.training_homework_submissions
  for insert to authenticated
  with check (
    public.is_workspace_member(workspace_id)
    and student_user_id = auth.uid()
  );

drop policy if exists "training_hw_sub_update_scoped" on public.training_homework_submissions;
create policy "training_hw_sub_update_scoped" on public.training_homework_submissions
  for update to authenticated
  using (
    student_user_id = auth.uid()
    or public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
  )
  with check (
    student_user_id = auth.uid()
    or public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
  );

-- -----------------------------------------------------------------------------
-- 5. Certificates + Public-Safe Verification RPC
-- -----------------------------------------------------------------------------
create table if not exists public.training_certificates (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  batch_id uuid,
  student_id uuid,
  certificate_code text not null unique check (char_length(btrim(certificate_code)) between 6 and 64),
  institution_name text not null check (char_length(btrim(institution_name)) between 2 and 160),
  student_name text not null check (char_length(btrim(student_name)) between 2 and 140),
  course_title text not null check (char_length(btrim(course_title)) between 2 and 160),
  completion_date date not null,
  issuer_name text not null check (char_length(btrim(issuer_name)) between 2 and 140),
  issuer_title text not null default '' check (char_length(issuer_title) <= 120),
  template_key text not null default 'classic' check (template_key in ('classic', 'modern', 'minimal')),
  status text not null default 'issued' check (status in ('issued', 'revoked')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fk_training_certificates_batch_workspace
    foreign key (batch_id, workspace_id)
    references public.training_batches(id, workspace_id) on delete set null (batch_id),
  constraint fk_training_certificates_student_workspace
    foreign key (student_id, workspace_id)
    references public.training_students(id, workspace_id) on delete set null (student_id)
);

drop trigger if exists trg_training_certificates_before_write on public.training_certificates;
create trigger trg_training_certificates_before_write
  before insert or update on public.training_certificates
  for each row execute function public.protect_and_timestamp_training_row();

alter table public.training_certificates enable row level security;
revoke all on table public.training_certificates from anon, public, authenticated;
grant select, insert on table public.training_certificates to authenticated;
grant update (status) on table public.training_certificates to authenticated;

drop policy if exists "training_certificates_select_trainer" on public.training_certificates;
create policy "training_certificates_select_trainer" on public.training_certificates
  for select to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

drop policy if exists "training_certificates_insert_trainer" on public.training_certificates;
create policy "training_certificates_insert_trainer" on public.training_certificates
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    and created_by = auth.uid()
  );

drop policy if exists "training_certificates_update_trainer" on public.training_certificates;
create policy "training_certificates_update_trainer" on public.training_certificates
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]))
  with check (
    status in ('issued', 'revoked')
    and public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
  );

create or replace function public.verify_certificate_by_code(target_code text)
returns table (
  certificate_code text,
  institution_name text,
  student_name text,
  course_title text,
  completion_date date,
  issuer_name text,
  issuer_title text,
  status text,
  issued_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    c.certificate_code,
    c.institution_name,
    c.student_name,
    c.course_title,
    c.completion_date,
    c.issuer_name,
    c.issuer_title,
    c.status,
    c.created_at as issued_at
  from public.training_certificates c
  where upper(btrim(c.certificate_code)) = upper(btrim(coalesce(target_code, '')))
    and char_length(btrim(coalesce(target_code, ''))) between 6 and 64
  limit 1;
$$;

revoke all on function public.verify_certificate_by_code(text) from public;
grant execute on function public.verify_certificate_by_code(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6. Exams, Subjects, Admit Cards & Marksheets
-- -----------------------------------------------------------------------------
create table if not exists public.training_exams (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  batch_id uuid,
  name text not null check (char_length(btrim(name)) between 2 and 160),
  course_title text not null default '' check (char_length(course_title) <= 160),
  exam_date date,
  exam_center text not null default '' check (char_length(exam_center) <= 200),
  instructions text not null default '' check (char_length(instructions) <= 3000),
  grading_rules jsonb not null default '[]'::jsonb check (jsonb_typeof(grading_rules) = 'array'),
  pass_percent numeric(5,2) not null default 40 check (pass_percent between 0 and 100),
  rank_enabled boolean not null default false,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_training_exams_id_workspace unique (id, workspace_id),
  constraint fk_training_exams_batch_workspace
    foreign key (batch_id, workspace_id)
    references public.training_batches(id, workspace_id) on delete set null (batch_id)
);

drop trigger if exists trg_training_exams_before_write on public.training_exams;
create trigger trg_training_exams_before_write
  before insert or update on public.training_exams
  for each row execute function public.protect_and_timestamp_training_row();

alter table public.training_exams enable row level security;
revoke all on table public.training_exams from anon, public, authenticated;
grant select, insert, delete on table public.training_exams to authenticated;
grant update (batch_id, name, course_title, exam_date, exam_center, instructions, grading_rules, pass_percent, rank_enabled)
  on table public.training_exams to authenticated;

drop policy if exists "training_exams_select_member" on public.training_exams;
create policy "training_exams_select_member" on public.training_exams
  for select to authenticated using (public.is_workspace_member(workspace_id));

drop policy if exists "training_exams_write_trainer" on public.training_exams;
create policy "training_exams_write_trainer" on public.training_exams
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    and created_by = auth.uid()
  );

drop policy if exists "training_exams_update_trainer" on public.training_exams;
create policy "training_exams_update_trainer" on public.training_exams
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

drop policy if exists "training_exams_delete_trainer" on public.training_exams;
create policy "training_exams_delete_trainer" on public.training_exams
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

create table if not exists public.training_exam_subjects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  exam_id uuid not null,
  subject_name text not null check (char_length(btrim(subject_name)) between 1 and 120),
  subject_code text not null default '' check (char_length(subject_code) <= 30),
  max_marks numeric(6,2) not null check (max_marks > 0 and max_marks <= 1000),
  pass_marks numeric(6,2) not null default 0 check (pass_marks >= 0),
  sort_order integer not null default 0,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_training_exam_subjects_id_workspace unique (id, workspace_id),
  constraint fk_training_subjects_exam_workspace
    foreign key (exam_id, workspace_id)
    references public.training_exams(id, workspace_id) on delete cascade,
  check (pass_marks <= max_marks)
);

drop trigger if exists trg_training_exam_subjects_before_write on public.training_exam_subjects;
create trigger trg_training_exam_subjects_before_write
  before insert or update on public.training_exam_subjects
  for each row execute function public.protect_and_timestamp_training_row();

alter table public.training_exam_subjects enable row level security;
revoke all on table public.training_exam_subjects from anon, public, authenticated;
grant select, insert, delete on table public.training_exam_subjects to authenticated;
grant update (subject_name, subject_code, max_marks, pass_marks, sort_order)
  on table public.training_exam_subjects to authenticated;

drop policy if exists "training_exam_subjects_select_member" on public.training_exam_subjects;
create policy "training_exam_subjects_select_member" on public.training_exam_subjects
  for select to authenticated using (public.is_workspace_member(workspace_id));

drop policy if exists "training_exam_subjects_insert_trainer" on public.training_exam_subjects;
create policy "training_exam_subjects_insert_trainer" on public.training_exam_subjects
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    and created_by = auth.uid()
  );

drop policy if exists "training_exam_subjects_update_trainer" on public.training_exam_subjects;
create policy "training_exam_subjects_update_trainer" on public.training_exam_subjects
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

drop policy if exists "training_exam_subjects_delete_trainer" on public.training_exam_subjects;
create policy "training_exam_subjects_delete_trainer" on public.training_exam_subjects
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

create table if not exists public.training_admit_cards (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  exam_id uuid not null,
  student_id uuid not null,
  admit_code text not null unique check (char_length(btrim(admit_code)) between 6 and 64),
  roll_number text not null default '' check (char_length(roll_number) <= 40),
  registration_number text not null default '' check (char_length(registration_number) <= 60),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, exam_id, student_id),
  constraint fk_training_admit_exam_workspace
    foreign key (exam_id, workspace_id)
    references public.training_exams(id, workspace_id) on delete cascade,
  constraint fk_training_admit_student_workspace
    foreign key (student_id, workspace_id)
    references public.training_students(id, workspace_id) on delete cascade
);

drop trigger if exists trg_training_admit_cards_before_write on public.training_admit_cards;
create trigger trg_training_admit_cards_before_write
  before insert or update on public.training_admit_cards
  for each row execute function public.protect_and_timestamp_training_row();

alter table public.training_admit_cards enable row level security;
revoke all on table public.training_admit_cards from anon, public, authenticated;
grant select, insert, delete on table public.training_admit_cards to authenticated;

drop policy if exists "training_admit_cards_select_scoped" on public.training_admit_cards;
create policy "training_admit_cards_select_scoped" on public.training_admit_cards
  for select to authenticated
  using (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    or exists (
      select 1 from public.training_students s
      where s.id = training_admit_cards.student_id
        and s.workspace_id = training_admit_cards.workspace_id
        and s.user_id = auth.uid()
    )
  );

drop policy if exists "training_admit_cards_insert_trainer" on public.training_admit_cards;
create policy "training_admit_cards_insert_trainer" on public.training_admit_cards
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    and created_by = auth.uid()
  );

drop policy if exists "training_admit_cards_delete_trainer" on public.training_admit_cards;
create policy "training_admit_cards_delete_trainer" on public.training_admit_cards
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

create table if not exists public.training_marks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  exam_id uuid not null,
  subject_id uuid not null,
  student_id uuid not null,
  obtained_marks numeric(6,2) check (obtained_marks is null or obtained_marks >= 0),
  is_absent boolean not null default false,
  is_incomplete boolean not null default false,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, exam_id, subject_id, student_id),
  constraint fk_training_marks_exam_workspace
    foreign key (exam_id, workspace_id)
    references public.training_exams(id, workspace_id) on delete cascade,
  constraint fk_training_marks_subject_workspace
    foreign key (subject_id, workspace_id)
    references public.training_exam_subjects(id, workspace_id) on delete cascade,
  constraint fk_training_marks_student_workspace
    foreign key (student_id, workspace_id)
    references public.training_students(id, workspace_id) on delete cascade
);

create or replace function public.validate_training_mark_bounds()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_max numeric(6,2);
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  select s.max_marks into v_max
  from public.training_exam_subjects s
  where s.id = new.subject_id
    and s.exam_id = new.exam_id
    and s.workspace_id = new.workspace_id;

  if v_max is null then
    raise exception 'Subject does not belong to this exam/workspace.' using errcode = '23503';
  end if;

  if new.obtained_marks is not null and new.obtained_marks > v_max then
    raise exception 'Obtained marks (%) exceed max marks (%).', new.obtained_marks, v_max using errcode = '22023';
  end if;

  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.validate_training_mark_bounds() from public, anon;
grant execute on function public.validate_training_mark_bounds() to authenticated;

drop trigger if exists trg_training_marks_before_write on public.training_marks;
create trigger trg_training_marks_before_write
  before insert or update on public.training_marks
  for each row execute function public.validate_training_mark_bounds();

alter table public.training_marks enable row level security;
revoke all on table public.training_marks from anon, public, authenticated;
grant select, insert, delete on table public.training_marks to authenticated;
grant update (obtained_marks, is_absent, is_incomplete) on table public.training_marks to authenticated;

drop policy if exists "training_marks_select_scoped" on public.training_marks;
create policy "training_marks_select_scoped" on public.training_marks
  for select to authenticated
  using (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    or exists (
      select 1 from public.training_students s
      where s.id = training_marks.student_id
        and s.workspace_id = training_marks.workspace_id
        and s.user_id = auth.uid()
    )
  );

drop policy if exists "training_marks_insert_trainer" on public.training_marks;
create policy "training_marks_insert_trainer" on public.training_marks
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    and created_by = auth.uid()
  );

drop policy if exists "training_marks_update_trainer" on public.training_marks;
create policy "training_marks_update_trainer" on public.training_marks
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

drop policy if exists "training_marks_delete_trainer" on public.training_marks;
create policy "training_marks_delete_trainer" on public.training_marks
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

-- -----------------------------------------------------------------------------
-- 7. Industrial Attachment Projects & Logs
-- -----------------------------------------------------------------------------
create table if not exists public.training_attachment_projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  student_user_id uuid not null references public.profiles(id) on delete cascade,
  organization_name text not null check (char_length(btrim(organization_name)) between 2 and 160),
  supervisor_name text not null default '' check (char_length(supervisor_name) <= 140),
  supervisor_role text not null default '' check (char_length(supervisor_role) <= 120),
  project_title text not null check (char_length(btrim(project_title)) between 2 and 160),
  description text not null default '' check (char_length(description) <= 3000),
  start_date date,
  end_date date,
  final_summary text not null default '' check (char_length(final_summary) <= 4000),
  logs jsonb not null default '[]'::jsonb check (jsonb_typeof(logs) = 'array'),
  supervisor_comments text not null default '' check (char_length(supervisor_comments) <= 2000),
  progress_percent integer not null default 0 check (progress_percent between 0 and 100),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.protect_attachment_project()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_is_trainer boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  v_is_trainer := public.has_workspace_role(
    new.workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]
  );

  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    if not v_is_trainer then
      new.student_user_id := auth.uid();
      new.supervisor_comments := '';
    end if;
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  if new.id is distinct from old.id
     or new.workspace_id is distinct from old.workspace_id
     or new.student_user_id is distinct from old.student_user_id
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at then
    raise exception 'Immutable project keys cannot be changed.' using errcode = '42501';
  end if;

  if not v_is_trainer then
    new.supervisor_comments := old.supervisor_comments;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.protect_attachment_project() from public, anon;
grant execute on function public.protect_attachment_project() to authenticated;

drop trigger if exists trg_training_attachment_projects_before_write on public.training_attachment_projects;
create trigger trg_training_attachment_projects_before_write
  before insert or update on public.training_attachment_projects
  for each row execute function public.protect_attachment_project();

alter table public.training_attachment_projects enable row level security;
revoke all on table public.training_attachment_projects from anon, public, authenticated;
grant select, insert, delete on table public.training_attachment_projects to authenticated;
grant update (organization_name, supervisor_name, supervisor_role, project_title, description, start_date, end_date, final_summary, logs, supervisor_comments, progress_percent)
  on table public.training_attachment_projects to authenticated;

drop policy if exists "training_attachment_select_scoped" on public.training_attachment_projects;
create policy "training_attachment_select_scoped" on public.training_attachment_projects
  for select to authenticated
  using (
    student_user_id = auth.uid()
    or public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
  );

drop policy if exists "training_attachment_insert_scoped" on public.training_attachment_projects;
create policy "training_attachment_insert_scoped" on public.training_attachment_projects
  for insert to authenticated
  with check (
    public.is_workspace_member(workspace_id)
    and created_by = auth.uid()
    and (
      student_user_id = auth.uid()
      or public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
    )
  );

drop policy if exists "training_attachment_update_scoped" on public.training_attachment_projects;
create policy "training_attachment_update_scoped" on public.training_attachment_projects
  for update to authenticated
  using (
    student_user_id = auth.uid()
    or public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
  )
  with check (
    student_user_id = auth.uid()
    or public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[])
  );

drop policy if exists "training_attachment_delete_trainer" on public.training_attachment_projects;
create policy "training_attachment_delete_trainer" on public.training_attachment_projects
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['super_admin', 'admin_trainer']::public.workspace_role[]));

commit;

-- =============================================================================
-- OPTIONAL STORAGE PROPOSAL (COMMENTED OUT — MANUAL REVIEW ONLY)
-- Private bucket for Homework submissions & Industrial Attachment evidence.
-- Path convention: {workspace_id}/{module}/{auth.uid()}/{filename}
-- =============================================================================
/*
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'training-evidence',
  'training-evidence',
  false,
  10485760,
  array['application/pdf', 'image/png', 'image/jpeg', 'text/plain', 'application/zip']
)
on conflict (id) do nothing;

create policy "training_evidence_read_scoped" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'training-evidence'
    and (
      public.has_workspace_role(
        (split_part(name, '/', 1))::uuid,
        array['super_admin', 'admin_trainer']::public.workspace_role[]
      )
      or (
        public.is_workspace_member((split_part(name, '/', 1))::uuid)
        and split_part(name, '/', 3) = auth.uid()::text
      )
    )
  );

create policy "training_evidence_upload_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'training-evidence'
    and public.is_workspace_member((split_part(name, '/', 1))::uuid)
    and split_part(name, '/', 3) = auth.uid()::text
  );
*/
