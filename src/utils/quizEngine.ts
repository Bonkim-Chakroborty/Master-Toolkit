import type { StructuredReport } from './exportEngine.ts';

export type QuizQuestionType =
  | 'mcq'
  | 'multi_select'
  | 'true_false'
  | 'short_answer'
  | 'long_answer'
  | 'practical';

export type QuizStatus = 'draft' | 'published' | 'closed' | 'archived';

export type QuizDifficulty = 'easy' | 'medium' | 'hard';

export interface QuizOption {
  id: string;
  label: string;
}

export interface QuizQuestionRecord {
  id: string;
  type: QuizQuestionType;
  category: string;
  difficulty: QuizDifficulty;
  prompt: string;
  options: QuizOption[];
  correctAnswers: string[];
  explanation: string;
  rubric: string;
  marks: number;
  negativeMarks: number;
}

export interface SanitizedQuizQuestion {
  id: string;
  type: QuizQuestionType;
  category: string;
  difficulty: QuizDifficulty;
  prompt: string;
  options: QuizOption[];
  marks: number;
  negativeMarks: number;
}

export interface QuizSettings {
  instructions: string;
  timeLimitMinutes: number | null;
  startsAt: string | null;
  endsAt: string | null;
  maxAttempts: number;
  allowLateSubmissions: boolean;
  releaseResults: boolean;
  passPercent: number;
  audienceLabel: string;
  assignedUserIds: string[];
}

