import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  CheckCircle2,
  ClipboardList,
  Cloud,
  Copy,
  Eye,
  FileDown,
  FileSpreadsheet,
  HardDrive,
  Info,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  saveWorkspaceArtifact,
  updateWorkspaceArtifact,
  type WorkspaceArtifactRow,
} from '../../lib/supabase/artifacts';
import type { Json } from '../../lib/supabase/types';
import {
  createAssessmentQuiz,
  deleteAssessmentQuiz,
  duplicateAssessmentQuiz,
  getStudentQuizTake,
  gradeQuizSubmissionApi,
  listAssessmentQuizzes,
  listQuizSubmissions,
  submitQuizAttempt,
  updateAssessmentQuiz,
  type StudentQuizSummary,
  type StudentResultProjection,
} from '../../lib/assessments/client';
import {
  buildQuizResultsReport,
  calculateQuizMaxScore,
  isObjectiveQuestionType,
  stripQuizAnswersForStudent,
  validateQuizForPublish,
  type AnswerValue,
  type QuizDifficulty,
  type QuizQuestionRecord,
  type QuizQuestionType,
  type QuizRecord,
  type QuizSettings,
  type QuizStatus,
  type QuizSubmissionRecord,
} from '../../utils/quizEngine';
import {
  downloadCsv,
  downloadPdf,
  reportToCsvString,
  slugifyFilename,
  type StructuredReport,
} from '../../utils/exportEngine';
import { readJsonStorage, removeStorageKey, writeJsonStorage } from '../../utils/storage';
import { Button } from '../../components/ui/Button';
import { ConfirmInline } from '../../components/ui/ConfirmInline';
import { ExportToolbar } from '../../components/export/ExportToolbar';

type WorkbenchTab = 'builder' | 'preview' | 'take' | 'grading';

interface StoredDraftState {
  title: string;
  description: string;
  status: QuizStatus;
  settings: QuizSettings;
  questions: QuizQuestionRecord[];
  bank: QuizQuestionRecord[];
}

const STORAGE_KEY = 'master_toolkit_quiz_rubric_v2';
const LEGACY_STORAGE_KEY = 'master_toolkit_quiz_rubric_v1';

const DEFAULT_SETTINGS: QuizSettings = {
  instructions: 'Read every question carefully before submitting.',
  timeLimitMinutes: 30,
  startsAt: null,
  endsAt: null,
  maxAttempts: 1,
  allowLateSubmissions: false,
  releaseResults: false,
  passPercent: 60,
  audienceLabel: 'All assigned learners',
  assignedUserIds: [],
};

const DEFAULT_QUESTION: QuizQuestionRecord = {
  id: 'q-1',
  type: 'practical',
  category: 'Fundamentals',
  difficulty: 'medium',
  prompt: 'Organize 5 sample files into a project folder structure and export a PDF summary.',
  options: [],
  correctAnswers: [],
  explanation: '',
  rubric: 'Clear folder naming (4), correct PDF export (3), zero missing files (3).',
  marks: 10,
  negativeMarks: 0,
};

const INITIAL_DRAFT: StoredDraftState = {
  title: 'Cohort Practical Assessment',
  description: 'Module assessment combining objective checks and practical review.',
  status: 'draft',
  settings: DEFAULT_SETTINGS,
  questions: [DEFAULT_QUESTION],
  bank: [],
};

const TYPE_LABELS: Record<QuizQuestionType, { en: string; bn: string }> = {
  mcq: { en: 'MCQ (Single)', bn: 'বহুনির্বাচনী (MCQ)' },
  multi_select: { en: 'Multi-Select', bn: 'একাধিক নির্বাচন' },
  true_false: { en: 'True / False', bn: 'সত্য / মিথ্যা' },
  short_answer: { en: 'Short Answer', bn: 'সংক্ষিপ্ত উত্তর' },
  long_answer: { en: 'Long Answer', bn: 'বিস্তারিত উত্তর' },
  practical: { en: 'Practical Task', bn: 'প্র্যাকটিক্যাল কাজ' },
};

const DIFFICULTY_LABELS: Record<QuizDifficulty, { en: string; bn: string }> = {
  easy: { en: 'Easy', bn: 'সহজ' },
  medium: { en: 'Medium', bn: 'মধ্যম' },
  hard: { en: 'Hard', bn: 'কঠিন' },
};

const STATUS_LABELS: Record<QuizStatus, { en: string; bn: string }> = {
  draft: { en: 'Draft', bn: 'ড্রাফট' },
  published: { en: 'Published', bn: 'প্রকাশিত' },
  closed: { en: 'Closed', bn: 'বন্ধ' },
  archived: { en: 'Archived', bn: 'সংরক্ষিত' },
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function isStoredDraft(value: unknown): value is StoredDraftState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Partial<StoredDraftState>;
  return (
    typeof obj.title === 'string' &&
    Array.isArray(obj.questions) &&
    Array.isArray(obj.bank)
  );
}

