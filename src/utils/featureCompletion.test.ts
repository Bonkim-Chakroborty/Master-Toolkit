import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {
  applyManualGrades,
  buildQuizResultsReport,
  calculateQuizMaxScore,
  evaluateAttemptEligibility,
  gradeQuizSubmission,
  projectResultForStudent,
  stripQuizAnswersForStudent,
  validateQuizForPublish,
  type QuizQuestionRecord,
  type QuizRecord,
} from './quizEngine.ts';
import { classifyArtifactError, filterAndSortArtifacts } from './artifactFilters.ts';
import { createApp } from '../../server/app.ts';

function makeSampleQuiz(): QuizRecord {
  const questions: QuizQuestionRecord[] = [
    {
      id: 'q1',
      type: 'mcq',
      category: 'SEO',
      difficulty: 'easy',
      prompt: 'Which HTML tag defines the main page title shown in browser tabs?',
      options: [
        { id: 'a', label: '<title>' },
        { id: 'b', label: '<header>' },
      ],
      correctAnswers: ['a'],
      explanation: 'The <title> element sets the document title.',
      rubric: '',
      marks: 4,
      negativeMarks: 1,
    },
    {
      id: 'q2',
      type: 'multi_select',
      category: 'SEO',
      difficulty: 'medium',
      prompt: 'Select core web vitals metrics.',
      options: [
        { id: 'lcp', label: 'LCP' },
        { id: 'inp', label: 'INP' },
        { id: 'ftp', label: 'FTP' },
      ],
      correctAnswers: ['lcp', 'inp'],
      explanation: 'LCP and INP are Core Web Vitals.',
      rubric: '',
      marks: 6,
      negativeMarks: 2,
    },
    {
      id: 'q3',
      type: 'true_false',
      category: 'Web',
      difficulty: 'easy',
      prompt: 'HTTPS encrypts traffic between browser and server.',
      options: [],
      correctAnswers: ['true'],
      explanation: 'TLS/HTTPS provides transport encryption.',
      rubric: '',
      marks: 2,
      negativeMarks: 0.5,
    },
    {
      id: 'q4',
      type: 'short_answer',
      category: 'SEO',
      difficulty: 'medium',
      prompt: 'Explain canonical URL in one sentence.',
      options: [],
      correctAnswers: [],
      explanation: 'A canonical URL specifies the preferred version of duplicate pages.',
      rubric: 'Mentions duplicate URL consolidation.',
      marks: 4,
      negativeMarks: 0,
    },
    {
      id: 'q5',
      type: 'long_answer',
      category: 'Strategy',
      difficulty: 'hard',
      prompt: 'Outline a 30-day technical SEO plan.',
      options: [],
      correctAnswers: [],
      explanation: '',
      rubric: 'Covers crawlability, speed, and indexing.',
      marks: 10,
      negativeMarks: 0,
    },
    {
      id: 'q6',
      type: 'practical',
      category: 'Files',
      difficulty: 'medium',
      prompt: 'Submit a clean folder taxonomy PDF.',
      options: [],
      correctAnswers: [],
      explanation: '',
      rubric: 'Zero missing files, clear naming.',
      marks: 4,
      negativeMarks: 0,
    },
  ];

  return {
    id: 'quiz-1',
    workspaceId: 'ws-1',
    title: 'Full Assessment',
    description: 'Covers all 6 question types',
    status: 'published',
    settings: {
      instructions: 'Answer all questions.',
      timeLimitMinutes: 45,
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2026-12-31T23:59:59.000Z',
      maxAttempts: 2,
      allowLateSubmissions: false,
      releaseResults: false,
      passPercent: 60,
      audienceLabel: 'Batch A',
      assignedUserIds: [],
    },
    questions,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('quizEngine domain logic', () => {
  it('calculates total marks across all 6 question types', () => {
    const quiz = makeSampleQuiz();
    assert.equal(calculateQuizMaxScore(quiz.questions), 30);
  });

  it('strips correct answers, explanations, and rubrics for students', () => {
    const quiz = makeSampleQuiz();
    const safe = stripQuizAnswersForStudent(quiz);
    for (const q of safe.questions) {
      assert.equal('correctAnswers' in q, false);
      assert.equal('explanation' in q, false);
      assert.equal('rubric' in q, false);
    }
    assert.deepEqual(safe.settings.assignedUserIds, []);
  });

  it('validates publish readiness properly', () => {
    const validQuiz = makeSampleQuiz();
    assert.deepEqual(validateQuizForPublish(validQuiz), []);

    const badQuiz = {
      ...validQuiz,
      title: 'Hi',
      settings: {
        ...validQuiz.settings,
        startsAt: '2026-12-01T00:00:00.000Z',
        endsAt: '2026-01-01T00:00:00.000Z',
      },
      questions: [
        { ...validQuiz.questions[0], correctAnswers: [] },
      ],
    };
    const errs = validateQuizForPublish(badQuiz);
    assert.ok(errs.length >= 3);
  });

  it('evaluates attempt eligibility for assignment, window, late policy, and attempt limit', () => {
    const quiz = makeSampleQuiz();
    assert.equal(
      evaluateAttemptEligibility({ quiz, existingAttempts: 0, isAssigned: false }).code,
      'NOT_ASSIGNED'
    );
    assert.equal(
      evaluateAttemptEligibility({
        quiz: { ...quiz, status: 'draft' },
        existingAttempts: 0,
        isAssigned: true,
      }).code,
      'NOT_PUBLISHED'
    );
    assert.equal(
      evaluateAttemptEligibility({
        quiz,
        existingAttempts: 0,
        isAssigned: true,
        now: new Date('2025-12-01T00:00:00.000Z'),
      }).code,
      'NOT_STARTED'
    );
    assert.equal(
      evaluateAttemptEligibility({
        quiz,
        existingAttempts: 0,
        isAssigned: true,
        now: new Date('2027-02-01T00:00:00.000Z'),
      }).code,
      'WINDOW_CLOSED'
    );
    const lateAllowed = evaluateAttemptEligibility({
      quiz: { ...quiz, settings: { ...quiz.settings, allowLateSubmissions: true } },
      existingAttempts: 0,
      isAssigned: true,
      now: new Date('2027-02-01T00:00:00.000Z'),
    });
    assert.equal(lateAllowed.allowed, true);
    assert.equal(lateAllowed.isLate, true);

    assert.equal(
      evaluateAttemptEligibility({
        quiz,
        existingAttempts: 2,
        isAssigned: true,
        now: new Date('2026-06-01T00:00:00.000Z'),
      }).code,
      'ATTEMPT_LIMIT_REACHED'
    );
  });

  it('auto-grades objective questions with negative marking and leaves unanswered as 0', () => {
    const quiz = makeSampleQuiz();
    const graded = gradeQuizSubmission(quiz, {
      q1: 'a', // +4
      q2: ['lcp', 'ftp'], // wrong -> -2
      // q3 unanswered -> 0
      q4: 'Preferred URL',
      q5: 'Full plan',
      q6: 'PDF uploaded',
    });
    assert.equal(graded.objectiveScore, 2);
    assert.equal(graded.maxScore, 30);
    assert.equal(graded.gradingStatus, 'pending_review');
    assert.equal(graded.passed, null);

    const q3 = graded.questionGrades.find((g) => g.questionId === 'q3');
    assert.equal(q3?.awardedMarks, 0);
  });

  it('clamps manual subjective grades and transitions status when all items reviewed', () => {
    const quiz = makeSampleQuiz();
    const initial = gradeQuizSubmission(quiz, {
      q1: 'a',
      q2: ['lcp', 'inp'],
      q3: 'true',
      q4: 'Canonical answer',
      q5: 'Plan',
      q6: 'File',
    });
    assert.equal(initial.objectiveScore, 12);

    const finalSub = applyManualGrades({
      quiz,
      submission: {
        id: 'sub-1',
        quizId: quiz.id,
        studentUserId: 'stu-1',
        attemptNumber: 1,
        answers: {},
        ...initial,
        isLate: false,
        overallFeedback: '',
        submittedAt: '2026-06-01T10:00:00.000Z',
      },
      scores: {
        q4: { score: 99, feedback: 'Clamped to max 4' },
        q5: { score: 8, feedback: 'Strong plan' },
        q6: { score: 4, feedback: 'Clean PDF' },
      },
      overallFeedback: 'Great work!',
    });

    assert.equal(finalSub.manualScore, 16); // 4 + 8 + 4
    assert.equal(finalSub.totalScore, 28);
    assert.equal(finalSub.gradingStatus, 'graded');
    assert.equal(finalSub.passed, true);
    assert.equal(finalSub.overallFeedback, 'Great work!');
  });

  it('hides scores and explanations from students until releaseResults is true', () => {
    const quiz = makeSampleQuiz();
    const graded = gradeQuizSubmission(quiz, { q1: 'a', q2: ['lcp', 'inp'], q3: 'true' });
    const sub = {
      id: 'sub-2',
      quizId: quiz.id,
      studentUserId: 'stu-1',
      attemptNumber: 1,
      answers: {},
      ...graded,
      isLate: false,
      overallFeedback: 'Well done',
      submittedAt: '2026-06-01T10:00:00.000Z',
    };

    const hidden = projectResultForStudent(quiz, sub);
    assert.equal(hidden.resultsReleased, false);
    assert.equal('totalScore' in hidden, false);
    assert.equal('explanations' in hidden, false);

    const released = projectResultForStudent(
      { ...quiz, settings: { ...quiz.settings, releaseResults: true } },
      sub
    );
    assert.equal(released.resultsReleased, true);
    assert.equal(released.totalScore, 12);
    assert.equal(released.explanations?.length, 6);
  });

  it('builds bilingual EN and BN quiz results reports', () => {
    const quiz = makeSampleQuiz();
    const sub = {
      id: 'sub-3',
      quizId: quiz.id,
      studentUserId: '12345678-abcd-0000-0000-000000000000',
      studentName: 'Amina',
      attemptNumber: 1,
      answers: {},
      questionGrades: [],
      objectiveScore: 10,
      manualScore: 10,
      totalScore: 20,
      maxScore: 30,
      percentage: 66.67,
      passed: true,
      gradingStatus: 'graded' as const,
      isLate: false,
      overallFeedback: '',
      submittedAt: '2026-06-01T10:00:00.000Z',
    };
    const en = buildQuizResultsReport(quiz, [sub], 'en');
    const bn = buildQuizResultsReport(quiz, [sub], 'bn');
    assert.match(en.title, /Results Report/);
    assert.match(bn.title, /ফলাফল রিপোর্ট/);
    assert.equal(en.sections[0].table?.rows.length, 1);
  });
});

describe('artifactFilters & error classification', () => {
  const sample = [
    { title: 'Zebra Report', tool_slug: 'export', artifact_type: 'client_report', updated_at: '2026-05-01T10:00:00Z' },
    { title: 'Alpha SEO Audit', tool_slug: 'seo-audit', artifact_type: 'seo_audit', updated_at: '2026-05-03T10:00:00Z' },
    { title: 'Beta Ad Copy', tool_slug: 'ai-story-ad-studio', artifact_type: 'ai_copy', updated_at: '2026-05-02T10:00:00Z' },
  ];

  it('filters by type and search query and sorts in all 4 orders', () => {
    assert.deepEqual(
      filterAndSortArtifacts(sample, { artifactType: 'all', query: '', sortOrder: 'newest' }).map((x) => x.title),
      ['Alpha SEO Audit', 'Beta Ad Copy', 'Zebra Report']
    );
    assert.deepEqual(
      filterAndSortArtifacts(sample, { artifactType: 'all', query: '', sortOrder: 'oldest' }).map((x) => x.title),
      ['Zebra Report', 'Beta Ad Copy', 'Alpha SEO Audit']
    );
    assert.deepEqual(
      filterAndSortArtifacts(sample, { artifactType: 'all', query: '', sortOrder: 'title_asc' }).map((x) => x.title),
      ['Alpha SEO Audit', 'Beta Ad Copy', 'Zebra Report']
    );
    assert.deepEqual(
      filterAndSortArtifacts(sample, { artifactType: 'all', query: '', sortOrder: 'title_desc' }).map((x) => x.title),
      ['Zebra Report', 'Beta Ad Copy', 'Alpha SEO Audit']
    );
    assert.equal(
      filterAndSortArtifacts(sample, { artifactType: 'seo_audit', query: 'alpha', sortOrder: 'newest' }).length,
      1
    );
  });

  it('classifies session_expired and network_error accurately', () => {
    assert.equal(classifyArtifactError({ code: 'PGRST301', message: 'JWT expired' }).errorCode, 'session_expired');
    assert.equal(classifyArtifactError({ message: 'Failed to fetch' }).errorCode, 'network_error');
    assert.equal(classifyArtifactError({ code: '42P01', message: 'relation does not exist' }).errorCode, 'migration_missing');
    assert.equal(classifyArtifactError({ code: '42501', message: 'permission denied' }).errorCode, 'forbidden');
  });
});

describe('Proposals 005 & 006 security hardening regression suite', () => {
  const proposal005Path = path.resolve(
    process.cwd(),
    'supabase/proposals/005_trainer_signoff_and_member_display_proposal.sql'
  );
  const proposal006Path = path.resolve(
    process.cwd(),
    'supabase/proposals/006_quiz_assessments_and_invitations_proposal.sql'
  );
  const assessmentRoutesPath = path.resolve(process.cwd(), 'server/routes/assessmentRoutes.ts');
  const workspaceRoutesPath = path.resolve(process.cwd(), 'server/routes/workspaceRoutes.ts');

  const sql005 = fs.readFileSync(proposal005Path, 'utf8');
  const sql006 = fs.readFileSync(proposal006Path, 'utf8');
  const assessmentRoutes = fs.readFileSync(assessmentRoutesPath, 'utf8');
  const workspaceRoutes = fs.readFileSync(workspaceRoutesPath, 'utf8');

  function extractPolicyBlock(sql: string, policyName: string): string {
    const start = sql.indexOf(`create policy "${policyName}"`);
    assert.ok(start >= 0, `Missing policy ${policyName}`);
    const end = sql.indexOf(';', start);
    return sql.slice(start, end + 1);
  }

  function extractFunctionBlock(sql: string, fnName: string): string {
    const start = sql.indexOf(`create or replace function public.${fnName}`);
    assert.ok(start >= 0, `Missing function ${fnName}`);
    const end = sql.indexOf('$$;', start);
    assert.ok(end > start, `Unterminated dollar-quoted body for ${fnName}`);
    return sql.slice(start, end + 3);
  }

  it('1 & 2. enforces assigned quiz visibility with qualified quiz_id and denies unassigned quizzes', () => {
    const selectPolicy = extractPolicyBlock(sql006, 'quizzes_select_assigned_student');
    assert.match(selectPolicy, /aa\.quiz_id\s*=\s*assessment_quizzes\.id/i);
    assert.ok(!/aa\.quiz_id\s*=\s*id\b/i.test(selectPolicy), 'Ambiguous aa.quiz_id = id must not exist');
    assert.match(selectPolicy, /assessment_quizzes\.status\s*=\s*'published'/i);
    assert.match(selectPolicy, /assessment_quizzes\.starts_at\s*<=\s*now\(\)/i);
    assert.match(selectPolicy, /assessment_quizzes\.allow_late_submissions\s*=\s*true/i);
    assert.match(selectPolicy, /exists\s*\(\s*select 1\s+from public\.assessment_assignments aa/i);

    const submitFn = extractFunctionBlock(sql006, 'submit_student_quiz_attempt');
    assert.match(submitFn, /if not v_is_assigned then/i);
    const questionsFn = extractFunctionBlock(sql006, 'get_student_quiz_questions');
    assert.match(questionsFn, /from public\.assessment_assignments aa/i);
    assert.ok(!/correct_answers/i.test(questionsFn), 'Student question RPC must omit correct_answers');
    assert.ok(!/\bexplanation\b/i.test(questionsFn), 'Student question RPC must omit explanation');
    assert.ok(!/\brubric\b/i.test(questionsFn), 'Student question RPC must omit rubric');
  });

  it('3 & 4. protects unreleased student results and exposes scores/explanations only when released', () => {
    const mySubsFn = extractFunctionBlock(sql006, 'get_my_quiz_submissions');
    assert.match(mySubsFn, /case when z\.release_results then s\.total_score else null end/i);
    assert.match(mySubsFn, /case when z\.release_results then s\.max_score else null end/i);
    assert.match(mySubsFn, /case when z\.release_results then s\.percentage else null end/i);
    assert.match(mySubsFn, /case when z\.release_results then s\.passed else null end/i);
    assert.match(mySubsFn, /case when z\.release_results then s\.overall_feedback else null end/i);
    assert.match(mySubsFn, /when z\.release_results then coalesce\(/i);
    assert.match(mySubsFn, /else '\[\]'::jsonb/i);

    const submitFn = extractFunctionBlock(sql006, 'submit_student_quiz_attempt');
    assert.match(submitFn, /case when v_quiz\.release_results then v_inserted\.total_score else null end/i);
    assert.match(submitFn, /case when v_quiz\.release_results then v_inserted\.passed else null end/i);
  });

  it('5 & 6. revokes direct assessment_submissions access and prevents forged student scores', () => {
    assert.match(
      sql006,
      /revoke all on table public\.assessment_submissions from anon, public, authenticated/i
    );
    assert.ok(!/grant\s+(select|insert|update|delete|all)[^;]*public\.assessment_submissions/i.test(sql006));
    assert.ok(!/create policy "submissions_select_own_or_trainer"/i.test(sql006));
    assert.ok(!/create policy "submissions_insert_own"/i.test(sql006));

    const trainerSelectPolicy = extractPolicyBlock(sql006, 'submissions_select_trainer_only');
    assert.match(trainerSelectPolicy, /has_workspace_role/i);
    assert.match(trainerSelectPolicy, /'super_admin',\s*'admin_trainer'/i);

    const submitFn = extractFunctionBlock(sql006, 'submit_student_quiz_attempt');
    assert.match(submitFn, /'pending_review'/i);
    assert.match(submitFn, /\(\s*target_quiz_id uuid,\s*submitted_answers jsonb\s*\)/i);
    assert.ok(
      !/total_score\s+numeric[^)]*\)\s*returns/i.test(submitFn),
      'submit_student_quiz_attempt must not accept client-supplied scores'
    );

    // Ensure Express route no longer queries assessment_submissions directly
    assert.ok(
      !/\.from\(\s*['"]assessment_submissions['"]\s*\)/.test(assessmentRoutes),
      'assessmentRoutes must use hardened RPCs instead of direct assessment_submissions queries'
    );
    for (const rpc of [
      'get_my_quiz_submissions',
      'submit_student_quiz_attempt',
      'get_trainer_quiz_submissions',
      'get_trainer_quiz_submission_by_id',
      'save_trainer_submission_grade',
    ]) {
      assert.ok(assessmentRoutes.includes(rpc), `assessmentRoutes should invoke RPC ${rpc}`);
    }
  });

  it('7 & 8. enforces advisory-locked attempt limits, deadlines, and late submission policy in SQL', () => {
    const submitFn = extractFunctionBlock(sql006, 'submit_student_quiz_attempt');
    assert.match(submitFn, /pg_advisory_xact_lock/i);
    assert.match(submitFn, /v_next_attempt > v_quiz\.max_attempts/i);
    assert.match(submitFn, /now\(\) < v_quiz\.starts_at/i);
    assert.match(submitFn, /now\(\) > v_quiz\.ends_at/i);
    assert.match(submitFn, /if not v_quiz\.allow_late_submissions then/i);
    assert.match(submitFn, /v_is_late := true/i);
  });

  it('9 & 10. restricts admin_trainer invitations and prohibits super_admin invitations at DB and API layers', () => {
    const insertPolicy = extractPolicyBlock(sql006, 'invitations_insert_role_scoped');
    const updatePolicy = extractPolicyBlock(sql006, 'invitations_update_role_scoped');

    assert.match(insertPolicy, /array\['super_admin'\][\s\S]*?'team_member', 'student_viewer', 'admin_trainer'/i);
    assert.match(insertPolicy, /array\['admin_trainer'\][\s\S]*?intended_role in \('team_member', 'student_viewer'\)/i);
    assert.match(updatePolicy, /array\['admin_trainer'\][\s\S]*?intended_role in \('team_member', 'student_viewer'\)/i);
    assert.match(sql006, /grant update \(status\) on table public\.workspace_invitations to authenticated/i);

    assert.match(sql006, /intended_role in \('team_member', 'student_viewer', 'admin_trainer'\)/i);
    const inviteTrigger = extractFunctionBlock(sql006, 'protect_and_timestamp_workspace_invitation');
    assert.match(inviteTrigger, /Invitations can never grant super_admin/i);
    assert.match(workspaceRoutes, /intendedRole:\s*z\.enum\(\['team_member',\s*'student_viewer',\s*'admin_trainer'\]\)/);
  });

  it('11. prevents duplicate NULL (all-learners) and duplicate student assignments via partial unique indexes', () => {
    assert.match(
      sql006,
      /drop constraint if exists assessment_assignments_quiz_id_student_user_id_key/i
    );
    assert.match(
      sql006,
      /create unique index if not exists idx_assessment_assignments_quiz_student[\s\S]*?where student_user_id is not null/i
    );
    assert.match(
      sql006,
      /create unique index if not exists idx_assessment_assignments_quiz_all_learners[\s\S]*?where student_user_id is null/i
    );
  });

  it('12. blocks cross-workspace access and workspace_id mutation across Proposals 005 and 006', () => {
    for (const table of [
      'assessment_quizzes',
      'assessment_questions',
      'assessment_assignments',
      'assessment_submissions',
      'workspace_invitations',
    ]) {
      assert.match(sql006, new RegExp(`alter table public\\.${table} enable row level security`, 'i'));
      assert.match(sql006, new RegExp(`revoke all on table public\\.${table} from anon`, 'i'));
    }

    assert.match(sql005, /alter table public\.training_syllabus_signoffs enable row level security/i);
    assert.match(sql005, /revoke all on table public\.training_syllabus_signoffs from anon, public, authenticated/i);
    assert.match(sql005, /where auth\.uid\(\) is not null/i);

    for (const [sql, fnName] of [
      [sql005, 'protect_and_timestamp_syllabus_signoff'],
      [sql006, 'protect_and_timestamp_assessment_quiz'],
      [sql006, 'protect_and_timestamp_assessment_question'],
      [sql006, 'protect_and_timestamp_assessment_submission'],
      [sql006, 'protect_and_timestamp_workspace_invitation'],
    ] as const) {
      const fn = extractFunctionBlock(sql, fnName);
      assert.match(fn, /workspace_id is distinct from old\.workspace_id/i);
    }

    assert.match(extractFunctionBlock(sql006, 'submit_student_quiz_attempt'), /is_workspace_member\(v_quiz\.workspace_id\)/i);
    assert.match(extractFunctionBlock(sql006, 'get_my_quiz_submissions'), /is_workspace_member\(z\.workspace_id\)/i);
    assert.match(extractFunctionBlock(sql006, 'get_trainer_quiz_submissions'), /has_workspace_role/i);
    assert.match(extractFunctionBlock(sql006, 'get_trainer_quiz_submission_by_id'), /has_workspace_role/i);
    assert.match(extractFunctionBlock(sql006, 'save_trainer_submission_grade'), /has_workspace_role/i);
  });

  it('13 & 14. enforces trainer-only sign-offs, updated_at/reviewed_at triggers, column-level grants, and backend payload hygiene', () => {
    assert.match(sql005, /grant update \(status, trainer_note\) on table public\.training_syllabus_signoffs to authenticated/i);
    for (const policy of [
      'syllabus_signoffs_insert_trainer',
      'syllabus_signoffs_update_trainer',
      'syllabus_signoffs_delete_trainer',
    ]) {
      const block = extractPolicyBlock(sql005, policy);
      assert.match(block, /'super_admin',\s*'admin_trainer'/i);
    }

    const signoffTrigger = extractFunctionBlock(sql005, 'protect_and_timestamp_syllabus_signoff');
    assert.match(signoffTrigger, /new\.reviewed_by := auth\.uid\(\)/i);
    assert.match(signoffTrigger, /new\.reviewed_at := now\(\)/i);
    assert.match(signoffTrigger, /learner_id is distinct from old\.learner_id/i);
    assert.match(signoffTrigger, /module_id is distinct from old\.module_id/i);

    for (const [sql, triggerName] of [
      [sql005, 'trg_training_syllabus_signoffs_before_write'],
      [sql006, 'trg_assessment_quizzes_before_write'],
      [sql006, 'trg_assessment_questions_before_write'],
      [sql006, 'trg_assessment_submissions_before_write'],
      [sql006, 'trg_workspace_invitations_before_write'],
    ] as const) {
      assert.match(sql, new RegExp(`create trigger ${triggerName}`, 'i'));
    }

    // Backend routes must not write trigger-managed/restricted columns on UPDATE/upsert
    assert.ok(
      !/\.update\(\{\s*status:\s*bodyParsed\.data\.status,\s*updated_at/i.test(workspaceRoutes),
      'PATCH /invitations must omit updated_at to comply with column-level UPDATE (status) grant'
    );
    assert.ok(
      !/training_syllabus_signoffs['"]\)\s*\.upsert\(/i.test(workspaceRoutes),
      'POST /signoffs must use select-then-update/insert to comply with column-level UPDATE grant'
    );
    assert.ok(
      !/updated_at:\s*new Date\(\)\.toISOString\(\)/.test(assessmentRoutes),
      'assessmentRoutes PATCH /quizzes must omit trigger-managed updated_at'
    );
  });

  it('checks static SQL hygiene: balanced dollar-quotes, required indexes, zero secrets or destructive statements', () => {
    for (const [label, sql] of [
      ['005', sql005],
      ['006', sql006],
    ] as const) {
      const dollarCount = (sql.match(/\$\$/g) ?? []).length;
      assert.equal(dollarCount % 2, 0, `Proposal ${label} must have balanced $$ delimiters`);
      assert.ok(!/service_role|SUPABASE_SERVICE_ROLE_KEY|AIza/i.test(sql), `Proposal ${label} must not reference secrets`);
      assert.ok(!/\b(drop table|truncate table|delete from)\b/i.test(sql), `Proposal ${label} must remain additive`);
    }
    assert.match(sql005, /idx_training_syllabus_signoffs_workspace_reviewed/i);
    assert.match(sql006, /idx_assessment_submissions_workspace_student/i);
    assert.match(sql006, /idx_assessment_assignments_workspace_student/i);
  });
});

describe('Protected Express endpoints', () => {
  async function requestJson(server: http.Server, method: string, urlPath: string) {
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Server address missing');
    const res = await fetch(`http://127.0.0.1:${addr.port}${urlPath}`, { method });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  }

  it('rejects unauthenticated access to assessments, invitations, signoffs, and audit events while serving read-only Proposal 006', async () => {
    const app = createApp();
    const server = await new Promise<http.Server>((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });

    try {
      for (const [method, endpoint] of [
        ['GET', '/api/assessments/quizzes'],
        ['POST', '/api/assessments/quizzes'],
        ['GET', '/api/workspace/invitations'],
        ['POST', '/api/workspace/invitations'],
        ['GET', '/api/workspace/signoffs'],
        ['POST', '/api/workspace/signoffs'],
        ['GET', '/api/workspace/audit-events'],
      ] as const) {
        const res = await requestJson(server, method, endpoint);
        assert.ok(
          res.status === 401 || res.status === 503,
          `${method} ${endpoint} should reject unauthenticated access (got ${res.status})`
        );
      }

      const proposalRes = await requestJson(server, 'GET', '/api/migrations/assessments-proposal');
      assert.equal(proposalRes.status, 200);
      assert.equal(proposalRes.body.filename, '006_quiz_assessments_and_invitations_proposal.sql');
      assert.match(String(proposalRes.body.sql), /assessment_quizzes/);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