export interface QuizRecord {
  id: string;
  workspaceId?: string;
  title: string;
  description: string;
  status: QuizStatus;
  settings: QuizSettings;
  questions: QuizQuestionRecord[];
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export type AnswerValue = string | string[];

export interface QuestionGradeDetail {
  questionId: string;
  type: QuizQuestionType;
  response: AnswerValue;
  isObjective: boolean;
  autoGraded: boolean;
  isCorrect: boolean | null;
  maxMarks: number;
  awardedMarks: number;
  manualScore: number | null;
  feedback: string;
  requiresManualReview: boolean;
}

export interface QuizSubmissionRecord {
  id: string;
  quizId: string;
  studentUserId: string;
  studentName?: string | null;
  attemptNumber: number;
  answers: Record<string, AnswerValue>;
  questionGrades: QuestionGradeDetail[];
  objectiveScore: number;
  manualScore: number;
  totalScore: number;
  maxScore: number;
  percentage: number;
  passed: boolean | null;
  gradingStatus: 'auto_graded' | 'pending_review' | 'graded';
  isLate: boolean;
  overallFeedback: string;
  submittedAt: string;
  gradedAt?: string | null;
  gradedBy?: string | null;
}

const OBJECTIVE_TYPES = new Set<QuizQuestionType>(['mcq', 'multi_select', 'true_false']);

export function isObjectiveQuestionType(type: QuizQuestionType): boolean {
  return OBJECTIVE_TYPES.has(type);
}

export function calculateQuizMaxScore(questions: readonly Pick<QuizQuestionRecord, 'marks'>[]): number {
  return round2(
    questions.reduce((sum, q) => sum + (Number.isFinite(q.marks) && q.marks > 0 ? q.marks : 0), 0)
  );
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function normalizeAnswerList(value: AnswerValue | undefined): string[] {
  if (Array.isArray(value)) {
    return Array.from(new Set(value.map((v) => String(v).trim()).filter(Boolean))).sort();
  }
  if (typeof value === 'string' && value.trim()) {
    return [value.trim()];
  }
  return [];
}

/**
 * Strips correctAnswers, explanation, and teacher rubric before sending
 * a quiz to a student prior to permitted result release.
 */
export function stripQuizAnswersForStudent(
  quiz: QuizRecord
): Omit<QuizRecord, 'questions'> & { questions: SanitizedQuizQuestion[] } {
  return {
    id: quiz.id,
    workspaceId: quiz.workspaceId,
    title: quiz.title,
    description: quiz.description,
    status: quiz.status,
    settings: {
      ...quiz.settings,
      assignedUserIds: [],
    },
    questions: quiz.questions.map((q) => ({
      id: q.id,
      type: q.type,
      category: q.category,
      difficulty: q.difficulty,
      prompt: q.prompt,
      options: q.options.map((o) => ({ id: o.id, label: o.label })),
      marks: q.marks,
      negativeMarks: q.negativeMarks,
    })),
    createdAt: quiz.createdAt,
    updatedAt: quiz.updatedAt,
  };
}

export function validateQuizForPublish(quiz: Pick<QuizRecord, 'title' | 'questions' | 'settings'>): string[] {
  const errors: string[] = [];
  if (quiz.title.trim().length < 3) {
    errors.push('Quiz title must be at least 3 characters.');
  }
  if (quiz.questions.length === 0) {
    errors.push('Add at least one question before publishing.');
  }
  if (
    quiz.settings.startsAt &&
    quiz.settings.endsAt &&
    new Date(quiz.settings.endsAt).getTime() <= new Date(quiz.settings.startsAt).getTime()
  ) {
    errors.push('End date must be after start date.');
  }
  if (quiz.settings.maxAttempts < 1 || quiz.settings.maxAttempts > 20) {
    errors.push('Attempt limit must be between 1 and 20.');
  }
  quiz.questions.forEach((q, idx) => {
    const label = `Question ${idx + 1}`;
    if (q.prompt.trim().length < 3) {
      errors.push(`${label}: prompt is required.`);
    }
    if (!Number.isFinite(q.marks) || q.marks <= 0) {
      errors.push(`${label}: marks must be greater than 0.`);
    }
    if (q.negativeMarks < 0 || q.negativeMarks > q.marks) {
      errors.push(`${label}: negative marks must be between 0 and question marks.`);
    }
    if ((q.type === 'mcq' || q.type === 'multi_select') && q.options.length < 2) {
      errors.push(`${label}: provide at least 2 options.`);
    }
    if (q.type === 'mcq' && q.correctAnswers.length !== 1) {
      errors.push(`${label}: select exactly 1 correct option.`);
    }
    if (q.type === 'multi_select' && q.correctAnswers.length < 1) {
      errors.push(`${label}: select at least 1 correct option.`);
    }
    if (
      q.type === 'true_false' &&
      (q.correctAnswers.length !== 1 || !['true', 'false'].includes(q.correctAnswers[0].toLowerCase()))
    ) {
      errors.push(`${label}: choose True or False as the correct answer.`);
    }
  });
  return errors;
}

export function evaluateAttemptEligibility(input: {
  quiz: Pick<QuizRecord, 'status' | 'settings'>;
  existingAttempts: number;
  now?: Date;
  isAssigned: boolean;
}): {
  allowed: boolean;
  isLate: boolean;
  code?: 'NOT_ASSIGNED' | 'NOT_PUBLISHED' | 'NOT_STARTED' | 'WINDOW_CLOSED' | 'ATTEMPT_LIMIT_REACHED';
  message?: string;
} {
  const nowMs = (input.now ?? new Date()).getTime();
  if (!input.isAssigned) {
    return {
      allowed: false,
      isLate: false,
      code: 'NOT_ASSIGNED',
      message: 'This quiz is not assigned to your account.',
    };
  }
  if (input.quiz.status !== 'published') {
    return {
      allowed: false,
      isLate: false,
      code: 'NOT_PUBLISHED',
      message: 'This quiz is not currently open for submissions.',
    };
  }
  if (input.quiz.settings.startsAt) {
    const startMs = new Date(input.quiz.settings.startsAt).getTime();
    if (Number.isFinite(startMs) && nowMs < startMs) {
      return {
        allowed: false,
        isLate: false,
        code: 'NOT_STARTED',
        message: 'This quiz has not opened yet.',
      };
    }
  }
  let isLate = false;
  if (input.quiz.settings.endsAt) {
    const endMs = new Date(input.quiz.settings.endsAt).getTime();
    if (Number.isFinite(endMs) && nowMs > endMs) {
      if (!input.quiz.settings.allowLateSubmissions) {
        return {
          allowed: false,
          isLate: true,
          code: 'WINDOW_CLOSED',
          message: 'The deadline for this quiz has passed and late submissions are disabled.',
        };
      }
      isLate = true;
    }
  }
  if (input.existingAttempts >= input.quiz.settings.maxAttempts) {
    return {
      allowed: false,
      isLate,
      code: 'ATTEMPT_LIMIT_REACHED',
      message: `Maximum attempt limit (${input.quiz.settings.maxAttempts}) reached.`,
    };
  }
  return { allowed: true, isLate };
}

export function gradeQuizSubmission(
  quiz: Pick<QuizRecord, 'questions' | 'settings'>,
  answers: Record<string, AnswerValue>
): {
  questionGrades: QuestionGradeDetail[];
  objectiveScore: number;
  manualScore: number;
  totalScore: number;
  maxScore: number;
  percentage: number;
  passed: boolean | null;
  gradingStatus: QuizSubmissionRecord['gradingStatus'];
} {
  let objectiveScore = 0;
  let requiresAnyManual = false;
  const maxScore = calculateQuizMaxScore(quiz.questions);

  const questionGrades: QuestionGradeDetail[] = quiz.questions.map((q) => {
    const rawResponse = answers[q.id] ?? '';
    const isObjective = isObjectiveQuestionType(q.type);

    if (!isObjective) {
      requiresAnyManual = true;
      return {
        questionId: q.id,
        type: q.type,
        response: rawResponse,
        isObjective: false,
        autoGraded: false,
        isCorrect: null,
        maxMarks: q.marks,
        awardedMarks: 0,
        manualScore: null,
        feedback: '',
        requiresManualReview: true,
      };
    }

    const expected = normalizeAnswerList(q.correctAnswers).map((v) => v.toLowerCase());
    const provided = normalizeAnswerList(rawResponse).map((v) => v.toLowerCase());
    const unanswered = provided.length === 0;
    const isCorrect =
      !unanswered &&
      expected.length === provided.length &&
      expected.every((v, idx) => v === provided[idx]);

    const awardedMarks = unanswered
      ? 0
      : isCorrect
        ? q.marks
        : q.negativeMarks > 0
          ? -q.negativeMarks
          : 0;

    objectiveScore += awardedMarks;

    return {
      questionId: q.id,
      type: q.type,
      response: rawResponse,
      isObjective: true,
      autoGraded: true,
      isCorrect: unanswered ? false : isCorrect,
      maxMarks: q.marks,
      awardedMarks: round2(awardedMarks),
      manualScore: null,
      feedback: '',
      requiresManualReview: false,
    };
  });

  const clampedObjective = round2(Math.max(0, objectiveScore));
  const totalScore = clampedObjective;
  const percentage = maxScore > 0 ? round2((totalScore / maxScore) * 100) : 0;
  const gradingStatus = requiresAnyManual ? 'pending_review' : 'auto_graded';
  const passed = requiresAnyManual ? null : percentage >= quiz.settings.passPercent;

  return {
    questionGrades,
    objectiveScore: clampedObjective,
    manualScore: 0,
    totalScore,
    maxScore,
    percentage,
    passed,
    gradingStatus,
  };
}

export function applyManualGrades(input: {
  quiz: Pick<QuizRecord, 'questions' | 'settings'>;
  submission: QuizSubmissionRecord;
  scores: Record<string, { score: number; feedback?: string }>;
  overallFeedback?: string;
}): QuizSubmissionRecord {
  let objectiveSum = 0;
  let manualSum = 0;
  let anyPending = false;
  const maxScore = calculateQuizMaxScore(input.quiz.questions);

  const updatedGrades = input.submission.questionGrades.map((g) => {
    if (g.isObjective) {
      objectiveSum += g.awardedMarks;
      const overrideFeedback = input.scores[g.questionId]?.feedback;
      return typeof overrideFeedback === 'string' ? { ...g, feedback: overrideFeedback } : g;
    }

    const patch = input.scores[g.questionId];
    if (patch && Number.isFinite(patch.score)) {
      const clamped = round2(Math.max(0, Math.min(g.maxMarks, patch.score)));
      manualSum += clamped;
      return {
        ...g,
        manualScore: clamped,
        awardedMarks: clamped,
        feedback: typeof patch.feedback === 'string' ? patch.feedback : g.feedback,
        requiresManualReview: false,
      };
    }

    if (g.manualScore !== null && Number.isFinite(g.manualScore)) {
      manualSum += g.manualScore;
      return g;
    }

    anyPending = true;
    return g;
  });

  const clampedObjective = round2(Math.max(0, objectiveSum));
  const clampedManual = round2(Math.max(0, manualSum));
  const totalScore = round2(Math.max(0, Math.min(maxScore, clampedObjective + clampedManual)));
  const percentage = maxScore > 0 ? round2((totalScore / maxScore) * 100) : 0;

  return {
    ...input.submission,
    questionGrades: updatedGrades,
    objectiveScore: clampedObjective,
    manualScore: clampedManual,
    totalScore,
    maxScore,
    percentage,
    gradingStatus: anyPending ? 'pending_review' : 'graded',
    passed: anyPending ? null : percentage >= input.quiz.settings.passPercent,
    overallFeedback:
      typeof input.overallFeedback === 'string'
        ? input.overallFeedback.trim().slice(0, 2000)
        : input.submission.overallFeedback,
    gradedAt: new Date().toISOString(),
  };
}

/**
 * Projects a submission for student display, hiding answer keys and explanations
 * whenever releaseResults is false.
 */
export function projectResultForStudent(
  quiz: QuizRecord,
  submission: QuizSubmissionRecord
): {
  resultsReleased: boolean;
  submissionId: string;
  attemptNumber: number;
  submittedAt: string;
  isLate: boolean;
  gradingStatus: QuizSubmissionRecord['gradingStatus'];
  totalScore?: number;
  maxScore?: number;
  percentage?: number;
  passed?: boolean | null;
  overallFeedback?: string;
  explanations?: Array<{
    questionId: string;
    prompt: string;
    awardedMarks: number;
    maxMarks: number;
    correctAnswers: string[];
    explanation: string;
    feedback: string;
  }>;
} {
  if (!quiz.settings.releaseResults) {
    return {
      resultsReleased: false,
      submissionId: submission.id,
      attemptNumber: submission.attemptNumber,
      submittedAt: submission.submittedAt,
      isLate: submission.isLate,
      gradingStatus: submission.gradingStatus,
    };
  }

  const questionMap = new Map(quiz.questions.map((q) => [q.id, q]));
  return {
    resultsReleased: true,
    submissionId: submission.id,
    attemptNumber: submission.attemptNumber,
    submittedAt: submission.submittedAt,
    isLate: submission.isLate,
    gradingStatus: submission.gradingStatus,
    totalScore: submission.totalScore,
    maxScore: submission.maxScore,
    percentage: submission.percentage,
    passed: submission.passed,
    overallFeedback: submission.overallFeedback,
    explanations: submission.questionGrades.map((g) => {
      const q = questionMap.get(g.questionId);
      return {
        questionId: g.questionId,
        prompt: q?.prompt ?? '',
        awardedMarks: g.awardedMarks,
        maxMarks: g.maxMarks,
        correctAnswers: q?.correctAnswers ?? [],
        explanation: q?.explanation ?? '',
        feedback: g.feedback,
      };
    }),
  };
}

export function buildQuizResultsReport(
  quiz: Pick<QuizRecord, 'title' | 'settings'>,
  submissions: readonly QuizSubmissionRecord[],
  locale: 'en' | 'bn' = 'en'
): StructuredReport {
  const isBn = locale === 'bn';
  const avgPercent =
    submissions.length > 0
      ? round2(submissions.reduce((sum, s) => sum + s.percentage, 0) / submissions.length)
      : 0;
  return {
    title: isBn ? `${quiz.title} — ফলাফল রিপোর্ট` : `${quiz.title} — Results Report`,
    generatedAt: new Date().toISOString().slice(0, 10),
    locale,
    executiveSummary: isBn
      ? `মোট জমা: ${submissions.length} | গড় স্কোর: ${avgPercent}% | পাসের হার সীমা: ${quiz.settings.passPercent}%`
      : `Total submissions: ${submissions.length} | Average score: ${avgPercent}% | Pass mark: ${quiz.settings.passPercent}%`,
    sections: [
      {
        heading: isBn ? 'শিক্ষার্থীদের ফলাফল' : 'Student Submissions',
        table: {
          headers: isBn
            ? ['শিক্ষার্থী', 'চেষ্টা', 'অবস্থা', 'নম্বর', 'শতকরা', 'বিলম্বিত', 'জমার সময়']
            : ['Student', 'Attempt', 'Status', 'Score', 'Percent', 'Late', 'Submitted'],
          rows: submissions.map((s) => [
            s.studentName || s.studentUserId.slice(0, 8),
            String(s.attemptNumber),
            s.gradingStatus,
            `${s.totalScore} / ${s.maxScore}`,
            `${s.percentage}%`,
            s.isLate ? (isBn ? 'হ্যাঁ' : 'Yes') : isBn ? 'না' : 'No',
            s.submittedAt.slice(0, 16).replace('T', ' '),
          ]),
        },
      },
    ],
  };
}
