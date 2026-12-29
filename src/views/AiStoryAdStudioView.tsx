import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Lock,
  LogIn,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../lib/auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import {
  getActiveSessionAccessToken,
  saveWorkspaceArtifact,
  type WorkspaceArtifactRow,
} from '../lib/supabase/artifacts';
import {
  buildWorkspaceHeaders,
  getActiveWorkspaceId,
  isWorkspaceForbiddenResponse,
  notifyWorkspaceForbidden,
} from '../lib/workspace/activeWorkspace';
import type { Json } from '../lib/supabase/types';
import { copyTextToClipboard } from '../utils/clipboard';
import type { StructuredReport } from '../utils/exportEngine';
import { Button } from '../components/ui/Button';
import { ExportToolbar } from '../components/export/ExportToolbar';

type AiCopyMode =
  | 'hooks'
  | 'facebook_ads'
  | 'ctas'
  | 'reels_story'
  | 'visual_prompts';

type AiTone = 'professional' | 'energetic' | 'empathetic' | 'urgent';

interface AiStatusResponse {
  configured: boolean;
  provider: string;
  model: string;
}

interface AiGenerationResult {
  mode: AiCopyMode;
  model: string;
  language: 'en' | 'bn';
  summary: string;
  items: Record<string, unknown>[];
  generatedAt: string;
  workspaceId?: string;
  role?: string;
}

interface AiStoryAdStudioViewProps {
  onOpenAuthModal: () => void;
  loadedArtifact?: WorkspaceArtifactRow | null;
  onClearLoadedArtifact?: () => void;
}

const MODES: readonly AiCopyMode[] = [
  'hooks',
  'facebook_ads',
  'ctas',
  'reels_story',
  'visual_prompts',
];

const TONES: readonly AiTone[] = ['professional', 'energetic', 'empathetic', 'urgent'];

function itemToCopyText(item: Record<string, unknown>): string {
  return Object.entries(item)
    .filter(([, value]) => value !== null && value !== undefined && String(value).trim().length > 0)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join('\n');
}

function asText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

