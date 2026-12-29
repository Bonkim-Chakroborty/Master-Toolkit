import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  ALL_WORKSPACE_ROLES,
} from '../../src/utils/rolePolicy.ts';
import {
  applyManualGrades,
  buildQuizResultsReport,
  evaluateAttemptEligibility,
  gradeQuizSubmission,
  stripQuizAnswersForStudent,
  validateQuizForPublish,
  type AnswerValue,
  type QuizQuestionRecord,
  type QuizRecord,
  type QuizSubmissionRecord,
} from '../../src/utils/quizEngine.ts';
import { reportToCsvString } from '../../src/utils/exportEngine.ts';
import { requireWorkspaceRole } from '../lib/supabaseAuth.ts';

const PROPOSAL_006 = 'supabase/proposals/006_quiz_assessments_and_invitations_proposal.sql';
const uuidSchema = z.string().uuid();

const questionOptionSchema = z.object({
  id: z.string().min(1).max(60),
  label: z.string().min(1).max(400),
});

const questionInputSchema = z.object({
  id: z.string().min(1).max(80).optional(),
  type: z.enum(['mcq', 'multi_select', 'true_false', 'short_answer', 'long_answer', 'practical']),
  category: z.string().max(80).optional().default('General'),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional().default('medium'),
  prompt: z.string().min(1).max(4000),
  options: z.array(questionOptionSchema).max(12).optional().default([]),
  correctAnswers: z.array(z.string().max(400)).max(12).optional().default([]),
  explanation: z.string().max(2000).optional().default(''),
  rubric: z.string().max(2000).optional().default(''),
  marks: z.number().positive().max(1000).default(1),
  negativeMarks: z.number().min(0).max(1000).default(0),
});

const quizPayloadSchema = z.object({
  title: z.string().min(3).max(160),
  description: z.string().max(2000).optional().default(''),
  status: z.enum(['draft', 'published', 'closed', 'archived']).optional().default('draft'),
  settings: z.object({
    instructions: z.string().max(4000).optional().default(''),
    timeLimitMinutes: z.number().int().min(1).max(480).nullable().optional().default(null),
    startsAt: z.string().datetime({ offset: true }).nullable().optional().default(null),
    endsAt: z.string().datetime({ offset: true }).nullable().optional().default(null),
    maxAttempts: z.number().int().min(1).max(20).optional().default(1),
    allowLateSubmissions: z.boolean().optional().default(false),
    releaseResults: z.boolean().optional().default(false),
    passPercent: z.number().min(0).max(100).optional().default(60),
    audienceLabel: z.string().max(160).optional().default('All assigned learners'),
    assignedUserIds: z.array(z.string().uuid()).max(200).optional().default([]),
  }),
  questions: z.array(questionInputSchema).max(100),
}).refine(
  (data) => {
    if (!data.settings.startsAt || !data.settings.endsAt) return true;
    return new Date(data.settings.endsAt).getTime() > new Date(data.settings.startsAt).getTime();
  },
  { message: 'End date must be after start date.', path: ['settings', 'endsAt'] }
);

const submissionBodySchema = z.object({
  answers: z.record(z.string(), z.union([z.string().max(8000), z.array(z.string().max(400)).max(12)])),
});

const manualGradeBodySchema = z.object({
  scores: z.record(
    z.string(),
    z.object({
      score: z.number().min(0).max(1000),
      feedback: z.string().max(1000).optional(),
    })
  ),
  overallFeedback: z.string().max(2000).optional(),
});

function isMigrationMissingError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === '42883' ||
    error.code === 'PGRST202' ||
    error.code === 'PGRST205' ||
    /does not exist|schema cache|could not find the function/i.test(error.message ?? '')
  );
}

function mapStudentRpcRowToProjection(row: Record<string, unknown>) {
  const resultsReleased = Boolean(row.results_released);
  const base = {
    resultsReleased,
    submissionId: String(row.submission_id),
    attemptNumber: Number(row.attempt_number ?? 1),
    submittedAt: String(row.submitted_at ?? new Date().toISOString()),
    isLate: Boolean(row.is_late),
    gradingStatus:
      (row.grading_status as QuizSubmissionRecord['gradingStatus']) ?? 'pending_review',
  };

  if (!resultsReleased) {
    return base;
  }

  return {
    ...base,
    totalScore: row.total_score !== null && row.total_score !== undefined ? Number(row.total_score) : 0,
    maxScore: row.max_score !== null && row.max_score !== undefined ? Number(row.max_score) : 0,
    percentage: row.percentage !== null && row.percentage !== undefined ? Number(row.percentage) : 0,
    passed: typeof row.passed === 'boolean' ? row.passed : null,
    overallFeedback: typeof row.overall_feedback === 'string' ? row.overall_feedback : '',
    explanations: Array.isArray(row.explanations) ? row.explanations : [],
  };
}

function sendMigrationMissing(res: Response): void {
  res.status(503).json({
    error: 'Quiz assessment database tables are not provisioned yet. Review SQL Proposal 006 before applying.',
    code: 'MIGRATION_REQUIRED',
    proposalFile: PROPOSAL_006,
  });
}