function normalizeQuestion(raw: Record<string, unknown>, idx: number): QuizQuestionRecord {
  const validTypes: QuizQuestionType[] = [
    'mcq',
    'multi_select',
    'true_false',
    'short_answer',
    'long_answer',
    'practical',
  ];
  const rawType = String(raw.type ?? 'practical') as QuizQuestionType;
  const type = validTypes.includes(rawType) ? rawType : 'practical';
  const rawDiff = String(raw.difficulty ?? 'medium') as QuizDifficulty;
  const difficulty: QuizDifficulty = ['easy', 'medium', 'hard'].includes(rawDiff)
    ? rawDiff
    : 'medium';

  let options = Array.isArray(raw.options)
    ? raw.options
        .filter((o): o is Record<string, unknown> => Boolean(o) && typeof o === 'object')
        .map((o, oi) => ({
          id: typeof o.id === 'string' && o.id ? o.id : `opt-${oi + 1}`,
          label: typeof o.label === 'string' ? o.label : '',
        }))
    : [];
  if (options.length === 0 && typeof raw.options === 'string' && raw.options.trim()) {
    options = raw.options
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((label, oi) => ({ id: `opt-${oi + 1}`, label }));
  }

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `q-${Date.now()}-${idx}`,
    type,
    category: typeof raw.category === 'string' && raw.category.trim() ? raw.category : 'General',
    difficulty,
    prompt: typeof raw.prompt === 'string' ? raw.prompt : '',
    options,
    correctAnswers: Array.isArray(raw.correctAnswers)
      ? raw.correctAnswers.map((a) => String(a))
      : [],
    explanation: typeof raw.explanation === 'string' ? raw.explanation : '',
    rubric: typeof raw.rubric === 'string' ? raw.rubric : '',
    marks: Number.isFinite(Number(raw.marks ?? raw.points))
      ? Math.max(1, Number(raw.marks ?? raw.points))
      : 10,
    negativeMarks: Number.isFinite(Number(raw.negativeMarks))
      ? Math.max(0, Number(raw.negativeMarks))
      : 0,
  };
}

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalDateTimeInput(value: string): string | null {
  if (!value.trim()) return null;
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

interface QuizRubricWorkbenchProps {
  loadedArtifact?: WorkspaceArtifactRow | null;
  onClearLoadedArtifact?: () => void;
}

export function QuizRubricWorkbench({
  loadedArtifact,
  onClearLoadedArtifact,
}: QuizRubricWorkbenchProps = {}) {
  const { locale, pick, t } = useI18n();
  const { can, user } = useAuth();
  const isTrainer = can('courses:manage');

  const [tab, setTab] = useState<WorkbenchTab>(isTrainer ? 'builder' : 'take');
  const [initial] = useState<StoredDraftState>(() => {
    const v2 = readJsonStorage<StoredDraftState>(STORAGE_KEY, 1, INITIAL_DRAFT, isStoredDraft);
    if (v2 !== INITIAL_DRAFT) {
      return {
        ...INITIAL_DRAFT,
        ...v2,
        settings: { ...DEFAULT_SETTINGS, ...(v2.settings ?? {}) },
        questions: v2.questions.map((q, i) => normalizeQuestion(q as unknown as Record<string, unknown>, i)),
        bank: v2.bank.map((q, i) => normalizeQuestion(q as unknown as Record<string, unknown>, i)),
      };
    }
    const v1 = readJsonStorage<Record<string, unknown> | null>(
      LEGACY_STORAGE_KEY,
      1,
      null,
      (x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object'
    );
    if (v1 && Array.isArray(v1.questions)) {
      return {
        ...INITIAL_DRAFT,
        title: typeof v1.title === 'string' ? v1.title : INITIAL_DRAFT.title,
        questions: (v1.questions as Record<string, unknown>[]).map(normalizeQuestion),
        bank: Array.isArray(v1.bank)
          ? (v1.bank as Record<string, unknown>[]).map(normalizeQuestion)
          : [],
      };
    }
    return INITIAL_DRAFT;
  });

  // Builder state
  const [activeArtifactId, setActiveArtifactId] = useState<string | null>(null);
  const [activeCloudQuizId, setActiveCloudQuizId] = useState<string | null>(null);
  const [assessmentTitle, setAssessmentTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [status, setStatus] = useState<QuizStatus>(initial.status);
  const [settings, setSettings] = useState<QuizSettings>(initial.settings);
  const [questions, setQuestions] = useState<QuizQuestionRecord[]>(
    initial.questions.length > 0 ? initial.questions : [DEFAULT_QUESTION]
  );
  const [bank, setBank] = useState<QuizQuestionRecord[]>(initial.bank);
  const [bankSearch, setBankSearch] = useState('');
  const [bankCategoryFilter, setBankCategoryFilter] = useState('all');
  const [bankDifficultyFilter, setBankDifficultyFilter] = useState<'all' | QuizDifficulty>('all');
  const [showAnswerPreview, setShowAnswerPreview] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteQuizId, setConfirmDeleteQuizId] = useState<string | null>(null);
  const [assignedIdsInput, setAssignedIdsInput] = useState(
    (initial.settings.assignedUserIds ?? []).join(', ')
  );

  // Cloud quizzes & Proposal 006 status
  const [cloudQuizzes, setCloudQuizzes] = useState<(QuizRecord | StudentQuizSummary)[]>([]);
  const [cloudMode, setCloudMode] = useState<'trainer' | 'student' | null>(null);
  const [cloudMigrationMissing, setCloudMigrationMissing] = useState<string | null>(null);
  const [cloudNotice, setCloudNotice] = useState<{ tone: 'ok' | 'err' | 'warn'; text: string } | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);

  // Student Take Quiz state
  const [takeQuizId, setTakeQuizId] = useState<string | null>(null);
  const [takeQuiz, setTakeQuiz] = useState<StudentQuizSummary | null>(null);
  const [takeEligibility, setTakeEligibility] = useState<{
    allowed: boolean;
    isLate: boolean;
    message?: string;
  } | null>(null);
  const [takeAnswers, setTakeAnswers] = useState<Record<string, AnswerValue>>({});
  const [studentResult, setStudentResult] = useState<StudentResultProjection | null>(null);
  const [myPastResults, setMyPastResults] = useState<StudentResultProjection[]>([]);
  const [takeBusy, setTakeBusy] = useState(false);

  // Teacher Grading Dashboard state
  const [gradingQuizId, setGradingQuizId] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<QuizSubmissionRecord[]>([]);
  const [gradingBusy, setGradingBusy] = useState(false);
  const [activeSubmissionId, setActiveSubmissionId] = useState<string | null>(null);
  const [manualScoresDraft, setManualScoresDraft] = useState<
    Record<string, { score: number; feedback: string }>
  >({});
  const [overallFeedbackDraft, setOverallFeedbackDraft] = useState('');

  useEffect(() => {
    if (!isTrainer && tab !== 'take') {
      setTab('take');
    }
  }, [isTrainer, tab]);

  useEffect(() => {
    if (!loadedArtifact || loadedArtifact.artifact_type !== 'client_report') return;
    const payload = loadedArtifact.payload as Record<string, unknown> | null;
    if (!payload || typeof payload !== 'object') return;
    const isQuiz =
      payload.kind === 'quiz_rubric' || loadedArtifact.tool_slug === 'trainer-quiz-rubric';
    if (!isQuiz || !Array.isArray(payload.questions)) return;
    setActiveArtifactId(loadedArtifact.id);
    setActiveCloudQuizId(null);
    setAssessmentTitle(loadedArtifact.title || INITIAL_DRAFT.title);
    if (typeof payload.description === 'string') setDescription(payload.description);
    if (payload.settings && typeof payload.settings === 'object') {
      const nextSettings = { ...DEFAULT_SETTINGS, ...(payload.settings as Partial<QuizSettings>) };
      setSettings(nextSettings);
      setAssignedIdsInput((nextSettings.assignedUserIds ?? []).join(', '));
    }
    const loadedQuestions = (payload.questions as Record<string, unknown>[])
      .filter((q) => Boolean(q) && typeof q === 'object')
      .map(normalizeQuestion);
    if (loadedQuestions.length > 0) setQuestions(loadedQuestions);
    onClearLoadedArtifact?.();
  }, [loadedArtifact, onClearLoadedArtifact]);

  useEffect(() => {
    writeJsonStorage(STORAGE_KEY, 1, {
      title: assessmentTitle,
      description,
      status,
      settings,
      questions,
      bank,
    });
  }, [assessmentTitle, bank, description, questions, settings, status]);

  const refreshCloudQuizzes = useCallback(async () => {
    if (!user) {
      setCloudQuizzes([]);
      setCloudMode(null);
      return;
    }
    setCloudBusy(true);
    const res = await listAssessmentQuizzes();
    setCloudBusy(false);
    if (res.ok && res.data) {
      setCloudQuizzes(res.data.quizzes);
      setCloudMode(res.data.mode);
      setCloudMigrationMissing(null);
      if (isTrainer && !gradingQuizId && res.data.quizzes.length > 0) {
        setGradingQuizId(res.data.quizzes[0].id);
      }
      if (!takeQuizId && res.data.quizzes.length > 0) {
        const firstPub = res.data.quizzes.find((q) => q.status === 'published');
        if (firstPub) setTakeQuizId(firstPub.id);
      }
    } else if (res.code === 'MIGRATION_REQUIRED') {
      setCloudMigrationMissing(
        res.proposalFile ?? 'supabase/proposals/006_quiz_assessments_and_invitations_proposal.sql'
      );
      setCloudQuizzes([]);
    } else if (res.error) {
      setCloudNotice({ tone: 'err', text: res.error });
    }
  }, [gradingQuizId, isTrainer, takeQuizId, user]);

  useEffect(() => {
    void refreshCloudQuizzes();
  }, [refreshCloudQuizzes]);

  const totalMarks = useMemo(() => calculateQuizMaxScore(questions), [questions]);
  const publishErrors = useMemo(
    () => validateQuizForPublish({ title: assessmentTitle, settings, questions }),
    [assessmentTitle, questions, settings]
  );

  const bankCategories = useMemo(
    () => Array.from(new Set(bank.map((q) => q.category || 'General'))).sort(),
    [bank]
  );
  const filteredBank = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    return bank.filter((item) => {
      if (bankCategoryFilter !== 'all' && item.category !== bankCategoryFilter) return false;
      if (bankDifficultyFilter !== 'all' && item.difficulty !== bankDifficultyFilter) return false;
      if (!q) return true;
      return `${item.prompt} ${item.category} ${item.type}`.toLowerCase().includes(q);
    });
  }, [bank, bankCategoryFilter, bankDifficultyFilter, bankSearch]);

  const loadQuizIntoBuilder = (quiz: QuizRecord) => {
    setActiveCloudQuizId(quiz.id);
    setAssessmentTitle(quiz.title);
    setDescription(quiz.description);
    setStatus(quiz.status);
    setSettings(quiz.settings);
    setAssignedIdsInput(quiz.settings.assignedUserIds.join(', '));
    setQuestions(quiz.questions.length > 0 ? quiz.questions : [DEFAULT_QUESTION]);
    setCloudNotice(null);
    setTab('builder');
  };

  const handleSaveCloudQuiz = async (overrideStatus?: QuizStatus) => {
    setCloudNotice(null);
    if (!user) {
      setCloudNotice({ tone: 'warn', text: t.phase2.common.saveSignInHint });
      return;
    }
    const nextStatus = overrideStatus ?? status;
    if (nextStatus === 'published' && publishErrors.length > 0) {
      setCloudNotice({ tone: 'err', text: publishErrors[0] });
      return;
    }
    const parsedAssignees = assignedIdsInput
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter((s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s));

    const payload = {
      title: assessmentTitle.trim(),
      description: description.trim(),
      status: nextStatus,
      settings: { ...settings, assignedUserIds: parsedAssignees },
      questions: questions.map((q) => ({
        ...q,
        negativeMarks: Math.min(q.negativeMarks, q.marks),
      })),
    };

    setCloudBusy(true);
    const res = activeCloudQuizId
      ? await updateAssessmentQuiz(activeCloudQuizId, payload)
      : await createAssessmentQuiz(payload);
    setCloudBusy(false);

    if (res.ok && res.data) {
      setActiveCloudQuizId(res.data.quiz.id);
      setStatus(res.data.quiz.status);
      setCloudNotice({
        tone: 'ok',
        text:
          locale === 'bn'
            ? `কুইজ ক্লাউডে সংরক্ষিত হয়েছে (${res.data.quiz.status})।`
            : `Quiz saved to cloud (${res.data.quiz.status}).`,
      });
      void refreshCloudQuizzes();
    } else if (res.code === 'MIGRATION_REQUIRED') {
      setCloudMigrationMissing(
        res.proposalFile ?? 'supabase/proposals/006_quiz_assessments_and_invitations_proposal.sql'
      );
    } else {
      setCloudNotice({ tone: 'err', text: res.error ?? 'Failed to save quiz to cloud.' });
    }
  };

  const handleDuplicateCloudQuiz = async (quizId: string) => {
    setCloudBusy(true);
    setCloudNotice(null);
    const res = await duplicateAssessmentQuiz(quizId);
    setCloudBusy(false);
    if (res.ok && res.data) {
      setCloudNotice({
        tone: 'ok',
        text: locale === 'bn' ? 'কুইজের কপি ড্রাফট হিসেবে তৈরি হয়েছে।' : 'Quiz duplicated as a new draft.',
      });
      void refreshCloudQuizzes();
    } else {
      setCloudNotice({ tone: 'err', text: res.error ?? 'Unable to duplicate quiz.' });
    }
  };

  const handleDeleteCloudQuiz = async (quizId: string) => {
    setCloudBusy(true);
    setCloudNotice(null);
    const res = await deleteAssessmentQuiz(quizId);
    setCloudBusy(false);
    setConfirmDeleteQuizId(null);
    if (res.ok) {
      if (activeCloudQuizId === quizId) setActiveCloudQuizId(null);
      if (gradingQuizId === quizId) setGradingQuizId(null);
      setCloudNotice({ tone: 'ok', text: locale === 'bn' ? 'কুইজ মুছে ফেলা হয়েছে।' : 'Quiz deleted.' });
      void refreshCloudQuizzes();
    } else {
      setCloudNotice({ tone: 'err', text: res.error ?? 'Unable to delete quiz.' });
    }
  };

  const handleLoadTakeQuiz = async (quizId: string) => {
    setTakeQuizId(quizId);
    setStudentResult(null);
    setTakeAnswers({});
    setCloudNotice(null);
    setTakeBusy(true);
    const [takeRes, subsRes] = await Promise.all([
      getStudentQuizTake(quizId),
      listQuizSubmissions(quizId),
    ]);
    setTakeBusy(false);
    if (takeRes.ok && takeRes.data) {
      setTakeQuiz(takeRes.data.quiz);
      setTakeEligibility(takeRes.data.eligibility);
    } else if (takeRes.code === 'MIGRATION_REQUIRED') {
      setCloudMigrationMissing(
        takeRes.proposalFile ?? 'supabase/proposals/006_quiz_assessments_and_invitations_proposal.sql'
      );
    } else {
      setCloudNotice({ tone: 'err', text: takeRes.error ?? 'Unable to load quiz.' });
    }
    if (subsRes.ok && subsRes.data) {
      setMyPastResults(subsRes.data.submissions as StudentResultProjection[]);
    }
  };

  const handleSubmitAttempt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!takeQuiz) return;
    setTakeBusy(true);
    setCloudNotice(null);
    const res = await submitQuizAttempt(takeQuiz.id, takeAnswers);
    setTakeBusy(false);
    if (res.ok && res.data) {
      setStudentResult(res.data.result);
      setCloudNotice({
        tone: 'ok',
        text: locale === 'bn' ? 'আপনার উত্তর সফলভাবে জমা হয়েছে।' : 'Your attempt has been submitted.',
      });
      void handleLoadTakeQuiz(takeQuiz.id);
    } else {
      setCloudNotice({ tone: 'err', text: res.error ?? 'Failed to submit attempt.' });
    }
  };

  const loadSubmissionsForGrading = useCallback(async (quizId: string) => {
    setGradingQuizId(quizId);
    setActiveSubmissionId(null);
    setGradingBusy(true);
    const res = await listQuizSubmissions(quizId);
    setGradingBusy(false);
    if (res.ok && res.data) {
      setSubmissions(res.data.submissions as QuizSubmissionRecord[]);
    } else if (res.code === 'MIGRATION_REQUIRED') {
      setCloudMigrationMissing(
        res.proposalFile ?? 'supabase/proposals/006_quiz_assessments_and_invitations_proposal.sql'
      );
      setSubmissions([]);
    } else {
      setCloudNotice({ tone: 'err', text: res.error ?? 'Unable to load submissions.' });
    }
  }, []);

  const handleSaveManualGrades = async (submission: QuizSubmissionRecord) => {
    setGradingBusy(true);
    setCloudNotice(null);
    const res = await gradeQuizSubmissionApi(submission.id, {
      scores: manualScoresDraft,
      overallFeedback: overallFeedbackDraft,
    });
    setGradingBusy(false);
    if (res.ok && res.data) {
      setSubmissions((prev) =>
        prev.map((s) => (s.id === submission.id ? res.data!.submission : s))
      );
      setActiveSubmissionId(null);
      setCloudNotice({
        tone: 'ok',
        text: locale === 'bn' ? 'ম্যানুয়াল গ্রেড সংরক্ষিত হয়েছে।' : 'Grades and feedback saved.',
      });
    } else {
      setCloudNotice({ tone: 'err', text: res.error ?? 'Failed to save grades.' });
    }
  };

  const moveQuestion = (index: number, delta: -1 | 1) => {
    setQuestions((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const updateQuestion = (id: string, patch: Partial<QuizQuestionRecord>) => {
    setQuestions((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const saveToBank = (q: QuizQuestionRecord) => {
    if (!q.prompt.trim()) return;
    setBank((prev) => [
      { ...q, id: makeId('bank') },
      ...prev.filter((item) => item.prompt.trim() !== q.prompt.trim()),
    ].slice(0, 60));
  };

  const buildReport = useCallback((): StructuredReport => {
    return {
      title: assessmentTitle.trim() || 'Cohort Assessment Rubric',
      generatedAt: new Date().toISOString().slice(0, 10),
      locale,
      executiveSummary:
        locale === 'bn'
          ? `মোট প্রশ্ন: ${questions.length} | মোট নম্বর: ${totalMarks} | অবস্থা: ${pick(STATUS_LABELS[status])}`
          : `Total questions: ${questions.length} | Total marks: ${totalMarks} | Status: ${pick(STATUS_LABELS[status])}`,
      sections: [
        {
          heading: locale === 'bn' ? 'প্রশ্ন ও গ্রেডিং রুব্রিক' : 'Questions & Grading Rubric',
          table: {
            headers:
              locale === 'bn'
                ? ['#', 'ধরন', 'ক্যাটাগরি', 'কঠিনতা', 'প্রশ্ন', 'নম্বর', 'নেগেটিভ', 'রুব্রিক']
                : ['#', 'Type', 'Category', 'Difficulty', 'Prompt', 'Marks', 'Negative', 'Rubric'],
            rows: questions.map((q, i) => [
              String(i + 1),
              pick(TYPE_LABELS[q.type]),
              q.category,
              pick(DIFFICULTY_LABELS[q.difficulty]),
              q.prompt,
              String(q.marks),
              String(q.negativeMarks),
              q.rubric,
            ]),
          },
        },
      ],
    };
  }, [assessmentTitle, locale, pick, questions, status, totalMarks]);

  const handleSaveArtifact = useCallback(async () => {
    if (!user) return { ok: false, hint: t.phase2.common.saveSignInHint };
    const title = assessmentTitle.trim() || 'Cohort Assessment Rubric';
    const payload = {
      kind: 'quiz_rubric',
      description,
      status,
      settings,
      totalPoints: totalMarks,
      questions,
    } as unknown as Json;
    const res = activeArtifactId
      ? await updateWorkspaceArtifact(activeArtifactId, { title, locale, payload })
      : await saveWorkspaceArtifact({
          toolSlug: 'trainer-quiz-rubric',
          artifactType: 'client_report',
          title,
          locale,
          payload,
        });
    if (res.ok && res.data) {
      setActiveArtifactId(res.data.id);
      return { ok: true };
    }
    if (res.errorCode === 'migration_missing') {
      return { ok: false, hint: t.phase2.common.saveMigrationHint };
    }
    if (res.errorCode === 'no_workspace') {
      return { ok: false, hint: t.phase2.common.saveNoWorkspaceHint };
    }
    if (res.errorCode === 'unauthenticated' || res.errorCode === 'session_expired') {
      return { ok: false, hint: t.phase2.common.saveSignInHint };
    }
    return { ok: false, hint: res.errorMessage };
  }, [activeArtifactId, assessmentTitle, description, locale, questions, settings, status, t, totalMarks, user]);

  const handleExportGradingResults = async (format: 'csv' | 'pdf') => {
    const activeQuiz = cloudQuizzes.find((q) => q.id === gradingQuizId);
    if (!activeQuiz) return;
    const report = buildQuizResultsReport(activeQuiz, submissions, locale);
    const filename = slugifyFilename(`${activeQuiz.title}-results`);
    if (format === 'csv') {
      downloadCsv(filename, reportToCsvString(report));
    } else {
      await downloadPdf(filename, report);
    }
  };

  const previewQuiz = useMemo(() => {
    const full: QuizRecord = {
      id: activeCloudQuizId ?? 'preview',
      title: assessmentTitle || 'Untitled Quiz',
      description,
      status,
      settings,
      questions,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    return showAnswerPreview ? full : stripQuizAnswersForStudent(full);
  }, [activeCloudQuizId, assessmentTitle, description, questions, settings, showAnswerPreview, status]);

  const availableTabs: Array<{ key: WorkbenchTab; label: string }> = isTrainer
    ? [
        { key: 'builder', label: locale === 'bn' ? 'বিল্ডার' : 'Builder' },
        { key: 'preview', label: locale === 'bn' ? 'প্রিভিউ' : 'Preview' },
        { key: 'take', label: locale === 'bn' ? 'শিক্ষার্থী মোড' : 'Student View' },
        { key: 'grading', label: locale === 'bn' ? 'ড্যাশবোর্ড ও গ্রেডিং' : 'Results & Grading' },
      ]
    : [{ key: 'take', label: locale === 'bn' ? 'আমার কুইজসমূহ' : 'Assigned Quizzes' }];

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#4338CA] mb-1.5">
            {isTrainer
              ? locale === 'bn'
                ? 'প্রশিক্ষক মূল্যায়ন · courses:manage'
                : 'Trainer Assessment Suite · courses:manage'
              : locale === 'bn'
                ? 'শিক্ষার্থী মূল্যায়ন পোর্টাল'
                : 'Learner Assessment Portal'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {locale === 'bn' ? 'কুইজ ও রুব্রিক বিল্ডার' : 'Quiz & Rubric Builder'}
          </h1>
          <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
            {locale === 'bn'
              ? 'সব ৬ ধরনের প্রশ্ন, নেগেটিভ মার্কিং, সময়সীমা, প্রিভিউ, শিক্ষার্থী জমা, ম্যানুয়াল গ্রেডিং এবং CSV/PDF রিপোর্ট।'
              : 'Author multi-type quizzes, configure attempts and deadlines, preview student view, collect submissions, grade subjective tasks, and export CSV/PDF reports.'}
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#E2E8F0] bg-white text-xs text-[#475569] shrink-0">
          {cloudMigrationMissing || !user ? (
            <>
              <HardDrive className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
              <span>{locale === 'bn' ? 'লোকাল ড্রাফট মোড' : 'Local draft mode'}</span>
            </>
          ) : (
            <>
              <Cloud className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              <span>{locale === 'bn' ? 'ক্লাউড সংযুক্ত (Proposal 006)' : 'Cloud ready (Proposal 006)'}</span>
            </>
          )}
        </div>
      </header>

      {cloudMigrationMissing && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 flex items-start gap-2.5 text-xs text-[#92400E]">
          <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              {locale === 'bn'
                ? 'সার্ভার কুইজ টেবিল এখনও প্রয়োগ করা হয়নি (SQL Proposal 006)'
                : 'Server quiz delivery tables pending setup (SQL Proposal 006)'}
            </p>
            <p className="mt-0.5">
              {locale === 'bn'
                ? 'বিল্ডার, প্রশ্নব্যাংক, প্রিভিউ এবং DOCX/PDF/CSV এক্সপোর্ট স্থানীয়ভাবে চালু আছে। শিক্ষার্থী জমা ও লাইভ গ্রেডিং চালু করতে Proposal 006 পর্যালোচনা করে প্রয়োগ করুন:'
                : 'Builder, question bank, preview, and DOCX/PDF/CSV exports work locally and via Workspace Artifacts. Apply Proposal 006 after review to enable live student delivery and server grading:'}{' '}
              <span className="font-mono break-all">{cloudMigrationMissing}</span>
            </p>
          </div>
        </div>
      )}

      {cloudNotice && (
        <div
          role={cloudNotice.tone === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-2 ${
            cloudNotice.tone === 'ok'
              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
              : cloudNotice.tone === 'warn'
                ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          <span>{cloudNotice.text}</span>
          <button
            type="button"
            onClick={() => setCloudNotice(null)}
            className="underline cursor-pointer"
          >
            {locale === 'bn' ? 'বন্ধ' : 'Dismiss'}
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0]">
        <div className="flex flex-wrap gap-1" role="tablist">
          {availableTabs.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.key)}
                className={`px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#4338CA] text-[#4338CA]'
                    : 'border-transparent text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        {user && (
          <Button variant="secondary" size="sm" onClick={() => void refreshCloudQuizzes()} disabled={cloudBusy}>
            <RefreshCw className={`w-3.5 h-3.5 ${cloudBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{locale === 'bn' ? 'সিঙ্ক' : 'Sync cloud'}</span>
          </Button>
        )}
      </div>

      {/* ============================ BUILDER TAB ============================ */}
      {isTrainer && tab === 'builder' && (
        <div className="space-y-6">
          {/* Cloud Quiz List / Multi-Quiz CRUD */}
          {cloudMode === 'trainer' && (
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-[#4338CA]" aria-hidden="true" />
                  <span>
                    {locale === 'bn'
                      ? `ক্লাউড কুইজ তালিকা (${cloudQuizzes.length})`
                      : `Cloud Quizzes (${cloudQuizzes.length})`}
                  </span>
                </h2>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setActiveCloudQuizId(null);
                    setActiveArtifactId(null);
                    setAssessmentTitle('New Quiz');
                    setDescription('');
                    setStatus('draft');
                    setSettings(DEFAULT_SETTINGS);
                    setAssignedIdsInput('');
                    setQuestions([DEFAULT_QUESTION]);
                  }}
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{locale === 'bn' ? 'নতুন কুইজ' : 'New quiz'}</span>
                </Button>
              </div>
              {cloudQuizzes.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {(cloudQuizzes as QuizRecord[]).map((qz) => (
                    <div
                      key={qz.id}
                      className={`rounded-lg border p-3 flex items-center justify-between gap-2 text-xs ${
                        activeCloudQuizId === qz.id
                          ? 'border-[#4338CA] bg-[#EEF2FF]/50'
                          : 'border-[#E2E8F0] bg-[#F8FAFC]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => loadQuizIntoBuilder(qz)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <p className="font-semibold text-[#0F172A] truncate">{qz.title}</p>
                        <p className="text-[#64748B]">
                          {pick(STATUS_LABELS[qz.status])} · {qz.questions.length} Qs
                        </p>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void handleDuplicateCloudQuiz(qz.id)}
                          aria-label={locale === 'bn' ? 'কপি করুন' : 'Duplicate quiz'}
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        </Button>
                        {confirmDeleteQuizId === qz.id ? (
                          <ConfirmInline
                            message={locale === 'bn' ? 'মুছবেন?' : 'Delete?'}
                            confirmLabel={locale === 'bn' ? 'হ্যাঁ' : 'Yes'}
                            cancelLabel={locale === 'bn' ? 'না' : 'No'}
                            onConfirm={() => void handleDeleteCloudQuiz(qz.id)}
                            onCancel={() => setConfirmDeleteQuizId(null)}
                          />
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setConfirmDeleteQuizId(qz.id)}
                            aria-label={locale === 'bn' ? 'মুছুন' : 'Delete quiz'}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-[#B91C1C]" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Metadata & Settings */}
          <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <label className="md:col-span-6 space-y-1 text-xs font-medium text-[#334155]">
                <span>{locale === 'bn' ? 'কুইজের শিরোনাম' : 'Quiz title'}</span>
                <input
                  type="text"
                  value={assessmentTitle}
                  onChange={(e) => setAssessmentTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                />
              </label>
              <label className="md:col-span-3 space-y-1 text-xs font-medium text-[#334155]">
                <span>{locale === 'bn' ? 'অবস্থা' : 'Status'}</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as QuizStatus)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A]"
                >
                  {(['draft', 'published', 'closed', 'archived'] as QuizStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {pick(STATUS_LABELS[s])}
                    </option>
                  ))}
                </select>
              </label>
              <div className="md:col-span-3 flex items-end justify-between gap-2">
                <div>
                  <p className="text-xs text-[#64748B]">{locale === 'bn' ? 'মোট নম্বর' : 'Total marks'}</p>
                  <p className="text-2xl font-bold text-[#0F172A] tabular-nums">{totalMarks}</p>
                </div>
                {confirmClear ? (
                  <ConfirmInline
                    message={locale === 'bn' ? 'রিসেট?' : 'Reset?'}
                    confirmLabel={locale === 'bn' ? 'নিশ্চিত' : 'Confirm'}
                    cancelLabel={locale === 'bn' ? 'বাতিল' : 'Cancel'}
                    onConfirm={() => {
                      setAssessmentTitle(INITIAL_DRAFT.title);
                      setDescription(INITIAL_DRAFT.description);
                      setStatus('draft');
                      setSettings(DEFAULT_SETTINGS);
                      setQuestions([DEFAULT_QUESTION]);
                      setBank([]);
                      setActiveArtifactId(null);
                      setActiveCloudQuizId(null);
                      removeStorageKey(STORAGE_KEY);
                      setConfirmClear(false);
                    }}
                    onCancel={() => setConfirmClear(false)}
                  />
                ) : (
                  <Button variant="secondary" size="sm" onClick={() => setConfirmClear(true)}>
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.phase2.common.clear}</span>
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-medium text-[#334155]">
                <span>{locale === 'bn' ? 'বিবরণ' : 'Description'}</span>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs text-[#0F172A]"
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-[#334155]">
                <span>{locale === 'bn' ? 'শিক্ষার্থীদের নির্দেশনা' : 'Instructions'}</span>
                <input
                  type="text"
                  value={settings.instructions}
                  onChange={(e) => setSettings((s) => ({ ...s, instructions: e.target.value }))}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs text-[#0F172A]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <label className="space-y-1 text-[#334155]">
                <span>{locale === 'bn' ? 'সময়সীমা (মি.)' : 'Time limit (m)'}</span>
                <input
                  type="number"
                  min={1}
                  max={480}
                  value={settings.timeLimitMinutes ?? ''}
                  placeholder="No limit"
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      timeLimitMinutes: e.target.value ? Math.max(1, Number(e.target.value)) : null,
                    }))
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1 text-[#334155]">
                <span>{locale === 'bn' ? 'সর্বোচ্চ চেষ্টা' : 'Max attempts'}</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={settings.maxAttempts}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      maxAttempts: Math.min(20, Math.max(1, Number(e.target.value) || 1)),
                    }))
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1 text-[#334155]">
                <span>{locale === 'bn' ? 'পাস নম্বর (%)' : 'Pass mark (%)'}</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={settings.passPercent}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      passPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    }))
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1 text-[#334155]">
                <span>{locale === 'bn' ? 'শুরু' : 'Starts at'}</span>
                <input
                  type="datetime-local"
                  value={toLocalDateTimeInput(settings.startsAt)}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, startsAt: fromLocalDateTimeInput(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5"
                />
              </label>
              <label className="space-y-1 text-[#334155]">
                <span>{locale === 'bn' ? 'শেষ' : 'Ends at'}</span>
                <input
                  type="datetime-local"
                  value={toLocalDateTimeInput(settings.endsAt)}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, endsAt: fromLocalDateTimeInput(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5"
                />
              </label>
              <label className="space-y-1 text-[#334155]">
                <span>{locale === 'bn' ? 'অডিয়েন্স লেবেল' : 'Audience label'}</span>
                <input
                  type="text"
                  value={settings.audienceLabel}
                  onChange={(e) => setSettings((s) => ({ ...s, audienceLabel: e.target.value }))}
                  className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#334155]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.allowLateSubmissions}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, allowLateSubmissions: e.target.checked }))
                  }
                />
                <span>{locale === 'bn' ? 'বিলম্বিত জমা অনুমোদন' : 'Allow late submissions'}</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.releaseResults}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, releaseResults: e.target.checked }))
                  }
                />
                <span>
                  {locale === 'bn'
                    ? 'শিক্ষার্থীদের ফলাফল ও ব্যাখ্যা প্রকাশ করুন'
                    : 'Release results & explanations to students'}
                </span>
              </label>
            </div>

            <label className="block space-y-1 text-xs text-[#334155]">
              <span>
                {locale === 'bn'
                  ? 'নির্দিষ্ট শিক্ষার্থী UUID (খালি রাখলে সব সদস্য)'
                  : 'Assigned student UUIDs (leave empty for all workspace learners)'}
              </span>
              <input
                type="text"
                value={assignedIdsInput}
                onChange={(e) => setAssignedIdsInput(e.target.value)}
                placeholder="uuid-1, uuid-2"
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 font-mono text-[11px]"
              />
            </label>

            {publishErrors.length > 0 && (
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[11px] text-[#475569]">
                <p className="font-semibold text-[#0F172A] mb-1">
                  {locale === 'bn' ? 'প্রকাশের পূর্বে প্রয়োজনীয়:' : 'Publish readiness checks:'}
                </p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {publishErrors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F1F5F9]">
              <Button variant="primary" size="sm" disabled={cloudBusy} onClick={() => void handleSaveCloudQuiz()}>
                <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {activeCloudQuizId
                    ? locale === 'bn'
                      ? 'ক্লাউড কুইজ আপডেট'
                      : 'Update cloud quiz'
                    : locale === 'bn'
                      ? 'ক্লাউডে সংরক্ষণ'
                      : 'Save to cloud'}
                </span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={cloudBusy || publishErrors.length > 0}
                onClick={() => void handleSaveCloudQuiz('published')}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                <span>{locale === 'bn' ? 'প্রকাশ করুন' : 'Publish'}</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setTab('preview')}>
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{locale === 'bn' ? 'প্রিভিউ দেখুন' : 'Preview'}</span>
              </Button>
            </div>
          </section>

          {/* Question Editor List */}
          <section className="space-y-3">
            {questions.map((q, idx) => (
              <article key={q.id} className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#475569]">Q{idx + 1}</span>
                    <select
                      aria-label={locale === 'bn' ? 'প্রশ্নের ধরন' : 'Question type'}
                      value={q.type}
                      onChange={(e) => {
                        const nextType = e.target.value as QuizQuestionType;
                        updateQuestion(q.id, {
                          type: nextType,
                          options:
                            (nextType === 'mcq' || nextType === 'multi_select') && q.options.length < 2
                              ? [
                                  { id: 'opt-a', label: 'Option A' },
                                  { id: 'opt-b', label: 'Option B' },
                                ]
                              : q.options,
                          correctAnswers: nextType === 'true_false' ? ['true'] : [],
                        });
                      }}
                      className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs"
                    >
                      {(Object.keys(TYPE_LABELS) as QuizQuestionType[]).map((k) => (
                        <option key={k} value={k}>
                          {pick(TYPE_LABELS[k])}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={q.category}
                      onChange={(e) => updateQuestion(q.id, { category: e.target.value })}
                      placeholder={locale === 'bn' ? 'ক্যাটাগরি' : 'Category'}
                      className="w-28 rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs"
                    />
                    <select
                      aria-label={locale === 'bn' ? 'কঠিনতা' : 'Difficulty'}
                      value={q.difficulty}
                      onChange={(e) => updateQuestion(q.id, { difficulty: e.target.value as QuizDifficulty })}
                      className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                    >
                      {(['easy', 'medium', 'hard'] as QuizDifficulty[]).map((d) => (
                        <option key={d} value={d}>
                          {pick(DIFFICULTY_LABELS[d])}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <label className="inline-flex items-center gap-1">
                      <span>{locale === 'bn' ? 'নম্বর' : 'Marks'}</span>
                      <input
                        type="number"
                        min={1}
                        max={1000}
                        value={q.marks}
                        onChange={(e) => updateQuestion(q.id, { marks: Math.max(1, Number(e.target.value) || 1) })}
                        className="w-14 rounded-lg border border-[#CBD5E1] px-1.5 py-1"
                      />
                    </label>
                    {isObjectiveQuestionType(q.type) && (
                      <label className="inline-flex items-center gap-1">
                        <span>{locale === 'bn' ? 'নেগেটিভ' : 'Neg'}</span>
                        <input
                          type="number"
                          min={0}
                          max={q.marks}
                          step={0.25}
                          value={q.negativeMarks}
                          onChange={(e) =>
                            updateQuestion(q.id, {
                              negativeMarks: Math.max(0, Math.min(q.marks, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-14 rounded-lg border border-[#CBD5E1] px-1.5 py-1"
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveQuestion(idx, -1)}
                      aria-label={locale === 'bn' ? 'উপরে নিন' : 'Move up'}
                      className="p-1 text-[#64748B] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === questions.length - 1}
                      onClick={() => moveQuestion(idx, 1)}
                      aria-label={locale === 'bn' ? 'নিচে নিন' : 'Move down'}
                      className="p-1 text-[#64748B] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => saveToBank(q)}
                      aria-label={locale === 'bn' ? 'প্রশ্নব্যাংকে সংরক্ষণ' : 'Save to question bank'}
                      className="p-1 text-[#4338CA] cursor-pointer"
                    >
                      <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                    </button>
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setQuestions((prev) => prev.filter((item) => item.id !== q.id))}
                        aria-label={locale === 'bn' ? 'প্রশ্ন মুছুন' : 'Remove question'}
                        className="p-1 text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={q.prompt}
                  placeholder={locale === 'bn' ? 'প্রশ্ন লিখুন...' : 'Write question prompt...'}
                  onChange={(e) => updateQuestion(q.id, { prompt: e.target.value })}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                />

                {(q.type === 'mcq' || q.type === 'multi_select') && (
                  <div className="space-y-2 rounded-lg bg-[#F8FAFC] p-3 border border-[#E2E8F0]">
                    <p className="text-[11px] font-medium text-[#475569]">
                      {q.type === 'mcq'
                        ? locale === 'bn'
                          ? 'অপশনসমূহ ও ১টি সঠিক উত্তর নির্বাচন করুন'
                          : 'Options — select exactly 1 correct answer'
                        : locale === 'bn'
                          ? 'অপশনসমূহ ও একাধিক সঠিক উত্তর নির্বাচন করুন'
                          : 'Options — select 1 or more correct answers'}
                    </p>
                    {q.options.map((opt) => {
                      const isCorrect = q.correctAnswers.includes(opt.id);
                      return (
                        <div key={opt.id} className="flex items-center gap-2">
                          <input
                            type={q.type === 'mcq' ? 'radio' : 'checkbox'}
                            name={`correct-${q.id}`}
                            checked={isCorrect}
                            onChange={() => {
                              if (q.type === 'mcq') {
                                updateQuestion(q.id, { correctAnswers: [opt.id] });
                              } else {
                                updateQuestion(q.id, {
                                  correctAnswers: isCorrect
                                    ? q.correctAnswers.filter((a) => a !== opt.id)
                                    : [...q.correctAnswers, opt.id],
                                });
                              }
                            }}
                          />
                          <input
                            type="text"
                            value={opt.label}
                            onChange={(e) =>
                              updateQuestion(q.id, {
                                options: q.options.map((o) =>
                                  o.id === opt.id ? { ...o, label: e.target.value } : o
                                ),
                              })
                            }
                            className="flex-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs"
                          />
                          {q.options.length > 2 && (
                            <button
                              type="button"
                              onClick={() =>
                                updateQuestion(q.id, {
                                  options: q.options.filter((o) => o.id !== opt.id),
                                  correctAnswers: q.correctAnswers.filter((a) => a !== opt.id),
                                })
                              }
                              className="text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        updateQuestion(q.id, {
                          options: [...q.options, { id: makeId('opt'), label: `Option ${q.options.length + 1}` }],
                        })
                      }
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      <span>{locale === 'bn' ? 'অপশন যোগ করুন' : 'Add option'}</span>
                    </Button>
                  </div>
                )}

                {q.type === 'true_false' && (
                  <div className="flex items-center gap-4 text-xs text-[#334155]">
                    <span className="font-medium">{locale === 'bn' ? 'সঠিক উত্তর:' : 'Correct answer:'}</span>
                    {(['true', 'false'] as const).map((val) => (
                      <label key={val} className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name={`tf-${q.id}`}
                          checked={q.correctAnswers[0] === val}
                          onChange={() => updateQuestion(q.id, { correctAnswers: [val] })}
                        />
                        <span>{val === 'true' ? (locale === 'bn' ? 'সত্য' : 'True') : locale === 'bn' ? 'মিথ্যা' : 'False'}</span>
                      </label>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={q.explanation}
                    onChange={(e) => updateQuestion(q.id, { explanation: e.target.value })}
                    placeholder={
                      locale === 'bn'
                        ? 'ব্যাখ্যা (ফলাফল প্রকাশের পর দেখাবে)'
                        : 'Explanation (shown only after results release)'
                    }
                    className="rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={q.rubric}
                    onChange={(e) => updateQuestion(q.id, { rubric: e.target.value })}
                    placeholder={locale === 'bn' ? 'গ্রেডিং রুব্রিক (শিক্ষকের জন্য)' : 'Grading rubric (trainer-only)'}
                    className="rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs"
                  />
                </div>
              </article>
            ))}

            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setQuestions((prev) => [
                  ...prev,
                  {
                    ...DEFAULT_QUESTION,
                    id: makeId('q'),
                    type: 'mcq',
                    prompt: '',
                    options: [
                      { id: 'opt-a', label: 'Option A' },
                      { id: 'opt-b', label: 'Option B' },
                    ],
                    correctAnswers: ['opt-a'],
                    marks: 5,
                    rubric: '',
                  },
                ])
              }
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{locale === 'bn' ? 'নতুন প্রশ্ন যোগ করুন' : 'Add question'}</span>
            </Button>
          </section>

          {/* Enhanced Local Question Bank */}
          {bank.length > 0 && (
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  {locale === 'bn'
                    ? `স্থানীয় প্রশ্নব্যাংক (${filteredBank.length}/${bank.length})`
                    : `Local Question Bank (${filteredBank.length}/${bank.length})`}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input
                    type="text"
                    value={bankSearch}
                    onChange={(e) => setBankSearch(e.target.value)}
                    placeholder={locale === 'bn' ? 'খুঁজুন...' : 'Search bank...'}
                    className="h-8 px-2.5 rounded-lg border border-[#CBD5E1]"
                  />
                  <select
                    value={bankCategoryFilter}
                    onChange={(e) => setBankCategoryFilter(e.target.value)}
                    className="h-8 px-2 rounded-lg border border-[#CBD5E1] bg-white"
                  >
                    <option value="all">{locale === 'bn' ? 'সব ক্যাটাগরি' : 'All categories'}</option>
                    {bankCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={bankDifficultyFilter}
                    onChange={(e) => setBankDifficultyFilter(e.target.value as 'all' | QuizDifficulty)}
                    className="h-8 px-2 rounded-lg border border-[#CBD5E1] bg-white"
                  >
                    <option value="all">{locale === 'bn' ? 'সব কঠিনতা' : 'All difficulties'}</option>
                    {(['easy', 'medium', 'hard'] as QuizDifficulty[]).map((d) => (
                      <option key={d} value={d}>
                        {pick(DIFFICULTY_LABELS[d])}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <ul className="divide-y divide-[#F1F5F9]">
                {filteredBank.map((item) => (
                  <li key={item.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <span className="font-medium text-[#4338CA] mr-2">
                        {pick(TYPE_LABELS[item.type])} · {item.category} · {pick(DIFFICULTY_LABELS[item.difficulty])} · {item.marks}m
                      </span>
                      <span className="text-[#0F172A]">{item.prompt}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setQuestions((prev) => [...prev, { ...item, id: makeId('q') }])}
                      >
                        {locale === 'bn' ? 'যোগ করুন' : 'Reuse'}
                      </Button>
                      <button
                        type="button"
                        onClick={() => setBank((prev) => prev.filter((b) => b.id !== item.id))}
                        className="p-1 text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <ExportToolbar
              filenameBase={assessmentTitle || 'quiz-rubric'}
              buildReport={buildReport}
              onSave={handleSaveArtifact}
            />
          </section>
        </div>
      )}

      {/* ============================ PREVIEW TAB ============================ */}
      {isTrainer && tab === 'preview' && (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">{previewQuiz.title}</h2>
              {previewQuiz.description && (
                <p className="text-xs text-[#475569] mt-1">{previewQuiz.description}</p>
              )}
              <p className="text-xs text-[#64748B] mt-1">
                {settings.instructions} · {totalMarks} {locale === 'bn' ? 'নম্বর' : 'marks'} ·{' '}
                {settings.timeLimitMinutes ? `${settings.timeLimitMinutes} min` : 'Untimed'}
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={showAnswerPreview}
                onChange={(e) => setShowAnswerPreview(e.target.checked)}
              />
              <span>
                {locale === 'bn' ? 'উত্তরপত্র দেখুন (শিক্ষক)' : 'Show answer key (trainer preview)'}
              </span>
            </label>
          </div>

          <div className="space-y-4">
            {previewQuiz.questions.map((q, idx) => {
              const maybeFull = q as QuizQuestionRecord;
              return (
                <div key={q.id} className="rounded-lg border border-[#E2E8F0] p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span>
                      Q{idx + 1} · {pick(TYPE_LABELS[q.type])} · {q.marks}m
                      {q.negativeMarks > 0 ? ` (−${q.negativeMarks})` : ''}
                    </span>
                    <span>{pick(DIFFICULTY_LABELS[q.difficulty])}</span>
                  </div>
                  <p className="text-sm font-medium text-[#0F172A]">{q.prompt || '(Empty prompt)'}</p>
                  {showAnswerPreview && maybeFull.correctAnswers?.length > 0 && (
                    <p className="text-xs text-[#15803D] bg-[#F0FDF4] rounded px-2.5 py-1">
                      {locale === 'bn' ? 'সঠিক উত্তর' : 'Answer key'}: {maybeFull.correctAnswers.join(', ')}
                    </p>
                  )}
                  {showAnswerPreview && maybeFull.explanation && (
                    <p className="text-xs text-[#475569] italic">{maybeFull.explanation}</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ============================ STUDENT / TAKE QUIZ TAB ============================ */}
      {tab === 'take' && (
        <section className="space-y-4">
          {!user ? (
            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-5 text-sm text-[#1E3A8A]">
              {t.phase2.common.saveSignInHint}
            </div>
          ) : cloudQuizzes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-sm text-[#64748B]">
              {cloudMigrationMissing
                ? locale === 'bn'
                  ? 'SQL Proposal 006 প্রয়োগ করার পর প্রকাশিত কুইজগুলো এখানে দেখাবে।'
                  : 'Published quizzes will appear here once SQL Proposal 006 is applied.'
                : locale === 'bn'
                  ? 'বর্তমানে কোনো প্রকাশিত কুইজ নির্ধারিত নেই।'
                  : 'No published quizzes are currently assigned.'}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {cloudQuizzes
                  .filter((q) => q.status === 'published')
                  .map((qz) => (
                    <Button
                      key={qz.id}
                      variant={takeQuizId === qz.id ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => void handleLoadTakeQuiz(qz.id)}
                    >
                      {qz.title}
                    </Button>
                  ))}
              </div>

              {takeQuiz && (
                <form onSubmit={(e) => void handleSubmitAttempt(e)} className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-5">
                  <div className="border-b border-[#F1F5F9] pb-3">
                    <h2 className="text-lg font-bold text-[#0F172A]">{takeQuiz.title}</h2>
                    <p className="text-xs text-[#475569] mt-1">{takeQuiz.settings.instructions}</p>
                    {takeEligibility && !takeEligibility.allowed && (
                      <p className="mt-2 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                        {takeEligibility.message}
                      </p>
                    )}
                    {takeEligibility?.isLate && takeEligibility.allowed && (
                      <p className="mt-2 text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2">
                        {locale === 'bn'
                          ? 'সময়সীমা শেষ — এটি বিলম্বিত জমা হিসেবে চিহ্নিত হবে।'
                          : 'Past deadline — this attempt will be flagged as late.'}
                      </p>
                    )}
                  </div>

                  {takeQuiz.questions.map((q, idx) => (
                    <div key={q.id} className="space-y-2 border-b border-[#F1F5F9] pb-4 last:border-b-0">
                      <p className="text-sm font-medium text-[#0F172A]">
                        Q{idx + 1}. {q.prompt}{' '}
                        <span className="text-xs text-[#64748B] font-normal">({q.marks}m)</span>
                      </p>
                      {q.type === 'mcq' && (
                        <div className="space-y-1.5 text-xs">
                          {q.options.map((opt) => (
                            <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="radio"
                                name={`ans-${q.id}`}
                                checked={takeAnswers[q.id] === opt.id}
                                onChange={() => setTakeAnswers((p) => ({ ...p, [q.id]: opt.id }))}
                              />
                              <span>{opt.label}</span>
                            </label>
                          ))}
                        </div>
                      )}
                      {q.type === 'multi_select' && (
                        <div className="space-y-1.5 text-xs">
                          {q.options.map((opt) => {
                            const list = Array.isArray(takeAnswers[q.id]) ? (takeAnswers[q.id] as string[]) : [];
                            const checked = list.includes(opt.id);
                            return (
                              <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setTakeAnswers((p) => ({
                                      ...p,
                                      [q.id]: checked ? list.filter((x) => x !== opt.id) : [...list, opt.id],
                                    }))
                                  }
                                />
                                <span>{opt.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                      {q.type === 'true_false' && (
                        <div className="flex items-center gap-4 text-xs">
                          {(['true', 'false'] as const).map((v) => (
                            <label key={v} className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="radio"
                                name={`ans-${q.id}`}
                                checked={takeAnswers[q.id] === v}
                                onChange={() => setTakeAnswers((p) => ({ ...p, [q.id]: v }))}
                              />
                              <span>{v === 'true' ? 'True' : 'False'}</span>
                            </label>
                          ))}
                        </div>
                      )}
                      {(q.type === 'short_answer' || q.type === 'long_answer' || q.type === 'practical') && (
                        <textarea
                          rows={q.type === 'short_answer' ? 2 : 4}
                          value={typeof takeAnswers[q.id] === 'string' ? (takeAnswers[q.id] as string) : ''}
                          onChange={(e) => setTakeAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                          className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs"
                        />
                      )}
                    </div>
                  ))}

                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={takeBusy || !takeEligibility?.allowed}
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{locale === 'bn' ? 'উত্তর জমা দিন' : 'Submit attempt'}</span>
                  </Button>
                </form>
              )}

              {(studentResult || myPastResults.length > 0) && (
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    {locale === 'bn' ? 'আমার ফলাফল ও জমার ইতিহাস' : 'My Submissions & Results'}
                  </h3>
                  {(studentResult ? [studentResult, ...myPastResults.filter((r) => r.submissionId !== studentResult.submissionId)] : myPastResults).map((r) => (
                    <div key={r.submissionId} className="rounded-lg border border-[#E2E8F0] p-3 text-xs space-y-1">
                      <p className="font-medium text-[#0F172A]">
                        Attempt #{r.attemptNumber} · {r.gradingStatus}
                        {r.isLate ? ' · LATE' : ''}
                      </p>
                      {r.resultsReleased ? (
                        <p className="text-[#15803D] font-semibold">
                          {r.totalScore} / {r.maxScore} ({r.percentage}%)
                        </p>
                      ) : (
                        <p className="text-[#64748B]">
                          {locale === 'bn'
                            ? 'প্রশিক্ষক ফলাফল প্রকাশ করার পর নম্বর ও ব্যাখ্যা দেখাবে।'
                            : 'Score and explanations remain hidden until the trainer releases results.'}
                        </p>
                      )}
                      {r.overallFeedback && <p className="text-[#334155]">{r.overallFeedback}</p>}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* ============================ TEACHER GRADING TAB ============================ */}
      {isTrainer && tab === 'grading' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              value={gradingQuizId ?? ''}
              onChange={(e) => void loadSubmissionsForGrading(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs"
            >
              <option value="">{locale === 'bn' ? 'কুইজ নির্বাচন করুন...' : 'Select a quiz...'}</option>
              {cloudQuizzes.map((qz) => (
                <option key={qz.id} value={qz.id}>
                  {qz.title} ({pick(STATUS_LABELS[qz.status])})
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={!gradingQuizId || submissions.length === 0}
                onClick={() => void handleExportGradingResults('csv')}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={!gradingQuizId || submissions.length === 0}
                onClick={() => void handleExportGradingResults('pdf')}
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>PDF</span>
              </Button>
            </div>
          </div>

          {gradingBusy && <p className="text-xs text-[#64748B]">Loading...</p>}

          {!gradingBusy && submissions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center text-xs text-[#64748B]">
              {locale === 'bn' ? 'কোনো জমা পাওয়া যায়নি।' : 'No submissions found for this quiz yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {submissions.map((sub) => {
                const isOpen = activeSubmissionId === sub.id;
                return (
                  <article key={sub.id} className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#0F172A]">
                          {sub.studentName || sub.studentUserId.slice(0, 8)} · Attempt #{sub.attemptNumber}
                        </p>
                        <p className="text-[#64748B]">
                          {sub.gradingStatus} · {sub.totalScore}/{sub.maxScore} ({sub.percentage}%)
                          {sub.isLate ? ' · LATE' : ''} · {sub.submittedAt.slice(0, 16).replace('T', ' ')}
                        </p>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          if (isOpen) {
                            setActiveSubmissionId(null);
                          } else {
                            setActiveSubmissionId(sub.id);
                            setOverallFeedbackDraft(sub.overallFeedback ?? '');
                            const initScores: Record<string, { score: number; feedback: string }> = {};
                            for (const g of sub.questionGrades) {
                              if (!g.isObjective) {
                                initScores[g.questionId] = {
                                  score: g.manualScore ?? 0,
                                  feedback: g.feedback ?? '',
                                };
                              }
                            }
                            setManualScoresDraft(initScores);
                          }
                        }}
                      >
                        {isOpen ? (locale === 'bn' ? 'বন্ধ' : 'Close') : locale === 'bn' ? 'গ্রেড করুন' : 'Grade'}
                      </Button>
                    </div>
                    {isOpen && (
                      <div className="border-t border-[#F1F5F9] pt-3 space-y-2.5">
                        {sub.questionGrades
                          .filter((g) => !g.isObjective)
                          .map((g) => (
                            <div key={g.questionId} className="rounded-lg bg-[#F8FAFC] p-3 space-y-1.5">
                              <p className="font-medium text-[#0F172A]">
                                {g.questionId} (max {g.maxMarks}m)
                              </p>
                              <p className="text-[#475569] whitespace-pre-wrap">
                                {Array.isArray(g.response) ? g.response.join(', ') : g.response || '(no answer)'}
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="number"
                                  min={0}
                                  max={g.maxMarks}
                                  step={0.5}
                                  value={manualScoresDraft[g.questionId]?.score ?? 0}
                                  onChange={(e) =>
                                    setManualScoresDraft((p) => ({
                                      ...p,
                                      [g.questionId]: {
                                        score: Math.max(0, Math.min(g.maxMarks, Number(e.target.value) || 0)),
                                        feedback: p[g.questionId]?.feedback ?? '',
                                      },
                                    }))
                                  }
                                  className="w-20 rounded border border-[#CBD5E1] bg-white px-2 py-1"
                                />
                                <input
                                  type="text"
                                  placeholder="Feedback"
                                  value={manualScoresDraft[g.questionId]?.feedback ?? ''}
                                  onChange={(e) =>
                                    setManualScoresDraft((p) => ({
                                      ...p,
                                      [g.questionId]: {
                                        score: p[g.questionId]?.score ?? 0,
                                        feedback: e.target.value,
                                      },
                                    }))
                                  }
                                  className="flex-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1"
                                />
                              </div>
                            </div>
                          ))}
                        <input
                          type="text"
                          value={overallFeedbackDraft}
                          onChange={(e) => setOverallFeedbackDraft(e.target.value)}
                          placeholder={locale === 'bn' ? 'সার্বিক মন্তব্য' : 'Overall feedback'}
                          className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5"
                        />
                        <Button variant="primary" size="sm" onClick={() => void handleSaveManualGrades(sub)}>
                          {locale === 'bn' ? 'গ্রেড সংরক্ষণ করুন' : 'Save grades'}
                        </Button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
