import { useEffect, useState } from 'react';
import { Check, Copy, Lock, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { getActiveSessionAccessToken } from '../../lib/supabase/artifacts';
import {
  buildWorkspaceHeaders,
  getActiveWorkspaceId,
  isWorkspaceForbiddenResponse,
  notifyWorkspaceForbidden,
} from '../../lib/workspace/activeWorkspace';
import { analyzeEmailSubject } from '../../utils/toolkitHelpers';
import { copyTextToClipboard } from '../../utils/clipboard';
import { rowsToCsvString, type StructuredReport } from '../../utils/exportEngine';
import { readJsonStorage, removeStorageKey, writeJsonStorage } from '../../utils/storage';
import { ExportToolbar } from '../../components/export/ExportToolbar';
import { Button } from '../../components/ui/Button';
import { ConfirmInline } from '../../components/ui/ConfirmInline';

interface EmailStep {
  id: string;
  day: string;
  segment: string;
  subject: string;
  previewText: string;
}

const STORAGE_KEY = 'master_toolkit_email_sequence_v1';

const DEFAULT_STEPS: EmailStep[] = [
  {
    id: 'step-1',
    day: 'Day 0',
    segment: 'New leads',
    subject: 'Welcome! Here is your checklist',
    previewText: 'Start with these 3 quick wins today.',
  },
];

interface EmailSequenceWorkbenchProps {
  onOpenAuthModal?: () => void;
}

export function EmailSequenceWorkbench({ onOpenAuthModal }: EmailSequenceWorkbenchProps) {
  const { locale, t } = useI18n();
  const { activeRole, can, user } = useAuth();
  const allowed = can('tools:marketing');

  const [steps, setSteps] = useState<EmailStep[]>(() =>
    readJsonStorage<EmailStep[]>(STORAGE_KEY, 1, DEFAULT_STEPS)
  );
  const [aiTopic, setAiTopic] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    writeJsonStorage(STORAGE_KEY, 1, steps);
  }, [steps]);

  const handleCopySubject = async (id: string, subject: string) => {
    const res = await copyTextToClipboard(subject);
    setCopiedId(res.ok ? id : `${id}:err`);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleClear = () => {
    removeStorageKey(STORAGE_KEY);
    setSteps(DEFAULT_STEPS);
    setAiFeedback(null);
    setConfirmReset(false);
  };

  const handleAiDraft = async () => {
    setAiFeedback(null);
    if (aiTopic.trim().length < 3) {
      setAiFeedback({
        tone: 'err',
        text:
          locale === 'bn'
            ? 'এআই ড্রাফটের জন্য ক্যাম্পেইন বিষয় অন্তত ৩ অক্ষরে লিখুন।'
            : 'Enter a campaign topic (min 3 characters) to draft a sequence.',
      });
      return;
    }
    if (!user) {
      setAiFeedback({
        tone: 'err',
        text: locale === 'bn' ? 'এআই ড্রাফটের জন্য সাইন ইন করুন।' : 'Sign in to use AI sequence drafting.',
      });
      onOpenAuthModal?.();
      return;
    }
    const token = await getActiveSessionAccessToken();
    if (!token) {
      setAiFeedback({
        tone: 'err',
        text: locale === 'bn' ? 'সেশন টোকেন পাওয়া যায়নি।' : 'No active session token found.',
      });
      return;
    }
    setAiBusy(true);
    try {
      const activeWsId = getActiveWorkspaceId();
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: buildWorkspaceHeaders(token, activeWsId),
        body: JSON.stringify({
          mode: 'email_sequence',
          product: aiTopic.trim(),
          audience: steps[0]?.segment || 'Subscribers',
          tone: 'professional',
          language: locale,
          count: 4,
          context: '',
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        code?: string;
        items?: Array<Record<string, unknown>>;
      };
      if (!res.ok || !Array.isArray(json.items)) {
        if (isWorkspaceForbiddenResponse(res.status, json.code)) {
          notifyWorkspaceForbidden({ code: json.code, message: json.error, workspaceId: activeWsId });
        }
        setAiFeedback({
          tone: 'err',
          text:
            json.error ||
            (locale === 'bn'
              ? 'এআই ড্রাফট ব্যর্থ হয়েছে। GEMINI_API_KEY কনফিগারেশন যাচাই করুন।'
              : 'AI draft failed. Verify GEMINI_API_KEY is configured on the server.'),
        });
        return;
      }
      const next: EmailStep[] = json.items.map((item, idx) => ({
        id: `ai-step-${Date.now()}-${idx}`,
        day: `Day ${Number(item.dayOffset ?? idx * 3)}`,
        segment: String(item.stage ?? 'Subscribers'),
        subject: String(item.subject ?? ''),
        previewText: String(item.previewText ?? ''),
      }));
      setSteps(next);
      setAiFeedback({
        tone: 'ok',
        text:
          locale === 'bn'
            ? `${next.length}টি এআই ইমেইল ধাপ তৈরি হয়েছে।`
            : `Drafted ${next.length} email steps.`,
      });
    } catch {
      setAiFeedback({
        tone: 'err',
        text:
          locale === 'bn'
            ? 'নেটওয়ার্ক ত্রুটি ঘটেছে।'
            : 'Network error while reaching /api/ai/generate.',
      });
    } finally {
      setAiBusy(false);
    }
  };

  const buildReport = (): StructuredReport => ({
    title: locale === 'bn' ? 'ইমেইল সিকোয়েন্স প্ল্যান' : 'Email Sequence Plan',
    locale,
    sections: [
      {
        heading: locale === 'bn' ? 'সিকোয়েন্স ধাপসমূহ' : 'Sequence Steps',
        table: {
          headers: ['Send Window', 'Segment', 'Subject', 'Preview Text', 'Chars'],
          rows: steps.map((s) => [
            s.day,
            s.segment,
            s.subject,
            s.previewText,
            String(s.subject.trim().length),
          ]),
        },
      },
    ],
  });

  if (!allowed) {
    return (
      <div className="space-y-6">
        <header className="pb-5 border-b border-[#E2E8F0]">
          <h1 className="text-2xl font-bold text-[#0F172A]">{t.nav.emailSequence}</h1>
        </header>
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
          <Lock className="w-6 h-6 text-[#B45309] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F172A] mt-3">
            {t.phase2.common.restrictedTitle}
          </h2>
          <p className="text-sm text-[#475569] mt-2">{t.phase2.common.restrictedBody}</p>
          <p className="text-xs font-mono text-[#64748B] mt-3">
            {t.phase2.exports.activeRoleLabel} {activeRole}
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div>
          <p className="text-xs font-medium text-[#0F766E] mb-1.5">
            {locale === 'bn' ? 'ডিজিটাল মার্কেটিং · ইমেইল' : 'Digital Marketing · Email'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {locale === 'bn' ? 'ইমেইল সিকোয়েন্স প্ল্যানার' : 'Email Sequence Planner'}
          </h1>
          <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
            {locale === 'bn'
              ? 'ইমেইল পাঠানোর সময়সূচি সাজান, সাবজেক্ট লাইন কপি করুন, স্প্যাম-শব্দ যাচাই করুন এবং রিপোর্ট এক্সপোর্ট করুন।'
              : 'Plan multi-step email cadences with local persistence, subject hygiene checks, AI drafting, and multi-format export.'}
          </p>
        </div>

        <ExportToolbar
          filenameBase="email-sequence-plan"
          buildReport={buildReport}
          jsonPayload={() => steps}
          csvOverride={() =>
            rowsToCsvString(
              ['Send Window', 'Segment', 'Subject', 'Preview Text', 'Chars'],
              steps.map((s) => [
                s.day,
                s.segment,
                s.subject,
                s.previewText,
                String(s.subject.trim().length),
              ])
            )
          }
        />
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E2E8F0] rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <input
            type="text"
            value={aiTopic}
            onChange={(e) => setAiTopic(e.target.value)}
            placeholder={
              locale === 'bn'
                ? 'এআই ড্রাফটের বিষয় (যেমন: নতুন কোর্স অনবোর্ডিং)'
                : 'Topic for optional AI draft (e.g. SaaS onboarding)'
            }
            className="flex-1 min-w-[200px] h-9 px-3 text-xs border border-[#CBD5E1] rounded-lg"
          />
          <Button
            variant="secondary"
            size="sm"
            disabled={aiBusy}
            onClick={() => void handleAiDraft()}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {aiBusy
                ? locale === 'bn'
                  ? 'তৈরি হচ্ছে...'
                  : 'Drafting...'
                : locale === 'bn'
                  ? 'এআই সিকোয়েন্স'
                  : 'AI Draft'}
            </span>
          </Button>
        </div>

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
                  segment: locale === 'bn' ? 'সক্রিয় সাবস্ক্রাইবার' : 'Active subscribers',
                  subject: '',
                  previewText: '',
                },
              ])
            }
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{locale === 'bn' ? 'নতুন ধাপ' : 'Add step'}</span>
          </Button>
          {confirmReset ? (
            <ConfirmInline
              message={
                locale === 'bn' ? 'সিকোয়েন্স রিসেট করবেন?' : 'Reset email sequence?'
              }
              confirmLabel={locale === 'bn' ? 'হ্যাঁ, রিসেট' : 'Confirm reset'}
              cancelLabel={locale === 'bn' ? 'বাতিল' : 'Cancel'}
              onConfirm={handleClear}
              onCancel={() => setConfirmReset(false)}
            />
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setConfirmReset(true)}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{locale === 'bn' ? 'রিসেট' : 'Reset'}</span>
            </Button>
          )}
        </div>
      </div>

      {aiFeedback && (
        <p
          role="status"
          className={`text-xs px-3 py-2 rounded-lg border ${
            aiFeedback.tone === 'ok'
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          {aiFeedback.text}
        </p>
      )}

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
            <article
              key={step.id}
              className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#475569]">
                  {locale === 'bn' ? `ধাপ ${idx + 1}` : `Step ${idx + 1}`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!step.subject.trim()}
                    onClick={() => void handleCopySubject(step.id, step.subject)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
                  >
                    {copiedId === step.id ? (
                      <Check className="w-3 h-3 text-[#15803D]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span>
                      {copiedId === step.id
                        ? t.phase2.common.copied
                        : copiedId === `${step.id}:err`
                          ? locale === 'bn'
                            ? 'ব্যর্থ'
                            : 'Failed'
                          : locale === 'bn'
                            ? 'সাবজেক্ট কপি'
                            : 'Copy subject'}
                    </span>
                  </button>
                  {steps.length > 1 && (
                    <button
                      type="button"
                      aria-label={locale === 'bn' ? 'ধাপ মুছুন' : 'Remove step'}
                      onClick={() => setSteps((prev) => prev.filter((s) => s.id !== step.id))}
                      className="text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-medium text-[#334155]">
                  <span>{locale === 'bn' ? 'পাঠানোর সময়' : 'Send window'}</span>
                  <input
                    type="text"
                    value={step.day}
                    onChange={(e) =>
                      setSteps((prev) =>
                        prev.map((s) => (s.id === step.id ? { ...s, day: e.target.value } : s))
                      )
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-sm"
                  />
                </label>
                <label className="space-y-1 text-xs font-medium text-[#334155]">
                  <span>{locale === 'bn' ? 'অডিয়েন্স সেগমেন্ট' : 'Audience segment'}</span>
                  <input
                    type="text"
                    value={step.segment}
                    onChange={(e) =>
                      setSteps((prev) =>
                        prev.map((s) =>
                          s.id === step.id ? { ...s, segment: e.target.value } : s
                        )
                      )
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-sm"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs font-medium text-[#334155]">
                <span className="flex items-center justify-between gap-2">
                  <span>{locale === 'bn' ? 'সাবজেক্ট লাইন' : 'Subject line'}</span>
                  <span className={`font-mono ${badgeClass}`}>
                    {check.charCount} {locale === 'bn' ? 'অক্ষর' : 'chars'} · {check.status}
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
                  placeholder={
                    locale === 'bn'
                      ? 'সংক্ষিপ্ত ও স্পষ্ট সাবজেক্ট লিখুন (২৫–৬০ অক্ষর)'
                      : 'Write a concise, clear subject line (25–60 chars)'
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1 text-xs font-medium text-[#334155]">
                <span>{locale === 'bn' ? 'প্রিভিউ টেক্সট' : 'Preview text'}</span>
                <input
                  type="text"
                  value={step.previewText}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((s) =>
                        s.id === step.id ? { ...s, previewText: e.target.value } : s
                      )
                    )
                  }
                  placeholder={
                    locale === 'bn'
                      ? 'ইনবক্স প্রিভিউয়ে সাবজেক্টের সহায়ক লাইন'
                      : 'Complements the subject line inside the inbox preview'
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </label>

              {(check.spamMatches.length > 0 ||
                check.hasExcessivePunctuation ||
                check.allCapsRatio > 0.5) && (
                <p className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2">
                  {locale === 'bn' ? 'সতর্কতা: ' : 'Hygiene warnings: '}
                  {[
                    check.spamMatches.length > 0
                      ? locale === 'bn'
                        ? `স্প্যাম শব্দ (${check.spamMatches.join(', ')})`
                        : `spam terms (${check.spamMatches.join(', ')})`
                      : '',
                    check.hasExcessivePunctuation
                      ? locale === 'bn'
                        ? 'অতিরিক্ত যতিচিহ্ন (!!/??)'
                        : 'repeated punctuation (!!/??)'
                      : '',
                    check.allCapsRatio > 0.5
                      ? locale === 'bn'
                        ? 'অতিরিক্ত বড় হাতের অক্ষর (ALL CAPS)'
                        : 'heavy ALL CAPS'
                      : '',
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
