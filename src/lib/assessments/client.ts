import { getActiveSessionAccessToken } from '../supabase/artifacts';
import {
  buildWorkspaceHeaders,
  getActiveWorkspaceId,
  isWorkspaceForbiddenResponse,
  notifyWorkspaceForbidden,
} from '../workspace/activeWorkspace';
import type {
  AnswerValue,
  QuizQuestionRecord,
  QuizRecord,
  QuizSettings,
  QuizStatus,
  QuizSubmissionRecord,
  SanitizedQuizQuestion,
} from '../../utils/quizEngine';

export interface AssessmentApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  errors?: string[];
  code?: string;
  proposalFile?: string;
}

export interface QuizSavePayload {
  title: string;
  description: string;
  status: QuizStatus;
  settings: QuizSettings;
  questions: QuizQuestionRecord[];
}

export interface StudentQuizSummary extends Omit<QuizRecord, 'questions'> {
  questions: SanitizedQuizQuestion[];
  attemptCount?: number;
}

export interface StudentResultProjection {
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
}

async function callAssessmentApi<T>(
  path: string,
  init: RequestInit = {}
): Promise<AssessmentApiResult<T>> {
  const token = await getActiveSessionAccessToken();
  if (!token) {
    return { ok: false, error: 'Sign in required.', code: 'AUTH_REQUIRED' };
  }
  try {
    const activeWorkspaceId = getActiveWorkspaceId();
    const res = await fetch(path, {
      ...init,
      headers: buildWorkspaceHeaders(token, activeWorkspaceId, init.headers),
    });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const code = typeof body.code === 'string' ? body.code : undefined;
      const error = typeof body.error === 'string' ? body.error : `Request failed (${res.status}).`;
      if (isWorkspaceForbiddenResponse(res.status, code)) {
        notifyWorkspaceForbidden({ code, message: error, workspaceId: activeWorkspaceId });
      }
      return {
        ok: false,
        error,
        errors: Array.isArray(body.errors)
          ? body.errors.filter((x): x is string => typeof x === 'string')
          : undefined,
        code,
        proposalFile: typeof body.proposalFile === 'string' ? body.proposalFile : undefined,
      };
    }
    return { ok: true, data: body as unknown as T };
  } catch {
    return { ok: false, error: 'Network error while reaching assessment server.', code: 'NETWORK_ERROR' };
  }
}

export async function listAssessmentQuizzes(): Promise<
  AssessmentApiResult<{ mode: 'trainer' | 'student'; quizzes: QuizRecord[] | StudentQuizSummary[] }>
> {
  return callAssessmentApi('/api/assessments/quizzes', { method: 'GET' });
}

export async function createAssessmentQuiz(
  payload: QuizSavePayload
): Promise<AssessmentApiResult<{ quiz: QuizRecord }>> {
  return callAssessmentApi('/api/assessments/quizzes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAssessmentQuiz(
  quizId: string,
  payload: QuizSavePayload
): Promise<AssessmentApiResult<{ quiz: QuizRecord }>> {
  return callAssessmentApi(`/api/assessments/quizzes/${encodeURIComponent(quizId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function duplicateAssessmentQuiz(
  quizId: string
): Promise<AssessmentApiResult<{ quiz: QuizRecord }>> {
  return callAssessmentApi(`/api/assessments/quizzes/${encodeURIComponent(quizId)}/duplicate`, {
    method: 'POST',
  });
}

export async function deleteAssessmentQuiz(
  quizId: string
): Promise<AssessmentApiResult<{ deleted: boolean; id: string }>> {
  return callAssessmentApi(`/api/assessments/quizzes/${encodeURIComponent(quizId)}`, {
    method: 'DELETE',
  });
}

export async function getStudentQuizTake(quizId: string): Promise<
  AssessmentApiResult<{
    quiz: StudentQuizSummary;
    eligibility: { allowed: boolean; isLate: boolean; code?: string; message?: string };
    attemptCount: number;
  }>
> {
  return callAssessmentApi(`/api/assessments/quizzes/${encodeURIComponent(quizId)}/take`, {
    method: 'GET',
  });
}

export async function submitQuizAttempt(
  quizId: string,
  answers: Record<string, AnswerValue>
): Promise<AssessmentApiResult<{ result: StudentResultProjection }>> {
  return callAssessmentApi(`/api/assessments/quizzes/${encodeURIComponent(quizId)}/submissions`, {
    method: 'POST',
    body: JSON.stringify({ answers }),
  });
}

export async function listQuizSubmissions(quizId: string): Promise<
  AssessmentApiResult<{ submissions: QuizSubmissionRecord[] | StudentResultProjection[] }>
> {
  return callAssessmentApi(`/api/assessments/quizzes/${encodeURIComponent(quizId)}/submissions`, {
    method: 'GET',
  });
}

export async function gradeQuizSubmissionApi(
  submissionId: string,
  input: {
    scores: Record<string, { score: number; feedback?: string }>;
    overallFeedback?: string;
  }
): Promise<AssessmentApiResult<{ submission: QuizSubmissionRecord }>> {
  return callAssessmentApi(`/api/assessments/submissions/${encodeURIComponent(submissionId)}/grade`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}