function isTrainerRole(role: string): boolean {
  return role === 'super_admin' || role === 'admin_trainer';
}

function rowToQuizRecord(
  row: Record<string, unknown>,
  questions: QuizQuestionRecord[],
  assignedUserIds: string[]
): QuizRecord {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    title: String(row.title),
    description: String(row.description ?? ''),
    status: (row.status as QuizRecord['status']) ?? 'draft',
    settings: {
      instructions: String(row.instructions ?? ''),
      timeLimitMinutes:
        typeof row.time_limit_minutes === 'number' ? row.time_limit_minutes : null,
      startsAt: typeof row.starts_at === 'string' ? row.starts_at : null,
      endsAt: typeof row.ends_at === 'string' ? row.ends_at : null,
      maxAttempts: Number(row.max_attempts ?? 1),
      allowLateSubmissions: Boolean(row.allow_late_submissions),
      releaseResults: Boolean(row.release_results),
      passPercent: Number(row.pass_percent ?? 60),
      audienceLabel: String(row.audience_label ?? 'All assigned learners'),
      assignedUserIds,
    },
    questions,
    createdBy: typeof row.created_by === 'string' ? row.created_by : undefined,
    createdAt: String(row.created_at ?? new Date().toISOString()),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function rowToQuestion(row: Record<string, unknown>): QuizQuestionRecord {
  return {
    id: String(row.id),
    type: (row.question_type as QuizQuestionRecord['type']) ?? 'mcq',
    category: String(row.category ?? 'General'),
    difficulty: (row.difficulty as QuizQuestionRecord['difficulty']) ?? 'medium',
    prompt: String(row.prompt ?? ''),
    options: Array.isArray(row.options) ? (row.options as QuizQuestionRecord['options']) : [],
    correctAnswers: Array.isArray(row.correct_answers)
      ? (row.correct_answers as string[])
      : [],
    explanation: String(row.explanation ?? ''),
    rubric: String(row.rubric ?? ''),
    marks: Number(row.marks ?? 1),
    negativeMarks: Number(row.negative_marks ?? 0),
  };
}

function rowToSubmission(row: Record<string, unknown>): QuizSubmissionRecord {
  return {
    id: String(row.id),
    quizId: String(row.quiz_id),
    studentUserId: String(row.student_user_id),
    attemptNumber: Number(row.attempt_number ?? 1),
    answers:
      row.answers && typeof row.answers === 'object'
        ? (row.answers as Record<string, AnswerValue>)
        : {},
    questionGrades: Array.isArray(row.question_grades)
      ? (row.question_grades as QuizSubmissionRecord['questionGrades'])
      : [],
    objectiveScore: Number(row.objective_score ?? 0),
    manualScore: Number(row.manual_score ?? 0),
    totalScore: Number(row.total_score ?? 0),
    maxScore: Number(row.max_score ?? 0),
    percentage: Number(row.percentage ?? 0),
    passed: typeof row.passed === 'boolean' ? row.passed : null,
    gradingStatus:
      (row.grading_status as QuizSubmissionRecord['gradingStatus']) ?? 'pending_review',
    isLate: Boolean(row.is_late),
    overallFeedback: String(row.overall_feedback ?? ''),
    submittedAt: String(row.submitted_at ?? new Date().toISOString()),
    gradedAt: typeof row.graded_at === 'string' ? row.graded_at : null,
    gradedBy: typeof row.graded_by === 'string' ? row.graded_by : null,
  };
}

export function createAssessmentRouter(): Router {
  const router = Router();

  /**
   * Lists quizzes inside the caller's active workspace.
   * - Trainers/admins receive full quiz + question definitions.
   * - Students receive only published, assigned quizzes with answers stripped.
   */
  router.get(
    '/quizzes',
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }

      const trainer = isTrainerRole(workspaceUser.role);
      const { data: quizRows, error: quizErr } = await client
        .from('assessment_quizzes')
        .select('*')
        .eq('workspace_id', workspaceUser.workspaceId)
        .order('updated_at', { ascending: false })
        .limit(100);

      if (isMigrationMissingError(quizErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (quizErr) {
        res.status(502).json({ error: 'Unable to load quizzes.', code: 'QUIZ_LOOKUP_FAILED' });
        return;
      }

      const rows = (quizRows ?? []) as Record<string, unknown>[];
      if (!trainer) {
        const subCounts = new Map<string, number>();
        const attemptLookups = await Promise.all(
          rows.map(async (r) => {
            const qid = String(r.id);
            const { data: mySubs, error: subErr } = await client.rpc('get_my_quiz_submissions', {
              target_quiz_id: qid,
            });
            return { qid, count: Array.isArray(mySubs) ? mySubs.length : 0, error: subErr };
          })
        );

        const missingRpc = attemptLookups.find((item) => isMigrationMissingError(item.error));
        if (missingRpc) {
          sendMigrationMissing(res);
          return;
        }
        const failedLookup = attemptLookups.find((item) => item.error);
        if (failedLookup) {
          res.status(502).json({
            error: 'Unable to load quiz attempt history.',
            code: 'SUBMISSIONS_LOOKUP_FAILED',
          });
          return;
        }
        for (const item of attemptLookups) {
          subCounts.set(item.qid, item.count);
        }

        res.json({
          mode: 'student',
          quizzes: rows.map((r) => ({
            ...stripQuizAnswersForStudent(rowToQuizRecord(r, [], [])),
            attemptCount: subCounts.get(String(r.id)) ?? 0,
          })),
        });
        return;
      }

      const quizIds = rows.map((r) => String(r.id));
      const [{ data: qRows }, { data: aRows }] =
        quizIds.length > 0
          ? await Promise.all([
              client
                .from('assessment_questions')
                .select('*')
                .in('quiz_id', quizIds)
                .order('sort_order', { ascending: true }),
              client.from('assessment_assignments').select('*').in('quiz_id', quizIds),
            ])
          : [{ data: [] }, { data: [] }];

      const questionsByQuiz = new Map<string, QuizQuestionRecord[]>();
      for (const qr of (qRows ?? []) as Record<string, unknown>[]) {
        const qid = String(qr.quiz_id);
        const list = questionsByQuiz.get(qid) ?? [];
        list.push(rowToQuestion(qr));
        questionsByQuiz.set(qid, list);
      }
      const assigneesByQuiz = new Map<string, string[]>();
      for (const ar of (aRows ?? []) as Record<string, unknown>[]) {
        if (typeof ar.student_user_id === 'string') {
          const qid = String(ar.quiz_id);
          const list = assigneesByQuiz.get(qid) ?? [];
          list.push(ar.student_user_id);
          assigneesByQuiz.set(qid, list);
        }
      }

      res.json({
        mode: 'trainer',
        quizzes: rows.map((r) => {
          const id = String(r.id);
          return rowToQuizRecord(r, questionsByQuiz.get(id) ?? [], assigneesByQuiz.get(id) ?? []);
        }),
      });
    }
  );

  /**
   * Creates a quiz with questions and assignments (trainer/admin only).
   */
  router.post(
    '/quizzes',
    requireWorkspaceRole(['super_admin', 'admin_trainer']),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }

      const parsed = quizPayloadSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid quiz payload.',
          code: 'VALIDATION_ERROR',
          details: parsed.error.flatten().fieldErrors,
        });
        return;
      }

      const data = parsed.data;
      if (data.status === 'published') {
        const errs = validateQuizForPublish({
          title: data.title,
          settings: data.settings,
          questions: data.questions.map((q, idx) => ({
            ...q,
            id: q.id ?? `q-${idx}`,
          })),
        });
        if (errs.length > 0) {
          res.status(400).json({ error: errs[0], errors: errs, code: 'PUBLISH_VALIDATION_FAILED' });
          return;
        }
      }

      const { data: created, error: createErr } = await client
        .from('assessment_quizzes')
        .insert({
          workspace_id: workspaceUser.workspaceId,
          title: data.title.trim(),
          description: data.description.trim(),
          instructions: data.settings.instructions.trim(),
          status: data.status,
          time_limit_minutes: data.settings.timeLimitMinutes,
          starts_at: data.settings.startsAt,
          ends_at: data.settings.endsAt,
          max_attempts: data.settings.maxAttempts,
          allow_late_submissions: data.settings.allowLateSubmissions,
          release_results: data.settings.releaseResults,
          pass_percent: data.settings.passPercent,
          audience_label: data.settings.audienceLabel.trim() || 'All assigned learners',
          created_by: workspaceUser.userId,
        })
        .select('*')
        .single();

      if (isMigrationMissingError(createErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (createErr || !created) {
        res.status(502).json({ error: createErr?.message || 'Unable to create quiz.', code: 'QUIZ_CREATE_FAILED' });
        return;
      }

      const quizId = String((created as Record<string, unknown>).id);
      if (data.questions.length > 0) {
        const qInserts = data.questions.map((q, idx) => ({
          quiz_id: quizId,
          workspace_id: workspaceUser.workspaceId,
          sort_order: idx,
          question_type: q.type,
          category: q.category,
          difficulty: q.difficulty,
          prompt: q.prompt,
          options: q.options,
          correct_answers: q.correctAnswers,
          explanation: q.explanation,
          rubric: q.rubric,
          marks: q.marks,
          negative_marks: Math.min(q.negativeMarks, q.marks),
        }));
        const { error: qErr } = await client.from('assessment_questions').insert(qInserts);
        if (qErr) {
          res.status(502).json({ error: qErr.message || 'Unable to save quiz questions.', code: 'QUESTIONS_SAVE_FAILED' });
          return;
        }
      }

      const uniqueAssignedIds = Array.from(new Set(data.settings.assignedUserIds));
      const assignmentRows: Array<{
        quiz_id: string;
        workspace_id: string;
        student_user_id: string | null;
        assigned_by: string;
      }> =
        uniqueAssignedIds.length > 0
          ? uniqueAssignedIds.map((uid) => ({
              quiz_id: quizId,
              workspace_id: workspaceUser.workspaceId,
              student_user_id: uid,
              assigned_by: workspaceUser.userId,
            }))
          : [
              {
                quiz_id: quizId,
                workspace_id: workspaceUser.workspaceId,
                student_user_id: null,
                assigned_by: workspaceUser.userId,
              },
            ];
      const { error: assignErr } = await client
        .from('assessment_assignments')
        .insert(assignmentRows);
      if (isMigrationMissingError(assignErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (assignErr) {
        const status =
          assignErr.code === '42501'
            ? 403
            : assignErr.code === '23505'
              ? 409
              : 502;
        res.status(status).json({
          error: assignErr.message || 'Unable to save quiz assignments.',
          code: 'ASSIGNMENTS_SAVE_FAILED',
        });
        return;
      }

      await client.from('audit_events').insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: 'assessment.quiz_created',
        target_type: 'assessment_quiz',
        target_id: quizId,
        metadata: { status: data.status, questionCount: data.questions.length },
      });

      res.status(201).json({
        quiz: rowToQuizRecord(
          created as Record<string, unknown>,
          data.questions.map((q, idx) => ({ ...q, id: q.id ?? `q-${idx}` })),
          data.settings.assignedUserIds
        ),
      });
    }
  );

  /**
   * Fetches sanitized questions for a student taking an assigned published quiz.
   * Never exposes correct answers, explanations, or teacher rubrics.
   */
  router.get(
    '/quizzes/:quizId/take',
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }

      const parsedId = uuidSchema.safeParse(req.params.quizId);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid quiz ID.', code: 'INVALID_QUIZ_ID' });
        return;
      }

      const { data: quizRow, error: quizErr } = await client
        .from('assessment_quizzes')
        .select('*')
        .eq('id', parsedId.data)
        .eq('workspace_id', workspaceUser.workspaceId)
        .maybeSingle();

      if (isMigrationMissingError(quizErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (!quizRow) {
        res.status(404).json({ error: 'Quiz not found or not assigned.', code: 'QUIZ_NOT_FOUND' });
        return;
      }

      const { data: existingSubs, error: subRpcErr } = await client.rpc(
        'get_my_quiz_submissions',
        { target_quiz_id: parsedId.data }
      );
      if (isMigrationMissingError(subRpcErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (subRpcErr) {
        res.status(502).json({
          error: 'Unable to check existing quiz attempts.',
          code: 'SUBMISSIONS_LOOKUP_FAILED',
        });
        return;
      }

      const attemptCount = Array.isArray(existingSubs) ? existingSubs.length : 0;
      const quizRecord = rowToQuizRecord(quizRow as Record<string, unknown>, [], []);
      const eligibility = evaluateAttemptEligibility({
        quiz: quizRecord,
        existingAttempts: attemptCount,
        isAssigned: true,
      });

      const { data: safeQuestions, error: rpcErr } = await client.rpc(
        'get_student_quiz_questions',
        { target_quiz_id: parsedId.data }
      );
      if (isMigrationMissingError(rpcErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (rpcErr) {
        res.status(502).json({
          error: 'Unable to load quiz questions.',
          code: 'QUESTIONS_LOOKUP_FAILED',
        });
        return;
      }

      res.json({
        quiz: {
          ...stripQuizAnswersForStudent(quizRecord),
          questions: ((safeQuestions ?? []) as Record<string, unknown>[]).map((q) => ({
            id: String(q.id),
            type: q.question_type,
            category: String(q.category ?? 'General'),
            difficulty: String(q.difficulty ?? 'medium'),
            prompt: String(q.prompt ?? ''),
            options: Array.isArray(q.options) ? q.options : [],
            marks: Number(q.marks ?? 1),
            negativeMarks: Number(q.negative_marks ?? 0),
          })),
        },
        eligibility,
        attemptCount,
      });
    }
  );

  /**
   * Lists submissions for a quiz strictly via hardened SECURITY DEFINER RPCs:
   * - Trainers/admins call get_trainer_quiz_submissions(uuid).
   * - Students call get_my_quiz_submissions(uuid), which hides scores/explanations
   *   at the PostgreSQL layer whenever release_results is false.
   */
  router.get(
    '/quizzes/:quizId/submissions',
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }
      const parsedId = uuidSchema.safeParse(req.params.quizId);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid quiz ID.', code: 'INVALID_QUIZ_ID' });
        return;
      }

      const trainer = isTrainerRole(workspaceUser.role);
      if (!trainer) {
        const { data, error } = await client.rpc('get_my_quiz_submissions', {
          target_quiz_id: parsedId.data,
        });
        if (isMigrationMissingError(error)) {
          sendMigrationMissing(res);
          return;
        }
        if (error) {
          res.status(error.code === '42501' ? 403 : 502).json({
            error: error.code === '42501' ? 'Access denied.' : 'Unable to load submissions.',
            code: error.code === '42501' ? 'FORBIDDEN' : 'SUBMISSIONS_LOOKUP_FAILED',
          });
          return;
        }
        res.json({
          submissions: ((data ?? []) as Record<string, unknown>[]).map(
            mapStudentRpcRowToProjection
          ),
        });
        return;
      }

      const { data, error } = await client.rpc('get_trainer_quiz_submissions', {
        target_quiz_id: parsedId.data,
      });
      if (isMigrationMissingError(error)) {
        sendMigrationMissing(res);
        return;
      }
      if (error) {
        res.status(error.code === '42501' ? 403 : 502).json({
          error: error.code === '42501' ? 'Trainer access required.' : 'Unable to load submissions.',
          code: error.code === '42501' ? 'FORBIDDEN' : 'SUBMISSIONS_LOOKUP_FAILED',
        });
        return;
      }

      const submissions = ((data ?? []) as Record<string, unknown>[]).map(rowToSubmission);

      if (req.query.format === 'csv') {
        const { data: qRow } = await client
          .from('assessment_quizzes')
          .select('title, pass_percent')
          .eq('id', parsedId.data)
          .maybeSingle();
        const report = buildQuizResultsReport(
          {
            title: String((qRow as Record<string, unknown> | null)?.title ?? 'Quiz Results'),
            settings: {
              instructions: '',
              timeLimitMinutes: null,
              startsAt: null,
              endsAt: null,
              maxAttempts: 1,
              allowLateSubmissions: false,
              releaseResults: true,
              passPercent: Number((qRow as Record<string, unknown> | null)?.pass_percent ?? 60),
              audienceLabel: '',
              assignedUserIds: [],
            },
          },
          submissions,
          req.query.locale === 'bn' ? 'bn' : 'en'
        );
        const csv = reportToCsvString(report);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="quiz-results.csv"');
        res.send(`\uFEFF${csv}`);
        return;
      }

      res.json({ submissions });
    }
  );

  /**
   * Records a student submission via submit_student_quiz_attempt(uuid, jsonb).
   * PostgreSQL enforces workspace membership, assignment, availability window,
   * deadline/late policy, advisory-locked attempt limits, and forces pending_review
   * with zero client-supplied scores. Objective auto-grading runs inside the
   * trainer grading flow where answer keys are authorized.
   */
  router.post(
    '/quizzes/:quizId/submissions',
    requireWorkspaceRole(ALL_WORKSPACE_ROLES),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }
      const parsedId = uuidSchema.safeParse(req.params.quizId);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid quiz ID.', code: 'INVALID_QUIZ_ID' });
        return;
      }
      const bodyParsed = submissionBodySchema.safeParse(req.body);
      if (!bodyParsed.success) {
        res.status(400).json({ error: 'Invalid answers payload.', code: 'VALIDATION_ERROR' });
        return;
      }

      const { data, error: rpcErr } = await client.rpc('submit_student_quiz_attempt', {
        target_quiz_id: parsedId.data,
        submitted_answers: bodyParsed.data.answers,
      });

      if (isMigrationMissingError(rpcErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (rpcErr) {
        const status =
          rpcErr.code === '42501'
            ? 403
            : rpcErr.code === 'P0002'
              ? 404
              : rpcErr.code === '22023'
                ? 400
                : 502;
        const code =
          rpcErr.code === '42501'
            ? 'SUBMISSION_BLOCKED'
            : rpcErr.code === 'P0002'
              ? 'QUIZ_NOT_FOUND'
              : rpcErr.code === '22023'
                ? 'VALIDATION_ERROR'
                : 'SUBMISSION_FAILED';
        res.status(status).json({
          error: rpcErr.message || 'Unable to submit quiz.',
          code,
        });
        return;
      }

      const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined;
      if (!row || !row.submission_id) {
        res.status(502).json({
          error: 'Unable to record quiz submission.',
          code: 'SUBMISSION_FAILED',
        });
        return;
      }

      const result = mapStudentRpcRowToProjection(row);
      try {
        await client.from('audit_events').insert({
          workspace_id: workspaceUser.workspaceId,
          actor_id: workspaceUser.userId,
          action: 'assessment.submission_created',
          target_type: 'assessment_submission',
          target_id: result.submissionId,
          metadata: {
            quizId: parsedId.data,
            attemptNumber: result.attemptNumber,
            isLate: result.isLate,
          },
        });
      } catch {
        // Non-blocking audit log write
      }

      res.status(201).json({ result });
    }
  );

  /**
   * Manual subjective grading endpoint (trainers/admins only).
   * Reads and persists grades strictly via hardened trainer RPCs.
   */
  router.patch(
    '/submissions/:submissionId/grade',
    requireWorkspaceRole(['super_admin', 'admin_trainer']),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }
      const parsedId = uuidSchema.safeParse(req.params.submissionId);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid submission ID.', code: 'INVALID_SUBMISSION_ID' });
        return;
      }
      const bodyParsed = manualGradeBodySchema.safeParse(req.body);
      if (!bodyParsed.success) {
        res.status(400).json({ error: 'Invalid grading payload.', code: 'VALIDATION_ERROR' });
        return;
      }

      const { data: subRows, error: subErr } = await client.rpc(
        'get_trainer_quiz_submission_by_id',
        { target_submission_id: parsedId.data }
      );

      if (isMigrationMissingError(subErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (subErr) {
        res.status(subErr.code === '42501' ? 403 : 502).json({
          error: subErr.code === '42501' ? 'Trainer access required.' : 'Unable to load submission.',
          code: subErr.code === '42501' ? 'FORBIDDEN' : 'SUBMISSION_LOOKUP_FAILED',
        });
        return;
      }

      const subRow = (Array.isArray(subRows) ? subRows[0] : subRows) as
        | Record<string, unknown>
        | undefined;
      if (!subRow) {
        res.status(404).json({ error: 'Submission not found.', code: 'SUBMISSION_NOT_FOUND' });
        return;
      }

      const currentSub = rowToSubmission(subRow);
      const [{ data: quizRow }, { data: qRows }] = await Promise.all([
        client.from('assessment_quizzes').select('*').eq('id', currentSub.quizId).maybeSingle(),
        client
          .from('assessment_questions')
          .select('*')
          .eq('quiz_id', currentSub.quizId)
          .order('sort_order', { ascending: true }),
      ]);
      if (!quizRow) {
        res.status(404).json({ error: 'Parent quiz not found.', code: 'QUIZ_NOT_FOUND' });
        return;
      }

      const quizRecord = rowToQuizRecord(
        quizRow as Record<string, unknown>,
        ((qRows ?? []) as Record<string, unknown>[]).map(rowToQuestion),
        []
      );
      const baseSub =
        currentSub.questionGrades.length > 0
          ? currentSub
          : { ...currentSub, ...gradeQuizSubmission(quizRecord, currentSub.answers) };

      const updatedSub = applyManualGrades({
        quiz: quizRecord,
        submission: baseSub,
        scores: bodyParsed.data.scores,
        overallFeedback: bodyParsed.data.overallFeedback,
      });

      const { data: savedRows, error: saveErr } = await client.rpc(
        'save_trainer_submission_grade',
        {
          target_submission_id: parsedId.data,
          next_question_grades: updatedSub.questionGrades,
          next_objective_score: updatedSub.objectiveScore,
          next_manual_score: updatedSub.manualScore,
          next_total_score: updatedSub.totalScore,
          next_max_score: updatedSub.maxScore,
          next_percentage: updatedSub.percentage,
          next_passed: updatedSub.passed,
          next_grading_status: updatedSub.gradingStatus,
          next_overall_feedback: updatedSub.overallFeedback,
        }
      );

      if (isMigrationMissingError(saveErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (saveErr) {
        const status =
          saveErr.code === '42501'
            ? 403
            : saveErr.code === 'P0002'
              ? 404
              : saveErr.code === '22023'
                ? 400
                : 502;
        res.status(status).json({
          error: saveErr.message || 'Unable to save grades.',
          code: 'GRADE_SAVE_FAILED',
        });
        return;
      }

      const saved = (Array.isArray(savedRows) ? savedRows[0] : savedRows) as
        | Record<string, unknown>
        | undefined;
      if (!saved) {
        res.status(502).json({ error: 'Unable to save grades.', code: 'GRADE_SAVE_FAILED' });
        return;
      }

      try {
        await client.from('audit_events').insert({
          workspace_id: workspaceUser.workspaceId,
          actor_id: workspaceUser.userId,
          action: 'assessment.submission_graded',
          target_type: 'assessment_submission',
          target_id: parsedId.data,
          metadata: {
            quizId: currentSub.quizId,
            totalScore: updatedSub.totalScore,
            percentage: updatedSub.percentage,
            gradingStatus: updatedSub.gradingStatus,
          },
        });
      } catch {
        // Non-blocking audit log write
      }

      res.json({ submission: rowToSubmission(saved) });
    }
  );

  /**
   * Updates an existing quiz, its status, questions, and learner assignments (trainer/admin only).
   */
  router.patch(
    '/quizzes/:quizId',
    requireWorkspaceRole(['super_admin', 'admin_trainer']),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }
      const parsedId = uuidSchema.safeParse(req.params.quizId);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid quiz ID.', code: 'INVALID_QUIZ_ID' });
        return;
      }
      const parsed = quizPayloadSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid quiz payload.',
          code: 'VALIDATION_ERROR',
          details: parsed.error.flatten().fieldErrors,
        });
        return;
      }

      const data = parsed.data;
      if (data.status === 'published') {
        const errs = validateQuizForPublish({
          title: data.title,
          settings: data.settings,
          questions: data.questions.map((q, idx) => ({
            ...q,
            id: q.id ?? `q-${idx}`,
          })),
        });
        if (errs.length > 0) {
          res.status(400).json({ error: errs[0], errors: errs, code: 'PUBLISH_VALIDATION_FAILED' });
          return;
        }
      }

      const { data: updated, error: updateErr } = await client
        .from('assessment_quizzes')
        .update({
          title: data.title.trim(),
          description: data.description.trim(),
          instructions: data.settings.instructions.trim(),
          status: data.status,
          time_limit_minutes: data.settings.timeLimitMinutes,
          starts_at: data.settings.startsAt,
          ends_at: data.settings.endsAt,
          max_attempts: data.settings.maxAttempts,
          allow_late_submissions: data.settings.allowLateSubmissions,
          release_results: data.settings.releaseResults,
          pass_percent: data.settings.passPercent,
          audience_label: data.settings.audienceLabel.trim() || 'All assigned learners',
        })
        .eq('id', parsedId.data)
        .eq('workspace_id', workspaceUser.workspaceId)
        .select('*')
        .maybeSingle();

      if (isMigrationMissingError(updateErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (updateErr) {
        res.status(502).json({ error: updateErr.message || 'Unable to update quiz.', code: 'QUIZ_UPDATE_FAILED' });
        return;
      }
      if (!updated) {
        res.status(404).json({ error: 'Quiz not found or not permitted.', code: 'QUIZ_NOT_FOUND' });
        return;
      }

      // Replace questions and assignments cleanly inside caller's RLS scope
      const { error: delQErr } = await client
        .from('assessment_questions')
        .delete()
        .eq('quiz_id', parsedId.data)
        .eq('workspace_id', workspaceUser.workspaceId);
      if (delQErr) {
        res.status(502).json({ error: 'Unable to update quiz questions.', code: 'QUESTIONS_UPDATE_FAILED' });
        return;
      }

      let savedQuestions: QuizQuestionRecord[] = [];
      if (data.questions.length > 0) {
        const qInserts = data.questions.map((q, idx) => ({
          quiz_id: parsedId.data,
          workspace_id: workspaceUser.workspaceId,
          sort_order: idx,
          question_type: q.type,
          category: q.category,
          difficulty: q.difficulty,
          prompt: q.prompt,
          options: q.options,
          correct_answers: q.correctAnswers,
          explanation: q.explanation,
          rubric: q.rubric,
          marks: q.marks,
          negative_marks: Math.min(q.negativeMarks, q.marks),
        }));
        const { data: insertedQs, error: insQErr } = await client
          .from('assessment_questions')
          .insert(qInserts)
          .select('*');
        if (insQErr) {
          res.status(502).json({ error: insQErr.message || 'Unable to save updated questions.', code: 'QUESTIONS_SAVE_FAILED' });
          return;
        }
        savedQuestions = ((insertedQs ?? []) as Record<string, unknown>[]).map(rowToQuestion);
      }

      const { error: delAssignErr } = await client
        .from('assessment_assignments')
        .delete()
        .eq('quiz_id', parsedId.data)
        .eq('workspace_id', workspaceUser.workspaceId);
      if (isMigrationMissingError(delAssignErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (delAssignErr) {
        res.status(delAssignErr.code === '42501' ? 403 : 502).json({
          error: delAssignErr.message || 'Unable to update quiz assignments.',
          code: 'ASSIGNMENTS_UPDATE_FAILED',
        });
        return;
      }

      const uniqueAssignedIds = Array.from(new Set(data.settings.assignedUserIds));
      const assignmentRows: Array<{
        quiz_id: string;
        workspace_id: string;
        student_user_id: string | null;
        assigned_by: string;
      }> =
        uniqueAssignedIds.length > 0
          ? uniqueAssignedIds.map((uid) => ({
              quiz_id: parsedId.data,
              workspace_id: workspaceUser.workspaceId,
              student_user_id: uid,
              assigned_by: workspaceUser.userId,
            }))
          : [
              {
                quiz_id: parsedId.data,
                workspace_id: workspaceUser.workspaceId,
                student_user_id: null,
                assigned_by: workspaceUser.userId,
              },
            ];
      const { error: insAssignErr } = await client
        .from('assessment_assignments')
        .insert(assignmentRows);
      if (isMigrationMissingError(insAssignErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (insAssignErr) {
        const status =
          insAssignErr.code === '42501'
            ? 403
            : insAssignErr.code === '23505'
              ? 409
              : 502;
        res.status(status).json({
          error: insAssignErr.message || 'Unable to save updated quiz assignments.',
          code: 'ASSIGNMENTS_SAVE_FAILED',
        });
        return;
      }

      await client.from('audit_events').insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: 'assessment.quiz_updated',
        target_type: 'assessment_quiz',
        target_id: parsedId.data,
        metadata: { status: data.status, questionCount: savedQuestions.length },
      });

      res.json({
        quiz: rowToQuizRecord(
          updated as Record<string, unknown>,
          savedQuestions,
          data.settings.assignedUserIds
        ),
      });
    }
  );

  /**
   * Duplicates an existing quiz and its questions as a new draft (trainer/admin only).
   */
  router.post(
    '/quizzes/:quizId/duplicate',
    requireWorkspaceRole(['super_admin', 'admin_trainer']),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }
      const parsedId = uuidSchema.safeParse(req.params.quizId);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid quiz ID.', code: 'INVALID_QUIZ_ID' });
        return;
      }

      const { data: sourceQuiz, error: sourceErr } = await client
        .from('assessment_quizzes')
        .select('*')
        .eq('id', parsedId.data)
        .eq('workspace_id', workspaceUser.workspaceId)
        .maybeSingle();

      if (isMigrationMissingError(sourceErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (!sourceQuiz) {
        res.status(404).json({ error: 'Quiz not found.', code: 'QUIZ_NOT_FOUND' });
        return;
      }

      const src = sourceQuiz as Record<string, unknown>;
      const copyTitle = `${String(src.title)} (Copy)`.slice(0, 160);
      const { data: created, error: createErr } = await client
        .from('assessment_quizzes')
        .insert({
          workspace_id: workspaceUser.workspaceId,
          title: copyTitle,
          description: String(src.description ?? ''),
          instructions: String(src.instructions ?? ''),
          status: 'draft',
          time_limit_minutes:
            typeof src.time_limit_minutes === 'number' ? src.time_limit_minutes : null,
          starts_at: null,
          ends_at: null,
          max_attempts: Number(src.max_attempts ?? 1),
          allow_late_submissions: Boolean(src.allow_late_submissions),
          release_results: false,
          pass_percent: Number(src.pass_percent ?? 60),
          audience_label: String(src.audience_label ?? 'All assigned learners'),
          created_by: workspaceUser.userId,
        })
        .select('*')
        .single();

      if (createErr || !created) {
        res.status(502).json({ error: createErr?.message || 'Unable to duplicate quiz.', code: 'QUIZ_DUPLICATE_FAILED' });
        return;
      }

      const newQuizId = String((created as Record<string, unknown>).id);
      const { data: sourceQs } = await client
        .from('assessment_questions')
        .select('*')
        .eq('quiz_id', parsedId.data)
        .eq('workspace_id', workspaceUser.workspaceId)
        .order('sort_order', { ascending: true });

      let copiedQuestions: QuizQuestionRecord[] = [];
      if (sourceQs && sourceQs.length > 0) {
        const qInserts = (sourceQs as Record<string, unknown>[]).map((q, idx) => ({
          quiz_id: newQuizId,
          workspace_id: workspaceUser.workspaceId,
          sort_order: idx,
          question_type: q.question_type,
          category: q.category,
          difficulty: q.difficulty,
          prompt: q.prompt,
          options: q.options,
          correct_answers: q.correct_answers,
          explanation: q.explanation,
          rubric: q.rubric,
          marks: q.marks,
          negative_marks: q.negative_marks,
        }));
        const { data: insertedQs } = await client
          .from('assessment_questions')
          .insert(qInserts)
          .select('*');
        copiedQuestions = ((insertedQs ?? []) as Record<string, unknown>[]).map(rowToQuestion);
      }

      const { error: assignErr } = await client.from('assessment_assignments').insert({
        quiz_id: newQuizId,
        workspace_id: workspaceUser.workspaceId,
        student_user_id: null,
        assigned_by: workspaceUser.userId,
      });
      if (isMigrationMissingError(assignErr)) {
        sendMigrationMissing(res);
        return;
      }
      if (assignErr) {
        const status =
          assignErr.code === '42501'
            ? 403
            : assignErr.code === '23505'
              ? 409
              : 502;
        res.status(status).json({
          error: assignErr.message || 'Unable to assign duplicated quiz.',
          code: 'ASSIGNMENTS_SAVE_FAILED',
        });
        return;
      }

      await client.from('audit_events').insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: 'assessment.quiz_duplicated',
        target_type: 'assessment_quiz',
        target_id: newQuizId,
        metadata: { sourceQuizId: parsedId.data, questionCount: copiedQuestions.length },
      });

      res.status(201).json({
        quiz: rowToQuizRecord(created as Record<string, unknown>, copiedQuestions, []),
      });
    }
  );

  /**
   * Deletes a quiz (trainer/admin only).
   */
  router.delete(
    '/quizzes/:quizId',
    requireWorkspaceRole(['super_admin', 'admin_trainer']),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      const client = req.supabaseUserClient;
      if (!workspaceUser || !client) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }
      const parsedId = uuidSchema.safeParse(req.params.quizId);
      if (!parsedId.success) {
        res.status(400).json({ error: 'Invalid quiz ID.', code: 'INVALID_QUIZ_ID' });
        return;
      }

      const { data, error } = await client
        .from('assessment_quizzes')
        .delete()
        .eq('id', parsedId.data)
        .eq('workspace_id', workspaceUser.workspaceId)
        .select('id');

      if (isMigrationMissingError(error)) {
        sendMigrationMissing(res);
        return;
      }
      if (!data || data.length === 0) {
        res.status(404).json({ error: 'Quiz not found or not permitted.', code: 'QUIZ_NOT_FOUND' });
        return;
      }

      await client.from('audit_events').insert({
        workspace_id: workspaceUser.workspaceId,
        actor_id: workspaceUser.userId,
        action: 'assessment.quiz_deleted',
        target_type: 'assessment_quiz',
        target_id: parsedId.data,
      });

      res.json({ deleted: true, id: parsedId.data });
    }
  );

  return router;
}
