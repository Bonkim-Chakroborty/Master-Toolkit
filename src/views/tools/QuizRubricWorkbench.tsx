import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Info,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { saveWorkspaceArtifact } from '../../lib/supabase/artifacts';
import type { Json } from '../../lib/supabase/types';
import type { StructuredReport } from '../../utils/exportEngine';
import { readJsonStorage, removeStorageKey, writeJsonStorage } from '../../utils/storage';
import { Button } from '../../components/ui/Button';
import { ExportToolbar } from '../../components/export/ExportToolbar';

type QuestionType = 'practical' | 'mcq' | 'short_answer' | 'true_false';

interface QuizQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options?: string;
  points: number;
  rubric: string;
}

interface StoredQuizState {
  title: string;
  questions: QuizQuestion[];
  bank: QuizQuestion[];
}

const STORAGE_KEY = 'master_toolkit_quiz_rubric_v1';

const DEFAULT_QUESTION: QuizQuestion = {
  id: 'q-1',
  type: 'practical',
  prompt: 'Organize 5 sample files into a project folder structure and export a PDF summary.',
  points: 10,
  rubric: 'Clear folder naming (4), correct PDF export (3), zero missing files (3).',
};

const INITIAL_STATE: StoredQuizState = {
  title: 'Cohort Practical Assessment',
  questions: [DEFAULT_QUESTION],
  bank: [],
};

const QUESTION_TYPE_LABELS: Record<QuestionType, { en: string; bn: string }> = {
  practical: { en: 'Practical Task', bn: 'প্র্যাকটিক্যাল কাজ' },
  mcq: { en: 'Multiple Choice', bn: 'বহুনির্বাচনী (MCQ)' },
  short_answer: { en: 'Short Answer', bn: 'সংক্ষিপ্ত উত্তর' },
  true_false: { en: 'True / False', bn: 'সত্য / মিথ্যা' },
};

function isStoredQuizState(value: unknown): value is StoredQuizState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Partial<StoredQuizState>;
  return (
    typeof obj.title === 'string' &&
    Array.isArray(obj.questions) &&
    Array.isArray(obj.bank)
  );
}

