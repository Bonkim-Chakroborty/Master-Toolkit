import { useState } from 'react';
import { Download, Lock, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { analyzeEmailSubject } from '../../utils/toolkitHelpers';
import { downloadCsv, rowsToCsvString } from '../../utils/exportEngine';
import { Button } from '../../components/ui/Button';

interface EmailStep {
  id: string;
  day: string;
  segment: string;
  subject: string;
  previewText: string;
}

export function EmailSequenceWorkbench() {
  const { locale, t } = useI18n();
  const { activeRole, can } = useAuth();
  const allowed = can('tools:marketing');

  const [steps, setSteps] = useState<EmailStep[]>([
    {
      id: 'step-1',
      day: 'Day 0',
      segment: 'New leads',
      subject: 'Welcome! Here is your checklist',
      previewText: 'Start with these 3 quick wins today.',
    },
  ]);

  if (!allowed) {
    return (
      <div className="space-y-6">
        <header className="pb-5 border-b border-[#E2E8F0]">
          <h1 className="text-2xl font-bold text-[#0F172A]">{t.nav.emailSequence}</h1>
        </header>
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
          <Lock className="w-6 h-6 text-[#B45309] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F172A] mt-3">{t.phase2.common.restrictedTitle}</h2>
          <p className="text-sm text-[#475569] mt-2">{t.phase2.common.restrictedBody}</p>
          <p className="text-xs font-mono text-[#64748B] mt-3">Active role: {activeRole}</p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <p className="text-xs font-medium text-[#0F766E] mb-1.5">
          {locale === 'bn' ? 'ডিজিটাল মার্কেটিং · ইমেইল' : 'Digital Marketing · Email'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {locale === 'bn' ? 'ইমেইল সিকোয়েন্স প্ল্যানার' : 'Email Sequence Planner'}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
          {locale === 'bn'
            ? 'ইমেইল পাঠানোর সময়সূচি সাজান এবং সাবজেক্ট লাইনের দৈর্ঘ্য ও স্প্যাম-শব্দ পরীক্ষা করুন।'
            : 'Plan multi-step email cadences with live subject line length and spam-trigger hygiene checks.'}
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="primary"
          size="sm"
          onClick={() =>
            setSteps((prev) => [
              ...prev,
              {
                id: `step-${Date.now()}`,
                day: `Day ${prev.length * 3}`,
                segment: 'Active subscribers',
                subject: '',
                previewText: '',
              },
            ])
          }
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{locale === 'bn' ? 'নতুন ধাপ যোগ করুন' : 'Add email step'}</span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            downloadCsv(
              'email-sequence-plan',
              rowsToCsvString(
                ['Send Window', 'Segment', 'Subject', 'Preview Text', 'Chars'],
                steps.map((s) => [s.day, s.segment, s.subject, s.previewText, String(s.subject.trim().length)])
              )
            )
          }
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>CSV</span>
        </Button>
      </div>

      <section className="space-y-4">
        {steps.map((step, idx) => {
          const check = analyzeEmailSubject(step.subject);
          const badgeClass =
            check.status === 'optimal'
              ? 'text-[#15803D]'
              : check.status === 'long'
                ? 'text-[#B91C1C]'
                : 'text-[#B45309]';
          return (
            <article key={step.id} className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#475569]">
                  Step {idx + 1}
                </span>
                {steps.length > 1 && (
                  <button
                    type="button"
                    aria-label="Remove step"
                    onClick={() => setSteps((prev) => prev.filter((s) => s.id !== step.id))}
                    className="text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-medium text-[#334155]">
                  <span>Send window</span>
                  <input
                    type="text"
                    value={step.day}
                    onChange={(e) =>
                      setSteps((prev) => prev.map((s) => (s.id === step.id ? { ...s, day: e.target.value } : s)))
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-sm"
                  />
                </label>
                <label className="space-y-1 text-xs font-medium text-[#334155]">
                  <span>Audience segment</span>
                  <input
                    type="text"
                    value={step.segment}
                    onChange={(e) =>
                      setSteps((prev) =>
                        prev.map((s) => (s.id === step.id ? { ...s, segment: e.target.value } : s))
                      )
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-sm"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs font-medium text-[#334155]">
                <span className="flex items-center justify-between gap-2">
                  <span>Subject line</span>
                  <span className={`font-mono ${badgeClass}`}>
                    {check.charCount} chars · {check.status}
                  </span>
                </span>
                <input
                  type="text"
                  value={step.subject}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((s) => (s.id === step.id ? { ...s, subject: e.target.value } : s))
                    )
                  }
                  placeholder="Write a concise, clear subject line (25–60 chars)"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1 text-xs font-medium text-[#334155]">
                <span>Preview text</span>
                <input
                  type="text"
                  value={step.previewText}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((s) => (s.id === step.id ? { ...s, previewText: e.target.value } : s))
                    )
                  }
                  placeholder="Complements the subject line inside the inbox preview"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </label>

              {(check.spamMatches.length > 0 || check.hasExcessivePunctuation || check.allCapsRatio > 0.5) && (
                <p className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2">
                  Hygiene warnings:{' '}
                  {[
                    check.spamMatches.length > 0 ? `spam terms (${check.spamMatches.join(', ')})` : '',
                    check.hasExcessivePunctuation ? 'repeated punctuation (!!/??)' : '',
                    check.allCapsRatio > 0.5 ? 'heavy ALL CAPS' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
