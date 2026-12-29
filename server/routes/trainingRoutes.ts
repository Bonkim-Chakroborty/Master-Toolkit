import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { createClient } from '@supabase/supabase-js';
import { requireWorkspaceRole } from '../lib/supabaseAuth.ts';
import type { UserRole } from '../../src/types/auth.ts';

const ALL_ROLES: readonly UserRole[] = [
  'super_admin',
  'admin_trainer',
  'team_member',
  'student_viewer',
];
const TRAINER_ROLES: readonly UserRole[] = ['super_admin', 'admin_trainer'];
const PROPOSAL_007 = 'supabase/proposals/007_training_operations_proposal.sql';

const uuidSchema = z.string().uuid();
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable();

function isMigrationMissing(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === '42883' ||
    err.code === 'PGRST205' ||
    err.code === 'PGRST202' ||
    /does not exist|could not find the table|could not find the function/i.test(err.message ?? '')
  );
}

function sendMigrationMissing(res: Response): void {
  res.status(503).json({
    error: 'Training operations tables are not provisioned yet. Review SQL Proposal 007 before applying.',
    code: 'MIGRATION_REQUIRED',
    proposalFile: PROPOSAL_007,
  });
}

function handleDbError(res: Response, err: { code?: string; message?: string }, fallback: string): void {
  if (isMigrationMissing(err)) {
    sendMigrationMissing(res);
    return;
  }
  const status =
    err.code === '42501' ? 403 : err.code === '23505' ? 409 : err.code === '22023' || err.code === '23503' ? 400 : 502;
  res.status(status).json({
    error: err.message || fallback,
    code:
      err.code === '42501'
        ? 'FORBIDDEN'
        : err.code === '23505'
          ? 'DUPLICATE_RECORD'
          : err.code === '22023' || err.code === '23503'
            ? 'VALIDATION_ERROR'
            : 'DATABASE_ERROR',
  });
}

const batchSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(140),
  courseTitle: z.string().trim().min(2).max(160),
  status: z.enum(['upcoming', 'active', 'completed', 'archived']).optional().default('upcoming'),
  capacity: z.number().int().min(1).max(500).optional().default(30),
  startDate: dateSchema,
  endDate: dateSchema,
  notes: z.string().max(2000).optional().default(''),
});

const studentSchema = z.object({
  batchId: z.string().uuid().optional().nullable(),
  userId: z.string().uuid().optional().nullable(),
  fullName: z.string().trim().min(2).max(140),
  rollNumber: z.string().trim().max(40).optional().default(''),
  registrationNumber: z.string().trim().max(60).optional().default(''),
  phone: z.string().trim().max(40).optional().default(''),
  status: z.enum(['active', 'completed', 'dropped']).optional().default('active'),
});

const attendanceBulkSchema = z.object({
  batchId: z.string().uuid(),
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sessionLabel: z.string().trim().min(1).max(40).optional().default('default'),
  allowOverwrite: z.boolean().optional().default(false),
  entries: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        status: z.enum(['present', 'absent', 'late', 'excused']),
        note: z.string().max(400).optional().default(''),
      })
    )
    .min(1)
    .max(200),
});

const homeworkSchema = z.object({
  batchId: z.string().uuid().optional().nullable(),
  assignedStudentIds: z.array(z.string().uuid()).max(200).optional().default([]),
  title: z.string().trim().min(2).max(160),
  description: z.string().max(3000).optional().default(''),
  instructions: z.string().max(4000).optional().default(''),
  maxMarks: z.number().positive().max(1000).optional().default(10),
  dueAt: z.string().optional().nullable(),
  status: z.enum(['draft', 'open', 'closed']).optional().default('open'),
});

const hwSubmitSchema = z.object({
  content: z.string().max(8000).optional().default(''),
  attachmentUrl: z.string().max(1000).optional().default(''),
});

const hwGradeSchema = z.object({
  status: z.enum(['reviewed', 'needs_revision']),
  marks: z.number().min(0).max(1000).nullable(),
  feedback: z.string().max(2000).optional().default(''),
});