export function QuizRubricWorkbench() {
  const { locale, pick, t } = useI18n();
  const { activeRole, can, user } = useAuth();
  const allowed = can('courses:manage');

  const [initial] = useState<StoredQuizState>(() =>
    readJsonStorage<StoredQuizState>(STORAGE_KEY, 1, INITIAL_STATE, isStoredQuizState)
  );
  const [assessmentTitle, setAssessmentTitle] = useState(initial.title || INITIAL_STATE.title);
  const [questions, setQuestions] = useState<QuizQuestion[]>(
    initial.questions.length > 0
      ? initial.questions.map((q) => ({ ...q, type: q.type ?? 'practical' }))
      : [DEFAULT_QUESTION]
  );
  const [bank, setBank] = useState<QuizQuestion[]>(
    initial.bank.map((q) => ({ ...q, type: q.type ?? 'practical' }))
  );
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    writeJsonStorage(STORAGE_KEY, 1, {
      title: assessmentTitle,
      questions,
      bank,
    });
  }, [assessmentTitle, bank, questions]);

  const totalPoints = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);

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

  const saveToBank = (q: QuizQuestion) => {
    if (!q.prompt.trim()) return;
    setBank((prev) => [
      { ...q, id: `bank-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
      ...prev.filter((item) => item.prompt.trim() !== q.prompt.trim()),
    ].slice(0, 30));
  };

  const reuseFromBank = (q: QuizQuestion) => {
    setQuestions((prev) => [
      ...prev,
      { ...q, id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
    ]);
  };

  const buildReport = useCallback((): StructuredReport => {
    return {
      title: assessmentTitle.trim() || 'Cohort Assessment Rubric',
      generatedAt: new Date().toISOString().slice(0, 10),
      locale,
      executiveSummary:
        locale === 'bn'
          ? `মোট প্রশ্ন: ${questions.length}। মোট নম্বর: ${totalPoints}।`
          : `Total questions: ${questions.length}. Total score: ${totalPoints} points.`,
      sections: [
        {
          heading: locale === 'bn' ? 'প্রশ্ন ও গ্রেডিং রুব্রিক' : 'Questions & Grading Rubric',
          table: {
            headers:
              locale === 'bn'
                ? ['#', 'ধরন', 'প্রশ্ন / কাজ', 'অপশন', 'নম্বর', 'রুব্রিক']
                : ['#', 'Type', 'Task / Prompt', 'Options', 'Points', 'Rubric Criteria'],
            rows: questions.map((q, i) => [
              String(i + 1),
              pick(QUESTION_TYPE_LABELS[q.type ?? 'practical']),
              q.prompt,
              q.options ?? '',
              String(q.points),
              q.rubric,
            ]),
          },
        },
      ],
    };
  }, [assessmentTitle, locale, pick, questions, totalPoints]);

  const handleSaveArtifact = useCallback(async () => {
    if (!user) return { ok: false, hint: t.phase2.common.saveSignInHint };
    const res = await saveWorkspaceArtifact({
      toolSlug: 'trainer-quiz-rubric',
      artifactType: 'client_report',
      title: assessmentTitle.trim() || 'Cohort Assessment Rubric',
      locale,
      payload: {
        kind: 'quiz_rubric',
        totalPoints,
        questions,
      } as unknown as Json,
    });
    if (res.ok) return { ok: true };
    if (res.errorCode === 'migration_missing') {
      return { ok: false, hint: t.phase2.common.saveMigrationHint };
    }
    if (res.errorCode === 'no_workspace') {
      return { ok: false, hint: t.phase2.common.saveNoWorkspaceHint };
    }
    if (res.errorCode === 'unauthenticated') {
      return { ok: false, hint: t.phase2.common.saveSignInHint };
    }
    return { ok: false, hint: res.errorMessage };
  }, [assessmentTitle, locale, questions, t, totalPoints, user]);

  const handleClear = () => {
    setAssessmentTitle(INITIAL_STATE.title);
    setQuestions([DEFAULT_QUESTION]);
    removeStorageKey(STORAGE_KEY);
    setBank([]);
    setConfirmClear(false);
  };

  if (!allowed) {
    return (
      <div className="space-y-6">
        <header className="pb-5 border-b border-[#E2E8F0]">
          <h1 className="text-2xl font-bold text-[#0F172A]">{t.nav.quizBuilder}</h1>
        </header>
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
          <Lock className="w-6 h-6 text-[#B45309] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F172A] mt-3">
            {t.phase2.common.restrictedTitle}
          </h2>
          <p className="text-sm text-[#475569] mt-2">
            {locale === 'bn'
              ? 'কুইজ ও রুব্রিক বিল্ডার শুধুমাত্র Admin / Trainer ও Super Admin ভূমিকার জন্য উন্মুক্ত।'
              : 'Trainer Quiz & Rubric Builder requires Admin / Trainer or Super Admin access.'}
          </p>
          <p className="text-xs font-mono text-[#64748B] mt-3">
            {locale === 'bn' ? 'সক্রিয় ভূমিকা' : 'Active role'}: {activeRole}
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <p className="text-xs font-medium text-[#4338CA] mb-1.5">
          {locale === 'bn'
            ? 'প্রশিক্ষক মূল্যায়ন · courses:manage'
            : 'Trainer Assessment · courses:manage'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {locale === 'bn' ? 'প্রশিক্ষক কুইজ ও রুব্রিক বিল্ডার' : 'Trainer Quiz & Rubric Builder'}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
          {locale === 'bn'
            ? 'ব্যাচের জন্য প্র্যাকটিক্যাল প্রশ্ন, MCQ, নম্বর ও গ্রেডিং রুব্রিক তৈরি করে DOCX / CSV / TXT ফরম্যাটে এক্সপোর্ট করুন।'
            : 'Author practical cohort assessments and grading rubrics, reuse saved questions from your local bank, and export DOCX, CSV, or TXT sheets.'}
        </p>
      </header>

      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 flex items-start gap-2.5 text-xs text-[#475569]">
        <Info className="w-4 h-4 text-[#4338CA] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {locale === 'bn'
            ? 'নোট: এই কুইজ ও প্রশ্নব্যাংক স্থানীয়ভাবে আপনার ব্রাউজারে সংরক্ষিত এবং এক্সপোর্টযোগ্য; এটি এখনও সার্ভারে শিক্ষার্থীদের জন্য সরাসরি প্রকাশিত (server-published) নয়।'
            : 'Note: Quizzes and your question bank are stored locally and exportable for cohorts. Live server-published student quiz delivery is not implemented yet.'}
        </span>
      </div>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <label className="flex-1 space-y-1.5 text-xs font-medium text-[#334155]">
          <span>{locale === 'bn' ? 'মূল্যায়নের শিরোনাম' : 'Assessment title'}</span>
          <input
            type="text"
            value={assessmentTitle}
            onChange={(e) => setAssessmentTitle(e.target.value)}
            className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
          />
        </label>
        <div className="flex items-center gap-4 shrink-0">
          <div>
            <p className="text-xs text-[#64748B]">
              {locale === 'bn' ? 'মোট নম্বর' : 'Total points'}
            </p>
            <p className="text-2xl font-bold text-[#0F172A] tabular-nums">{totalPoints}</p>
          </div>
          {confirmClear ? (
            <div className="flex items-center gap-1.5">
              <Button variant="danger" size="sm" onClick={handleClear}>
                {locale === 'bn' ? 'মুছে ফেলুন' : 'Confirm'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
                {locale === 'bn' ? 'বাতিল' : 'Cancel'}
              </Button>
            </div>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setConfirmClear(true)}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.phase2.common.clear}</span>
            </Button>
          )}
        </div>
      </section>

      <section className="space-y-3">
        {questions.map((q, idx) => (
          <article key={q.id} className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-semibold text-[#475569]">Q{idx + 1}</span>
                <select
                  aria-label={locale === 'bn' ? 'প্রশ্নের ধরন' : 'Question type'}
                  value={q.type ?? 'practical'}
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((item) =>
                        item.id === q.id
                          ? { ...item, type: e.target.value as QuestionType }
                          : item
                      )
                    )
                  }
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs text-[#0F172A]"
                >
                  {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map((typeKey) => (
                    <option key={typeKey} value={typeKey}>
                      {pick(QUESTION_TYPE_LABELS[typeKey])}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-[#334155]">
                  <span>{locale === 'bn' ? 'নম্বর' : 'Pts'}</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={q.points}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((item) =>
                          item.id === q.id
                            ? { ...item, points: Math.max(0, Number(e.target.value) || 0) }
                            : item
                        )
                      )
                    }
                    className="w-16 rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs"
                  />
                </label>
                <button
                  type="button"
                  disabled={idx === 0}
                  aria-label={locale === 'bn' ? 'উপরে নিন' : 'Move up'}
                  onClick={() => moveQuestion(idx, -1)}
                  className="p-1 text-[#64748B] hover:text-[#0F172A] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={idx === questions.length - 1}
                  aria-label={locale === 'bn' ? 'নিচে নিন' : 'Move down'}
                  onClick={() => moveQuestion(idx, 1)}
                  className="p-1 text-[#64748B] hover:text-[#0F172A] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  title={locale === 'bn' ? 'প্রশ্নব্যাংকে সংরক্ষণ করুন' : 'Save to local bank'}
                  aria-label={locale === 'bn' ? 'প্রশ্নব্যাংকে সংরক্ষণ করুন' : 'Save to local bank'}
                  onClick={() => saveToBank(q)}
                  className="p-1 text-[#4338CA] hover:text-[#312E81] cursor-pointer"
                >
                  <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
                </button>
                {questions.length > 1 && (
                  <button
                    type="button"
                    aria-label={locale === 'bn' ? 'প্রশ্ন মুছে ফেলুন' : 'Remove question'}
                    onClick={() => setQuestions((prev) => prev.filter((item) => item.id !== q.id))}
                    className="p-1 text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            <textarea
              rows={2}
              value={q.prompt}
              placeholder={
                locale === 'bn'
                  ? 'প্র্যাকটিক্যাল প্রশ্ন বা নির্দেশনা লিখুন'
                  : 'Write practical question or task prompt'
              }
              onChange={(e) =>
                setQuestions((prev) =>
                  prev.map((item) =>
                    item.id === q.id ? { ...item, prompt: e.target.value } : item
                  )
                )
              }
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
            {q.type === 'mcq' && (
              <input
                type="text"
                value={q.options ?? ''}
                placeholder={
                  locale === 'bn'
                    ? 'অপশনসমূহ কমা দিয়ে লিখুন (যেমন: A) ..., B) ..., C) ...)'
                    : 'Comma-separated options (e.g. A) ..., B) ..., C) ...)'
                }
                onChange={(e) =>
                  setQuestions((prev) =>
                    prev.map((item) =>
                      item.id === q.id ? { ...item, options: e.target.value } : item
                    )
                  )
                }
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs text-[#0F172A]"
              />
            )}
            <input
              type="text"
              value={q.rubric}
              placeholder={
                locale === 'bn' ? 'মূল্যায়ন রুব্রিক বা সঠিক উত্তর' : 'Scoring rubric criteria or answer key'
              }
              onChange={(e) =>
                setQuestions((prev) =>
                  prev.map((item) =>
                    item.id === q.id ? { ...item, rubric: e.target.value } : item
                  )
                )
              }
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-xs text-[#0F172A]"
            />
          </article>
        ))}

        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            setQuestions((prev) => [
              ...prev,
              {
                id: `q-${Date.now()}`,
                type: 'practical',
                prompt: '',
                points: 10,
                rubric: '',
              },
            ])
          }
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{locale === 'bn' ? 'নতুন প্রশ্ন যোগ করুন' : 'Add question'}</span>
        </Button>
      </section>

      {bank.length > 0 && (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            {locale === 'bn'
              ? `স্থানীয় প্রশ্নব্যাংক (${bank.length})`
              : `Local Question Bank (${bank.length})`}
          </h2>
          <ul className="divide-y divide-[#F1F5F9]">
            {bank.map((item) => (
              <li
                key={item.id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <span className="font-medium text-[#4338CA] mr-2">
                    {pick(QUESTION_TYPE_LABELS[item.type ?? 'practical'])} · {item.points} pts
                  </span>
                  <span className="text-[#0F172A]">{item.prompt}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="secondary" size="sm" onClick={() => reuseFromBank(item)}>
                    {locale === 'bn' ? 'যোগ করুন' : 'Reuse'}
                  </Button>
                  <button
                    type="button"
                    aria-label={locale === 'bn' ? 'ব্যাংক থেকে মুছুন' : 'Delete from bank'}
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
  );
}
