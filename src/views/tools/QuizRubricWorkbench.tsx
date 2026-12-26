import { useCallback, useState } from 'react';
import { Lock, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import type { StructuredReport } from '../../utils/exportEngine';
import { Button } from '../../components/ui/Button';
import { ExportToolbar } from '../../components/export/ExportToolbar';

interface QuizQuestion {
  id: string;
  prompt: string;
  points: number;
  rubric: string;
}

export function QuizRubricWorkbench() {
  const { locale, t } = useI18n();
  const { activeRole, can } = useAuth();
  const allowed = can('courses:manage');

  const [assessmentTitle, setAssessmentTitle] = useState('Cohort Practical Assessment');
  const [questions, setQuestions] = useState<QuizQuestion[]>([
    {
      id: 'q-1',
      prompt: 'Organize 5 sample files into a project folder structure and export a PDF summary.',
      points: 10,
      rubric: 'Clear folder naming (4), correct PDF export (3), zero missing files (3).',
    },
  ]);

  const totalPoints = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);

  const buildReport = useCallback((): StructuredReport => {
    return {
      title: assessmentTitle.trim() || 'Cohort Assessment Rubric',
      generatedAt: new Date().toISOString().slice(0, 10),
      locale,
      executiveSummary: `Total questions: ${questions.length}. Total score: ${totalPoints} points.`,
      sections: [
        {
          heading: 'Questions & Grading Rubric',
          table: {
            headers: ['#', 'Task / Prompt', 'Points', 'Rubric Criteria'],
            rows: questions.map((q, i) => [String(i + 1), q.prompt, String(q.points), q.rubric]),
          },
        },
      ],
    };
  }, [assessmentTitle, locale, questions, totalPoints]);

  if (!allowed) {
    return (
      <div className="space-y-6">
        <header className="pb-5 border-b border-[#E2E8F0]">
          <h1 className="text-2xl font-bold text-[#0F172A]">{t.nav.quizBuilder}</h1>
        </header>
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
          <Lock className="w-6 h-6 text-[#B45309] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F172A] mt-3">{t.phase2.common.restrictedTitle}</h2>
          <p className="text-sm text-[#475569] mt-2">
            {locale === 'bn'
              ? 'কুইজ ও রুব্রিক বিল্ডার শুধুমাত্র Admin / Trainer ও Super Admin ভূমিকার জন্য উন্মুক্ত।'
              : 'Trainer Quiz & Rubric Builder requires Admin / Trainer or Super Admin access.'}
          </p>
          <p className="text-xs font-mono text-[#64748B] mt-3">Active role: {activeRole}</p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <p className="text-xs font-medium text-[#4338CA] mb-1.5">
          {locale === 'bn' ? 'প্রশিক্ষক মূল্যায়ন · courses:manage' : 'Trainer Assessment · courses:manage'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {locale === 'bn' ? 'প্রশিক্ষক কুইজ ও রুব্রিক বিল্ডার' : 'Trainer Quiz & Rubric Builder'}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
          {locale === 'bn'
            ? 'ব্যাচের জন্য প্র্যাকটিক্যাল প্রশ্ন, নম্বর ও গ্রেডিং রুব্রিক তৈরি করে DOCX / CSV / TXT ফরম্যাটে এক্সপোর্ট করুন।'
            : 'Author practical cohort assessments and grading rubrics, then export printable DOCX, CSV, or TXT sheets.'}
        </p>
      </header>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <label className="flex-1 space-y-1.5 text-xs font-medium text-[#334155]">
          <span>Assessment title</span>
          <input
            type="text"
            value={assessmentTitle}
            onChange={(e) => setAssessmentTitle(e.target.value)}
            className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
          />
        </label>
        <div className="shrink-0">
          <p className="text-xs text-[#64748B]">Total points</p>
          <p className="text-2xl font-bold text-[#0F172A] tabular-nums">{totalPoints}</p>
        </div>
      </section>

      <section className="space-y-3">
        {questions.map((q, idx) => (
          <article key={q.id} className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-[#475569]">Q{idx + 1}</span>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-[#334155]">
                  <span>Pts</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={q.points}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((item) =>
                          item.id === q.id ? { ...item, points: Number(e.target.value) || 0 } : item
                        )
                      )
                    }
                    className="w-16 rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs"
                  />
                </label>
                {questions.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remove question"
                    onClick={() => setQuestions((prev) => prev.filter((item) => item.id !== q.id))}
                    className="text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            <textarea
              rows={2}
              value={q.prompt}
              placeholder="Write practical question or task prompt"
              onChange={(e) =>
                setQuestions((prev) =>
                  prev.map((item) => (item.id === q.id ? { ...item, prompt: e.target.value } : item))
                )
              }
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
            <input
              type="text"
              value={q.rubric}
              placeholder="Scoring rubric criteria"
              onChange={(e) =>
                setQuestions((prev) =>
                  prev.map((item) => (item.id === q.id ? { ...item, rubric: e.target.value } : item))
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
              { id: `q-${Date.now()}`, prompt: '', points: 10, rubric: '' },
            ])
          }
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{locale === 'bn' ? 'নতুন প্রশ্ন যোগ করুন' : 'Add question'}</span>
        </Button>
      </section>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-4">
        <ExportToolbar filenameBase={assessmentTitle || 'quiz-rubric'} buildReport={buildReport} />
      </section>
    </div>
  );
}