const certificateSchema = z.object({
  batchId: z.string().uuid().optional().nullable(),
  studentId: z.string().uuid().optional().nullable(),
  certificateCode: z.string().trim().min(6).max(64),
  institutionName: z.string().trim().min(2).max(160),
  studentName: z.string().trim().min(2).max(140),
  courseTitle: z.string().trim().min(2).max(160),
  completionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  issuerName: z.string().trim().min(2).max(140),
  issuerTitle: z.string().max(120).optional().default(''),
  templateKey: z.enum(['classic', 'modern', 'minimal']).optional().default('classic'),
});

const examSchema = z.object({
  batchId: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(2).max(160),
  courseTitle: z.string().max(160).optional().default(''),
  examDate: dateSchema,
  examCenter: z.string().max(200).optional().default(''),
  instructions: z.string().max(3000).optional().default(''),
  passPercent: z.number().min(0).max(100).optional().default(40),
  rankEnabled: z.boolean().optional().default(false),
  subjects: z
    .array(
      z.object({
        subjectName: z.string().trim().min(1).max(120),
        subjectCode: z.string().max(30).optional().default(''),
        maxMarks: z.number().positive().max(1000),
        passMarks: z.number().min(0).max(1000).optional().default(0),
      })
    )
    .max(30)
    .optional()
    .default([]),
});

const admitCardSchema = z.object({
  examId: z.string().uuid(),
  studentId: z.string().uuid(),
  admitCode: z.string().trim().min(6).max(64),
  rollNumber: z.string().max(40).optional().default(''),
  registrationNumber: z.string().max(60).optional().default(''),
});

const marksBulkSchema = z.object({
  examId: z.string().uuid(),
  entries: z
    .array(
      z.object({
        subjectId: z.string().uuid(),
        studentId: z.string().uuid(),
        obtainedMarks: z.number().min(0).max(1000).nullable(),
        isAbsent: z.boolean().optional().default(false),
        isIncomplete: z.boolean().optional().default(false),
      })
    )
    .min(1)
    .max(500),
});

const attachmentSchema = z.object({
  organizationName: z.string().trim().min(2).max(160),
  supervisorName: z.string().max(140).optional().default(''),
  supervisorRole: z.string().max(120).optional().default(''),
  projectTitle: z.string().trim().min(2).max(160),
  description: z.string().max(3000).optional().default(''),
  startDate: dateSchema,
  endDate: dateSchema,
  finalSummary: z.string().max(4000).optional().default(''),
  logs: z.array(z.record(z.string(), z.unknown())).max(150).optional().default([]),
  supervisorComments: z.string().max(2000).optional().default(''),
  progressPercent: z.number().int().min(0).max(100).optional().default(0),
});