export function AiStoryAdStudioView({
  onOpenAuthModal,
  loadedArtifact,
  onClearLoadedArtifact,
}: AiStoryAdStudioViewProps) {
  const { t, locale } = useI18n();
  const { user, activeRole, can } = useAuth();
  const roleAllowed = can('tools:marketing') || can('tools:web_dev');

  const [aiStatus, setAiStatus] = useState<AiStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [mode, setMode] = useState<AiCopyMode>('hooks');
  const [product, setProduct] = useState('');
  const [audience, setAudience] = useState('');
  const [tone, setTone] = useState<AiTone>('professional');
  const [outputLang, setOutputLang] = useState<'en' | 'bn'>(locale);
  const [count, setCount] = useState(4);
  const [context, setContext] = useState('');

  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AiGenerationResult | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => {
    setOutputLang(locale);
  }, [locale]);

  useEffect(() => {
    if (!loadedArtifact || loadedArtifact.artifact_type !== 'ai_copy') return;
    const payload = loadedArtifact.payload as Record<string, unknown> | null;
    if (!payload || typeof payload !== 'object') return;
    const loadedMode = typeof payload.mode === 'string' && MODES.includes(payload.mode as AiCopyMode)
      ? (payload.mode as AiCopyMode)
      : 'hooks';
    setMode(loadedMode);
    if (typeof payload.product === 'string') setProduct(payload.product);
    if (typeof payload.audience === 'string') setAudience(payload.audience);
    if (typeof payload.tone === 'string' && TONES.includes(payload.tone as AiTone)) {
      setTone(payload.tone as AiTone);
    }
    if (Array.isArray(payload.items)) {
      setResult({
        mode: loadedMode,
        model: typeof payload.model === 'string' ? payload.model : 'saved-artifact',
        language: loadedArtifact.locale === 'bn' ? 'bn' : 'en',
        summary: typeof payload.summary === 'string' ? payload.summary : '',
        items: payload.items as Record<string, unknown>[],
        generatedAt:
          typeof payload.generatedAt === 'string'
            ? payload.generatedAt
            : loadedArtifact.updated_at,
      });
    }
    onClearLoadedArtifact?.();
  }, [loadedArtifact, onClearLoadedArtifact]);

  useEffect(() => {
    let active = true;
    setStatusLoading(true);
    fetch('/api/ai/status', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as AiStatusResponse;
      })
      .then((data) => {
        if (active) setAiStatus(data);
      })
      .catch(() => {
        if (active) setAiStatus(null);
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const canGenerateLive = Boolean(user) && roleAllowed && aiStatus?.configured === true;

  const handleCopyItem = useCallback(
    async (idx: number, item: Record<string, unknown>) => {
      setCopyError(null);
      const res = await copyTextToClipboard(itemToCopyText(item));
      if (res.ok) {
        setCopiedIndex(idx);
        window.setTimeout(() => setCopiedIndex((prev) => (prev === idx ? null : prev)), 2000);
      } else {
        setCopyError(
          locale === 'bn'
            ? 'ক্লিপবোর্ডে কপি করা যায়নি। অনুগ্রহ করে ম্যানুয়ালি কপি করুন।'
            : 'Could not copy to clipboard. Please copy manually.'
        );
      }
    },
    [locale]
  );

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generating) return;
    setErrorMsg(null);

    if (product.trim().length < 3 || audience.trim().length < 3) {
      setErrorMsg(t.phase2.aiCopy.validationError);
      return;
    }

    if (!user) {
      setErrorMsg(t.phase2.aiCopy.authGateBody);
      return;
    }

    if (!roleAllowed) {
      setErrorMsg(t.phase2.aiCopy.roleDenied);
      return;
    }

    setGenerating(true);
    try {
      const token = await getActiveSessionAccessToken();
      if (!token) {
        setErrorMsg(t.phase2.aiCopy.authGateBody);
        return;
      }

      const activeWsId = getActiveWorkspaceId();
      const response = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: buildWorkspaceHeaders(token, activeWsId),
        body: JSON.stringify({
          mode,
          product: product.trim(),
          audience: audience.trim(),
          tone,
          language: outputLang,
          count,
          context: context.trim(),
        }),
      });

      const body = (await response.json().catch(() => null)) as
        | (AiGenerationResult & { error?: string; code?: string })
        | null;

      if (!response.ok || !body || !Array.isArray(body.items)) {
        if (isWorkspaceForbiddenResponse(response.status, body?.code)) {
          notifyWorkspaceForbidden({ code: body?.code, message: body?.error, workspaceId: activeWsId });
        }
        const message =
          body?.error || `${t.phase2.aiCopy.errorPrefix} (HTTP ${response.status})`;
        setErrorMsg(message);
        return;
      }

      setResult(body);
    } catch {
      setErrorMsg(`${t.phase2.aiCopy.errorPrefix}: network error`);
    } finally {
      setGenerating(false);
    }
  };

  const buildReport = useCallback((): StructuredReport => {
    const modeTitle = t.phase2.aiCopy.modes[result?.mode ?? mode];
    const items = result?.items ?? [];
    const headers =
      items.length > 0 ? Object.keys(items[0] ?? {}) : ['Item'];
    const rows = items.map((entry) => headers.map((k) => asText(entry[k])));

    return {
      title: `${t.phase2.aiCopy.title} — ${modeTitle}`,
      subtitle: product.trim() || undefined,
      preparedBy: user?.fullName || user?.email || 'Master Toolkit',
      generatedAt: (result?.generatedAt ?? new Date().toISOString()).slice(0, 10),
      locale: result?.language ?? outputLang,
      executiveSummary:
        result?.summary ||
        `${modeTitle} (${items.length}) — ${audience.trim()}`,
      sections: [
        {
          heading: t.phase2.aiCopy.resultHeading,
          table:
            rows.length > 0
              ? { headers, rows }
              : undefined,
        },
      ],
    };
  }, [audience, mode, outputLang, product, result, t, user]);

  const handleSave = useCallback(async () => {
    if (!result) return { ok: false, hint: t.phase2.common.exportError };
    if (!user) return { ok: false, hint: t.phase2.common.saveSignInHint };

    const title = `${t.phase2.aiCopy.modes[result.mode]}: ${product.trim().slice(0, 60)}`;
    const saveRes = await saveWorkspaceArtifact({
      toolSlug: 'ad-copy-matrix',
      artifactType: 'ai_copy',
      title,
      locale: result.language,
      payload: {
        mode: result.mode,
        product: product.trim(),
        audience: audience.trim(),
        tone,
        model: result.model,
        summary: result.summary,
        items: result.items,
        generatedAt: result.generatedAt,
      } as unknown as Json,
    });

    if (saveRes.ok) return { ok: true };
    if (saveRes.errorCode === 'migration_missing') {
      return { ok: false, hint: t.phase2.common.saveMigrationHint };
    }
    if (saveRes.errorCode === 'no_workspace') {
      return { ok: false, hint: t.phase2.common.saveNoWorkspaceHint };
    }
    if (saveRes.errorCode === 'unauthenticated') {
      return { ok: false, hint: t.phase2.common.saveSignInHint };
    }
    return { ok: false, hint: saveRes.errorMessage || t.phase2.common.exportError };
  }, [audience, product, result, t, tone, user]);

  const modeSummaryCards = useMemo(() => {
    if (!result) return [];
    return result.items;
  }, [result]);

  if (!roleAllowed) {
    return (
      <div className="space-y-6">
        <header>
          <p className="text-xs font-medium text-[#2563EB] tracking-wide uppercase">
            {t.phase2.aiCopy.eyebrow}
          </p>
          <h1 className="text-2xl font-semibold text-[#0F172A] mt-1">
            {t.phase2.aiCopy.title}
          </h1>
          <p className="text-sm text-[#475569] mt-1 max-w-2xl">
            {t.phase2.aiCopy.subtitle}
          </p>
        </header>

        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
          <div className="w-11 h-11 rounded-lg bg-[#FEF3C7] text-[#B45309] flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[#0F172A] mt-4">
            {t.phase2.common.restrictedTitle}
          </h2>
          <p className="text-sm text-[#475569] mt-2 leading-relaxed">
            {t.phase2.common.restrictedBody}
          </p>
          <p className="text-xs font-mono text-[#64748B] mt-3">
            Active role: {activeRole}
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#E2E8F0] flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8] mb-1.5">
            {t.phase2.aiCopy.eyebrow}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {t.phase2.aiCopy.title}
          </h1>
          <p className="text-sm text-[#475569] mt-1.5 max-w-2xl leading-relaxed">
            {t.phase2.aiCopy.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 pt-1">
          {!statusLoading && aiStatus && (
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border ${
                aiStatus.configured
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                  : 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  aiStatus.configured ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                }`}
                aria-hidden="true"
              />
              <span>
                {aiStatus.configured
                  ? t.phase2.aiCopy.providerReadyLabel
                  : t.phase2.aiCopy.providerMissingLabel}
              </span>
            </span>
          )}
        </div>
      </header>

      {/* Honest provider missing banner (no API key input form) */}
      {!statusLoading && aiStatus && !aiStatus.configured && (
        <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-sm text-[#92400E]">
            <p className="font-semibold">{t.phase2.aiCopy.providerMissingLabel}</p>
            <p className="mt-0.5">{t.phase2.aiCopy.providerMissingDesc}</p>
          </div>
        </div>
      )}

      {/* Auth gate banner when signed out */}
      {!user && (
        <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm text-[#1E3A8A]">
              <p className="font-semibold">{t.phase2.aiCopy.authGateTitle}</p>
              <p className="mt-0.5">{t.phase2.aiCopy.authGateBody}</p>
            </div>
          </div>
          <Button variant="primary" size="sm" onClick={onOpenAuthModal} className="shrink-0">
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>{t.phase2.common.signInAction}</span>
          </Button>
        </div>
      )}

      {/* Mode tabs */}
      <div className="flex flex-wrap gap-1 border-b border-[#E2E8F0]" role="tablist">
        {MODES.map((m) => {
          const active = mode === m;
          return (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(m)}
              className={`px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-[#1D4ED8] text-[#1D4ED8]'
                  : 'border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {t.phase2.aiCopy.modes[m]}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Brief form */}
        <form
          onSubmit={(e) => void handleGenerate(e)}
          className="lg:col-span-5 rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4"
        >
          <div>
            <label
              htmlFor="ai-product"
              className="block text-xs font-medium text-[#334155] mb-1.5"
            >
              {t.phase2.aiCopy.productLabel}
            </label>
            <input
              id="ai-product"
              type="text"
              required
              maxLength={300}
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              placeholder={t.phase2.aiCopy.productPlaceholder}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label
              htmlFor="ai-audience"
              className="block text-xs font-medium text-[#334155] mb-1.5"
            >
              {t.phase2.aiCopy.audienceLabel}
            </label>
            <input
              id="ai-audience"
              type="text"
              required
              maxLength={250}
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder={t.phase2.aiCopy.audiencePlaceholder}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label
                htmlFor="ai-tone"
                className="block text-xs font-medium text-[#334155] mb-1.5"
              >
                {t.phase2.aiCopy.toneLabel}
              </label>
              <select
                id="ai-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value as AiTone)}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              >
                {TONES.map((tn) => (
                  <option key={tn} value={tn}>
                    {t.phase2.aiCopy.toneOptions[tn]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ai-language"
                className="block text-xs font-medium text-[#334155] mb-1.5"
              >
                {t.phase2.aiCopy.languageLabel}
              </label>
              <select
                id="ai-language"
                value={outputLang}
                onChange={(e) => setOutputLang(e.target.value as 'en' | 'bn')}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              >
                <option value="en">{t.phase2.aiCopy.languageEn}</option>
                <option value="bn">{t.phase2.aiCopy.languageBn}</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="ai-count"
              className="block text-xs font-medium text-[#334155] mb-1.5"
            >
              {t.phase2.aiCopy.countLabel}: <span className="font-semibold text-[#0F172A]">{count}</span>
            </label>
            <input
              id="ai-count"
              type="range"
              min={2}
              max={8}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full accent-[#2563EB]"
            />
          </div>

          <div>
            <label
              htmlFor="ai-context"
              className="block text-xs font-medium text-[#334155] mb-1.5"
            >
              {t.phase2.aiCopy.contextLabel}
            </label>
            <textarea
              id="ai-context"
              rows={3}
              maxLength={1200}
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder={t.phase2.aiCopy.contextPlaceholder}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] resize-y"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={generating || !canGenerateLive}
              className="flex-1"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>
                {generating
                  ? t.phase2.aiCopy.generatingButton
                  : t.phase2.aiCopy.generateButton}
              </span>
            </Button>
            {result && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setResult(null)}
              >
                {t.phase2.common.clear}
              </Button>
            )}
          </div>
        </form>

        {/* Output panel */}
        <section className="lg:col-span-7 space-y-4">
          {!result ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center">
              <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold text-[#0F172A] mt-3">
                {t.phase2.aiCopy.emptyTitle}
              </h2>
              <p className="text-sm text-[#64748B] mt-1 max-w-md mx-auto">
                {t.phase2.aiCopy.emptyDesc}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[#0F172A]">
                      {t.phase2.aiCopy.resultHeading} · {t.phase2.aiCopy.modes[result.mode]}
                    </h2>
                    {result.summary && (
                      <p className="text-xs text-[#475569] mt-0.5">{result.summary}</p>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                    {result.model}
                  </span>
                </div>
                <ExportToolbar
                  filenameBase={`ai-${result.mode}-${product.slice(0, 24) || 'copy'}`}
                  buildReport={buildReport}
                  jsonPayload={() => result}
                  onSave={handleSave}
                />
                {copyError && (
                  <p role="alert" className="text-xs text-[#B91C1C]">
                    {copyError}
                  </p>
                )}
              </div>

              <div className="space-y-3">
                {modeSummaryCards.map((item, idx) => (
                  <article
                    key={idx}
                    className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-xs font-semibold text-[#2563EB]">
                        #{idx + 1}{' '}
                        {asText(item.angle) ||
                          asText(item.stage) ||
                          asText(item.section) ||
                          asText(item.framing)}
                        {asText(item.duration) ? ` · ${asText(item.duration)}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyItem(idx, item)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] shrink-0"
                      >
                        {copiedIndex === idx ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                            <span>{t.phase2.common.copied}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.phase2.common.copy}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {result.mode === 'hooks' && (
                      <>
                        <p className="text-sm font-medium text-[#0F172A] leading-relaxed">
                          {asText(item.hook)}
                        </p>
                        {asText(item.bestFor) && (
                          <p className="text-xs text-[#64748B]">{asText(item.bestFor)}</p>
                        )}
                      </>
                    )}

                    {result.mode === 'facebook_ads' && (
                      <div className="space-y-2 text-sm">
                        <p className="text-[#0F172A] whitespace-pre-line leading-relaxed">
                          {asText(item.primaryText)}
                        </p>
                        <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[#0F172A]">
                              {asText(item.headline)}
                            </p>
                            <p className="text-xs text-[#475569] mt-0.5">
                              {asText(item.description)}
                            </p>
                          </div>
                          {asText(item.suggestedCta) && (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-white border border-[#CBD5E1] text-xs font-medium text-[#0F172A] shrink-0">
                              {asText(item.suggestedCta)}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {result.mode === 'ctas' && (
                      <>
                        <p className="text-base font-semibold text-[#0F172A]">
                          {asText(item.ctaText)}
                        </p>
                        <p className="text-sm text-[#475569]">
                          {asText(item.supportingLine)}
                        </p>
                      </>
                    )}

                    {result.mode === 'reels_story' && (
                      <div className="space-y-1.5 text-sm">
                        <p className="text-[#0F172A] leading-relaxed">
                          <span className="font-medium text-[#475569]">VO: </span>
                          {asText(item.voiceover)}
                        </p>
                        <p className="text-xs text-[#334155] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-2.5 py-1.5">
                          <span className="font-medium">On-screen: </span>
                          {asText(item.onScreenText)}
                        </p>
                      </div>
                    )}

                    {result.mode === 'visual_prompts' && (
                      <div className="space-y-1.5 text-sm">
                        <p className="text-[#0F172A] leading-relaxed">
                          {asText(item.visualPrompt)}
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#64748B]">
                          {asText(item.cameraMotion) && (
                            <span>Camera: {asText(item.cameraMotion)}</span>
                          )}
                          {asText(item.audioCue) && (
                            <span>Audio: {asText(item.audioCue)}</span>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