export function createTrainingRouter(): Router {
  const router = Router();

  // Public-safe certificate verification endpoint (non-sensitive fields only)
  router.get('/certificates/verify/:code', async (req: Request, res: Response) => {
    const code = (req.params.code ?? '').trim();
    if (code.length < 6 || code.length > 64) {
      res.status(400).json({ error: 'Invalid certificate code format.', code: 'VALIDATION_ERROR' });
      return;
    }
    const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
    const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
    if (!url || anonKey.length <= 10) {
      res.status(503).json({
        error: 'Certificate verification requires Supabase configuration and Proposal 007.',
        code: 'MIGRATION_REQUIRED',
        proposalFile: PROPOSAL_007,
      });
      return;
    }
    const publicClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await publicClient.rpc('verify_certificate_by_code', {
      target_code: code,
    });
    if (error) {
      handleDbError(res, error, 'Unable to verify certificate.');
      return;
    }
    const record = Array.isArray(data) ? data[0] ?? null : null;
    if (!record) {
      res.status(404).json({ verified: false, error: 'Certificate not found.', code: 'NOT_FOUND' });
      return;
    }
    res.json({ verified: record.status === 'issued', certificate: record });
  });

  // Batches
  router.get('/batches', requireWorkspaceRole(ALL_ROLES), async (req: Request, res: Response) => {
    const { data, error } = await req.supabaseUserClient!
      .from('training_batches')
      .select('*')
      .eq('workspace_id', req.workspaceUser!.workspaceId)
      .order('created_at', { ascending: false });
    if (error) return handleDbError(res, error, 'Unable to load batches.');
    res.json({ batches: data ?? [] });
  });

  router.post('/batches', requireWorkspaceRole(TRAINER_ROLES), async (req: Request, res: Response) => {
    const parsed = batchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid batch payload.', code: 'VALIDATION_ERROR' });
      return;
    }
    const d = parsed.data;
    const { data, error } = await req.supabaseUserClient!
      .from('training_batches')
      .insert({
        workspace_id: req.workspaceUser!.workspaceId,
        code: d.code,
        name: d.name,
        course_title: d.courseTitle,
        status: d.status,
        capacity: d.capacity,
        start_date: d.startDate ?? null,
        end_date: d.endDate ?? null,
        notes: d.notes,
        created_by: req.workspaceUser!.userId,
      })
      .select('*')
      .single();
    if (error) return handleDbError(res, error, 'Unable to create batch.');
    res.status(201).json({ batch: data });
  });

  router.patch('/batches/:id', requireWorkspaceRole(TRAINER_ROLES), async (req: Request, res: Response) => {
    const id = uuidSchema.safeParse(req.params.id);
    const parsed = batchSchema.partial().safeParse(req.body);
    if (!id.success || !parsed.success) {
      res.status(400).json({ error: 'Invalid batch update payload.', code: 'VALIDATION_ERROR' });
      return;
    }
    const d = parsed.data;
    const patch: Record<string, unknown> = {};
    if (d.code !== undefined) patch.code = d.code;
    if (d.name !== undefined) patch.name = d.name;
    if (d.courseTitle !== undefined) patch.course_title = d.courseTitle;
    if (d.status !== undefined) patch.status = d.status;
    if (d.capacity !== undefined) patch.capacity = d.capacity;
    if (d.startDate !== undefined) patch.start_date = d.startDate;
    if (d.endDate !== undefined) patch.end_date = d.endDate;
    if (d.notes !== undefined) patch.notes = d.notes;

    const { data, error } = await req.supabaseUserClient!
      .from('training_batches')
      .update(patch)
      .eq('id', id.data)
      .eq('workspace_id', req.workspaceUser!.workspaceId)
      .select('*')
      .maybeSingle();
    if (error) return handleDbError(res, error, 'Unable to update batch.');
    if (!data) {
      res.status(404).json({ error: 'Batch not found.', code: 'NOT_FOUND' });
      return;
    }
    res.json({ batch: data });
  });

  router.delete('/batches/:id', requireWorkspaceRole(TRAINER_ROLES), async (req: Request, res: Response) => {
    const id = uuidSchema.safeParse(req.params.id);
    if (!id.success) {
      res.status(400).json({ error: 'Invalid batch ID.', code: 'VALIDATION_ERROR' });
      return;
    }
    const { error } = await req.supabaseUserClient!
      .from('training_batches')
      .delete()
      .eq('id', id.data)
      .eq('workspace_id', req.workspaceUser!.workspaceId);
    if (error) return handleDbError(res, error, 'Unable to delete batch.');
    res.json({ deleted: true });
  });

  // Students
  router.get('/students', requireWorkspaceRole(ALL_ROLES), async (req: Request, res: Response) => {
    let query = req.supabaseUserClient!
      .from('training_students')
      .select('*')
      .eq('workspace_id', req.workspaceUser!.workspaceId)
      .order('full_name', { ascending: true });
    if (typeof req.query.batchId === 'string' && uuidSchema.safeParse(req.query.batchId).success) {
      query = query.eq('batch_id', req.query.batchId);
    }
    const { data, error } = await query;
    if (error) return handleDbError(res, error, 'Unable to load students.');
    res.json({ students: data ?? [] });
  });

  router.post('/students', requireWorkspaceRole(TRAINER_ROLES), async (req: Request, res: Response) => {
    const parsed = studentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid student payload.', code: 'VALIDATION_ERROR' });
      return;
    }
    const d = parsed.data;
    const { data, error } = await req.supabaseUserClient!
      .from('training_students')
      .insert({
        workspace_id: req.workspaceUser!.workspaceId,
        batch_id: d.batchId ?? null,
        user_id: d.userId ?? null,
        full_name: d.fullName,
        roll_number: d.rollNumber,
        registration_number: d.registrationNumber,
        phone: d.phone,
        status: d.status,
        created_by: req.workspaceUser!.userId,
      })
      .select('*')
      .single();
    if (error) return handleDbError(res, error, 'Unable to create student.');
    res.status(201).json({ student: data });
  });

  // Attendance
  router.get('/attendance', requireWorkspaceRole(ALL_ROLES), async (req: Request, res: Response) => {
    let query = req.supabaseUserClient!
      .from('training_attendance')
      .select('*')
      .eq('workspace_id', req.workspaceUser!.workspaceId)
      .order('attendance_date', { ascending: false })
      .limit(1000);
    if (typeof req.query.batchId === 'string' && uuidSchema.safeParse(req.query.batchId).success) {
      query = query.eq('batch_id', req.query.batchId);
    }
    const { data, error } = await query;
    if (error) return handleDbError(res, error, 'Unable to load attendance.');
    res.json({ attendance: data ?? [] });
  });

  router.post('/attendance/bulk', requireWorkspaceRole(TRAINER_ROLES), async (req: Request, res: Response) => {
    const parsed = attendanceBulkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid attendance payload.', code: 'VALIDATION_ERROR' });
      return;
    }
    const d = parsed.data;
    const rows = d.entries.map((entry) => ({
      workspace_id: req.workspaceUser!.workspaceId,
      batch_id: d.batchId,
      student_id: entry.studentId,
      attendance_date: d.attendanceDate,
      session_label: d.sessionLabel,
      status: entry.status,
      note: entry.note,
      created_by: req.workspaceUser!.userId,
    }));
    const client = req.supabaseUserClient!;
    const result = d.allowOverwrite
      ? await client
          .from('training_attendance')
          .upsert(rows, { onConflict: 'workspace_id,batch_id,student_id,attendance_date,session_label' })
          .select('*')
      : await client.from('training_attendance').insert(rows).select('*');
    if (result.error) return handleDbError(res, result.error, 'Unable to save attendance.');
    res.status(201).json({ attendance: result.data ?? [] });
  });

  // Homework
  router.get('/homework', requireWorkspaceRole(ALL_ROLES), async (req: Request, res: Response) => {
    const client = req.supabaseUserClient!;
    const wsId = req.workspaceUser!.workspaceId;
    const [hwRes, subRes] = await Promise.all([
      client.from('training_homework').select('*').eq('workspace_id', wsId).order('created_at', { ascending: false }),
      client.from('training_homework_submissions').select('*').eq('workspace_id', wsId).order('submitted_at', { ascending: false }),
    ]);
    if (hwRes.error) return handleDbError(res, hwRes.error, 'Unable to load homework.');
    if (subRes.error) return handleDbError(res, subRes.error, 'Unable to load submissions.');
    res.json({ homework: hwRes.data ?? [], submissions: subRes.data ?? [] });
  });

  router.post('/homework', requireWorkspaceRole(TRAINER_ROLES), async (req: Request, res: Response) => {
    const parsed = homeworkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid homework payload.', code: 'VALIDATION_ERROR' });
      return;
    }
    const d = parsed.data;
    const { data, error } = await req.supabaseUserClient!
      .from('training_homework')
      .insert({
        workspace_id: req.workspaceUser!.workspaceId,
        batch_id: d.batchId ?? null,
        assigned_student_ids: d.assignedStudentIds,
        title: d.title,
        description: d.description,
        instructions: d.instructions,
        max_marks: d.maxMarks,
        due_at: d.dueAt ?? null,
        status: d.status,
        created_by: req.workspaceUser!.userId,
      })
      .select('*')
      .single();
    if (error) return handleDbError(res, error, 'Unable to create homework.');
    res.status(201).json({ homework: data });
  });

  router.post('/homework/:id/submit', requireWorkspaceRole(ALL_ROLES), async (req: Request, res: Response) => {
    const id = uuidSchema.safeParse(req.params.id);
    const parsed = hwSubmitSchema.safeParse(req.body);
    if (!id.success || !parsed.success) {
      res.status(400).json({ error: 'Invalid submission payload.', code: 'VALIDATION_ERROR' });
      return;
    }
    const { data, error } = await req.supabaseUserClient!
      .from('training_homework_submissions')
      .insert({
        workspace_id: req.workspaceUser!.workspaceId,
        homework_id: id.data,
        student_user_id: req.workspaceUser!.userId,
        content: parsed.data.content,
        attachment_url: parsed.data.attachmentUrl,
      })
      .select('*')
      .single();
    if (error) return handleDbError(res, error, 'Unable to submit homework.');
    res.status(201).json({ submission: data });
  });

  router.patch('/homework/submissions/:id/grade', requireWorkspaceRole(TRAINER_ROLES), async (req: Request, res: Response) => {
    const id = uuidSchema.safeParse(req.params.id);
    const parsed = hwGradeSchema.safeParse(req.body);
    if (!id.success || !parsed.success) {
      res.status(400).json({ error: 'Invalid grading payload.', code: 'VALIDATION_ERROR' });
      return;
    }
    const { data, error } = await req.supabaseUserClient!
      .from('training_homework_submissions')
      .update({
        status: parsed.data.status,
        marks: parsed.data.marks,
        feedback: parsed.data.feedback,
      })
      .eq('id', id.data)
      .eq('workspace_id', req.workspaceUser!.workspaceId)
      .select('*')
      .maybeSingle();
    if (error) return handleDbError(res, error, 'Unable to grade submission.');
    if (!data) {
      res.status(404).json({ error: 'Submission not found.', code: 'NOT_FOUND' });
      return;
    }
    res.json({ submission: data });
  });

  // Certificates
  router.get('/certificates', requireWorkspaceRole(TRAINER_ROLES), async (req: Request, res: Response) => {
    const { data, error } = await req.supabaseUserClient!
      .from('training_certificates')
      .select('*')
      .eq('workspace_id', req.workspaceUser!.workspaceId)
      .order('created_at', { ascending: false });
    if (error) return handleDbError(res, error, 'Unable to load certificates.');
    res.json({ certificates: data ?? [] });
  });

  router.post('/certificates', requireWorkspaceRole(TRAINER_ROLES), async (req: Request, res: Response) => {
    const parsed = certificateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid certificate payload.', code: 'VALIDATION_ERROR' });
      return;
    }
    const d = parsed.data;
    const { data, error } = await req.supabaseUserClient!
      .from('training_certificates')
      .insert({
        workspace_id: req.workspaceUser!.workspaceId,
        batch_id: d.batchId ?? null,
        student_id: d.studentId ?? null,
        certificate_code: d.certificateCode.toUpperCase(),
        institution_name: d.institutionName,
        student_name: d.studentName,
        course_title: d.courseTitle,
        completion_date: d.completionDate,
        issuer_name: d.issuerName,
        issuer_title: d.issuerTitle,
        template_key: d.templateKey,
        created_by: req.workspaceUser!.userId,
      })
      .select('*')
      .single();
    if (error) return handleDbError(res, error, 'Unable to issue certificate.');
    res.status(201).json({ certificate: data });
  });

  // Exams, Admit Cards & Marks
  router.get('/exams', requireWorkspaceRole(ALL_ROLES), async (req: Request, res: Response) => {
    const client = req.supabaseUserClient!;
    const wsId = req.workspaceUser!.workspaceId;
    const [examRes, subjRes] = await Promise.all([
      client.from('training_exams').select('*').eq('workspace_id', wsId).order('created_at', { ascending: false }),
      client.from('training_exam_subjects').select('*').eq('workspace_id', wsId).order('sort_order', { ascending: true }),
    ]);
    if (examRes.error) return handleDbError(res, examRes.error, 'Unable to load exams.');
    if (subjRes.error) return handleDbError(res, subjRes.error, 'Unable to load exam subjects.');
    res.json({ exams: examRes.data ?? [], subjects: subjRes.data ?? [] });
  });

  router.post('/exams', requireWorkspaceRole(TRAINER_ROLES), async (req: Request, res: Response) => {
    const parsed = examSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid exam payload.', code: 'VALIDATION_ERROR' });
      return;
    }
    const d = parsed.data;
    const client = req.supabaseUserClient!;
    const { data: exam, error: examErr } = await client
      .from('training_exams')
      .insert({
        workspace_id: req.workspaceUser!.workspaceId,
        batch_id: d.batchId ?? null,
        name: d.name,
        course_title: d.courseTitle,
        exam_date: d.examDate ?? null,
        exam_center: d.examCenter,
        instructions: d.instructions,
        pass_percent: d.passPercent,
        rank_enabled: d.rankEnabled,
        created_by: req.workspaceUser!.userId,
      })
      .select('*')
      .single();
    if (examErr) return handleDbError(res, examErr, 'Unable to create exam.');

    let subjects: unknown[] = [];
    if (d.subjects.length > 0 && exam?.id) {
      const { data: subjRows, error: subjErr } = await client
        .from('training_exam_subjects')
        .insert(
          d.subjects.map((s, idx) => ({
            workspace_id: req.workspaceUser!.workspaceId,
            exam_id: exam.id,
            subject_name: s.subjectName,
            subject_code: s.subjectCode,
            max_marks: s.maxMarks,
            pass_marks: s.passMarks,
            sort_order: idx,
            created_by: req.workspaceUser!.userId,
          }))
        )
        .select('*');
      if (subjErr) return handleDbError(res, subjErr, 'Unable to save exam subjects.');
      subjects = subjRows ?? [];
    }
    res.status(201).json({ exam, subjects });
  });

  router.get('/admit-cards', requireWorkspaceRole(ALL_ROLES), async (req: Request, res: Response) => {
    const { data, error } = await req.supabaseUserClient!
      .from('training_admit_cards')
      .select('*')
      .eq('workspace_id', req.workspaceUser!.workspaceId)
      .order('created_at', { ascending: false });
    if (error) return handleDbError(res, error, 'Unable to load admit cards.');
    res.json({ admitCards: data ?? [] });
  });

  router.post('/admit-cards', requireWorkspaceRole(TRAINER_ROLES), async (req: Request, res: Response) => {
    const parsed = admitCardSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid admit card payload.', code: 'VALIDATION_ERROR' });
      return;
    }
    const d = parsed.data;
    const { data, error } = await req.supabaseUserClient!
      .from('training_admit_cards')
      .insert({
        workspace_id: req.workspaceUser!.workspaceId,
        exam_id: d.examId,
        student_id: d.studentId,
        admit_code: d.admitCode.toUpperCase(),
        roll_number: d.rollNumber,
        registration_number: d.registrationNumber,
        created_by: req.workspaceUser!.userId,
      })
      .select('*')
      .single();
    if (error) return handleDbError(res, error, 'Unable to create admit card.');
    res.status(201).json({ admitCard: data });
  });

  router.get('/marks', requireWorkspaceRole(ALL_ROLES), async (req: Request, res: Response) => {
    let query = req.supabaseUserClient!
      .from('training_marks')
      .select('*')
      .eq('workspace_id', req.workspaceUser!.workspaceId);
    if (typeof req.query.examId === 'string' && uuidSchema.safeParse(req.query.examId).success) {
      query = query.eq('exam_id', req.query.examId);
    }
    const { data, error } = await query;
    if (error) return handleDbError(res, error, 'Unable to load marks.');
    res.json({ marks: data ?? [] });
  });

  router.post('/marks/bulk', requireWorkspaceRole(TRAINER_ROLES), async (req: Request, res: Response) => {
    const parsed = marksBulkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid marks payload.', code: 'VALIDATION_ERROR' });
      return;
    }
    const d = parsed.data;
    const rows = d.entries.map((entry) => ({
      workspace_id: req.workspaceUser!.workspaceId,
      exam_id: d.examId,
      subject_id: entry.subjectId,
      student_id: entry.studentId,
      obtained_marks: entry.isAbsent || entry.isIncomplete ? null : entry.obtainedMarks,
      is_absent: entry.isAbsent,
      is_incomplete: entry.isIncomplete,
      created_by: req.workspaceUser!.userId,
    }));
    const { data, error } = await req.supabaseUserClient!
      .from('training_marks')
      .upsert(rows, { onConflict: 'workspace_id,exam_id,subject_id,student_id' })
      .select('*');
    if (error) return handleDbError(res, error, 'Unable to save marks.');
    res.status(201).json({ marks: data ?? [] });
  });

  // Industrial Attachment Projects
  router.get('/attachments', requireWorkspaceRole(ALL_ROLES), async (req: Request, res: Response) => {
    const { data, error } = await req.supabaseUserClient!
      .from('training_attachment_projects')
      .select('*')
      .eq('workspace_id', req.workspaceUser!.workspaceId)
      .order('updated_at', { ascending: false });
    if (error) return handleDbError(res, error, 'Unable to load attachment projects.');
    res.json({ projects: data ?? [] });
  });

  router.post('/attachments', requireWorkspaceRole(ALL_ROLES), async (req: Request, res: Response) => {
    const parsed = attachmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid industrial attachment payload.', code: 'VALIDATION_ERROR' });
      return;
    }
    const d = parsed.data;
    const isTrainer = TRAINER_ROLES.includes(req.workspaceUser!.role);
    const { data, error } = await req.supabaseUserClient!
      .from('training_attachment_projects')
      .insert({
        workspace_id: req.workspaceUser!.workspaceId,
        student_user_id: req.workspaceUser!.userId,
        organization_name: d.organizationName,
        supervisor_name: d.supervisorName,
        supervisor_role: d.supervisorRole,
        project_title: d.projectTitle,
        description: d.description,
        start_date: d.startDate ?? null,
        end_date: d.endDate ?? null,
        final_summary: d.finalSummary,
        logs: d.logs,
        supervisor_comments: isTrainer ? d.supervisorComments : '',
        progress_percent: d.progressPercent,
        created_by: req.workspaceUser!.userId,
      })
      .select('*')
      .single();
    if (error) return handleDbError(res, error, 'Unable to create industrial attachment project.');
    res.status(201).json({ project: data });
  });

  router.patch('/attachments/:id', requireWorkspaceRole(ALL_ROLES), async (req: Request, res: Response) => {
    const id = uuidSchema.safeParse(req.params.id);
    const parsed = attachmentSchema.partial().safeParse(req.body);
    if (!id.success || !parsed.success) {
      res.status(400).json({ error: 'Invalid industrial attachment update.', code: 'VALIDATION_ERROR' });
      return;
    }
    const d = parsed.data;
    const isTrainer = TRAINER_ROLES.includes(req.workspaceUser!.role);
    const patch: Record<string, unknown> = {};
    if (d.organizationName !== undefined) patch.organization_name = d.organizationName;
    if (d.supervisorName !== undefined) patch.supervisor_name = d.supervisorName;
    if (d.supervisorRole !== undefined) patch.supervisor_role = d.supervisorRole;
    if (d.projectTitle !== undefined) patch.project_title = d.projectTitle;
    if (d.description !== undefined) patch.description = d.description;
    if (d.startDate !== undefined) patch.start_date = d.startDate;
    if (d.endDate !== undefined) patch.end_date = d.endDate;
    if (d.finalSummary !== undefined) patch.final_summary = d.finalSummary;
    if (d.logs !== undefined) patch.logs = d.logs;
    if (d.progressPercent !== undefined) patch.progress_percent = d.progressPercent;
    if (isTrainer && d.supervisorComments !== undefined) {
      patch.supervisor_comments = d.supervisorComments;
    }

    const { data, error } = await req.supabaseUserClient!
      .from('training_attachment_projects')
      .update(patch)
      .eq('id', id.data)
      .eq('workspace_id', req.workspaceUser!.workspaceId)
      .select('*')
      .maybeSingle();
    if (error) return handleDbError(res, error, 'Unable to update industrial attachment project.');
    if (!data) {
      res.status(404).json({ error: 'Project not found or not permitted.', code: 'NOT_FOUND' });
      return;
    }
    res.json({ project: data });
  });

  return router;
}
