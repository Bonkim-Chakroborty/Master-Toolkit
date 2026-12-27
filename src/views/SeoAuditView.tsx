import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Globe,
  Lock,
  RotateCcw,
} from 'lucide-react';
import {
  SEO_AUDIT_CHECKLIST,
  type AuditChecklistGroup,
  type AuditItemStatus,
} from '../data/auditChecklists';
import { useAuth } from '../lib/auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import {
  saveWorkspaceArtifact,
  type WorkspaceArtifactRow,
} from '../lib/supabase/artifacts';
import {
  assessLength,
  buildMetaHtmlSnippet,
  calculateChecklistScore,
  extractDisplayDomain,
  validateHttpUrl,
  type MetaPreviewInput,
} from '../utils/seoHelpers';
import { copyTextToClipboard } from '../utils/clipboard';
import { readJsonStorage, removeStorageKey, writeJsonStorage } from '../utils/storage';
import type { StructuredReport } from '../utils/exportEngine';
import { Button } from '../components/ui/Button';
import { ExportToolbar } from '../components/export/ExportToolbar';

type SeoTab = 'preview' | 'page_audit' | 'cro' | 'technical' | 'report';

const INITIAL_META: MetaPreviewInput = {
  pageUrl: '',
  metaTitle: '',
  metaDescription: '',
  ogTitle: '',
  ogDescription: '',
  ogImageUrl: '',
  canonicalUrl: '',
  robots: 'index, follow',
};

const DRAFT_STORAGE_KEY = 'master_toolkit_seo_audit_draft_v1';

interface SeoDraftState {
  clientName: string;
  meta: MetaPreviewInput;
  statuses: Record<string, AuditItemStatus>;
  notes: Record<string, string>;
}

const INITIAL_DRAFT: SeoDraftState = {
  clientName: '',
  meta: INITIAL_META,
  statuses: {},
  notes: {},
};

function isSeoDraft(value: unknown): value is SeoDraftState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Partial<SeoDraftState>;
  return typeof obj.clientName === 'string' && Boolean(obj.meta) && typeof obj.meta === 'object';
}

interface SeoAuditViewProps {
  loadedArtifact?: WorkspaceArtifactRow | null;
  onClearLoadedArtifact?: () => void;
}

export function SeoAuditView({ loadedArtifact, onClearLoadedArtifact }: SeoAuditViewProps = {}) {
  const { t, pick, locale } = useI18n();
  const { can, user } = useAuth();
  const allowed = can('tools:web_dev') || can('tools:marketing');

  const [initialDraft] = useState<SeoDraftState>(() =>
    readJsonStorage<SeoDraftState>(DRAFT_STORAGE_KEY, 1, INITIAL_DRAFT, isSeoDraft)
  );
  const [tab, setTab] = useState<SeoTab>('preview');
  const [clientName, setClientName] = useState(initialDraft.clientName);
  const [meta, setMeta] = useState<MetaPreviewInput>({
    ...INITIAL_META,
    ...initialDraft.meta,
  });
  const [statuses, setStatuses] = useState<Record<string, AuditItemStatus>>(
    initialDraft.statuses ?? {}
  );
  const [notes, setNotes] = useState<Record<string, string>>(initialDraft.notes ?? {});
  const [includeMeta, setIncludeMeta] = useState(true);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [confirmClearDraft, setConfirmClearDraft] = useState(false);

  useEffect(() => {
    if (!loadedArtifact || loadedArtifact.artifact_type !== 'seo_audit') return;
    const payload = loadedArtifact.payload as Record<string, unknown> | null;
    if (!payload || typeof payload !== 'object') return;
    if (typeof payload.clientName === 'string') setClientName(payload.clientName);
    if (payload.meta && typeof payload.meta === 'object') {
      setMeta({ ...INITIAL_META, ...(payload.meta as Partial<MetaPreviewInput>) });
    }
    if (payload.statuses && typeof payload.statuses === 'object') {
      setStatuses(payload.statuses as Record<string, AuditItemStatus>);
    }
    if (payload.notes && typeof payload.notes === 'object') {
      setNotes(payload.notes as Record<string, string>);
    }
    setTab('preview');
    onClearLoadedArtifact?.();
  }, [loadedArtifact, onClearLoadedArtifact]);

  useEffect(() => {
    writeJsonStorage(DRAFT_STORAGE_KEY, 1, { clientName, meta, statuses, notes });
  }, [clientName, meta, notes, statuses]);

  const pageItems = useMemo(
    () => SEO_AUDIT_CHECKLIST.filter((i) => i.group === 'page_audit'),
    []
  );
  const croItems = useMemo(
    () => SEO_AUDIT_CHECKLIST.filter((i) => i.group === 'cro'),
    []
  );
  const techItems = useMemo(
    () => SEO_AUDIT_CHECKLIST.filter((i) => i.group === 'technical'),
    []
  );

  const scores = useMemo(
    () => ({
      overall: calculateChecklistScore(SEO_AUDIT_CHECKLIST, statuses),
      page_audit: calculateChecklistScore(pageItems, statuses),
      cro: calculateChecklistScore(croItems, statuses),
      technical: calculateChecklistScore(techItems, statuses),
    }),
    [statuses, pageItems, croItems, techItems]
  );

  const titleCheck = assessLength(meta.metaTitle, 50, 60);
  const descCheck = assessLength(meta.metaDescription, 120, 160);
  const safePageUrl = meta.pageUrl.trim() ? validateHttpUrl(meta.pageUrl) : null;
  const safeOgImage = meta.ogImageUrl.trim() ? validateHttpUrl(meta.ogImageUrl) : null;
  const displayDomain = extractDisplayDomain(meta.pageUrl);
  const htmlSnippet = useMemo(() => buildMetaHtmlSnippet(meta), [meta]);

  if (!allowed) {
    return (
      <div className="p-8 bg-white border border-[#E2E8F0] rounded-xl text-center max-w-xl mx-auto mt-6">
        <div className="w-10 h-10 rounded-lg bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center mx-auto mb-3">
          <Lock className="w-5 h-5" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-semibold text-[#0F172A]">
          {t.phase2.common.restrictedTitle}
        </h1>
        <p className="text-sm text-[#475569] mt-2 leading-relaxed">
          {t.phase2.common.restrictedBody}
        </p>
      </div>
    );
  }

  const setItemStatus = (id: string, value: AuditItemStatus) => {
    setStatuses((prev) => ({ ...prev, [id]: value }));
  };

  const resetGroup = (group: AuditChecklistGroup) => {
    setStatuses((prev) => {
      const next = { ...prev };
      for (const item of SEO_AUDIT_CHECKLIST) {
        if (item.group === group) delete next[item.id];
      }
      return next;
    });
  };

  const copySnippet = async () => {
    setCopyError(null);
    const res = await copyTextToClipboard(htmlSnippet);
    if (res.ok) {
      setCopiedHtml(true);
      window.setTimeout(() => setCopiedHtml(false), 2000);
    } else {
      setCopyError(
        locale === 'bn'
          ? 'HTML স্নিপেট কপি করা যায়নি। ম্যানুয়ালি সিলেক্ট করে কপি করুন।'
          : 'Could not copy HTML snippet. Please select and copy manually.'
      );
    }
  };

  const clearDraft = () => {
    setClientName('');
    setMeta(INITIAL_META);
    setStatuses({});
    setNotes({});
    removeStorageKey(DRAFT_STORAGE_KEY);
    setConfirmClearDraft(false);
  };

  const buildReport = (): StructuredReport => {
    const mapGroup = (heading: string, items: typeof pageItems) => ({
      heading,
      table: {
        headers: ['Check', 'Status', 'Weight', 'Notes'],
        rows: items.map((item) => [
          pick(item.title),
          t.phase2.seoAudit.checklistStatus[statuses[item.id] ?? 'pending'],
          String(item.weight),
          notes[item.id] ?? '',
        ]),
      },
    });

    const sections: StructuredReport['sections'] = [
      mapGroup(
        `${t.phase2.seoAudit.tabs.page_audit} (${scores.page_audit.scorePercent}%)`,
        pageItems
      ),
      mapGroup(`${t.phase2.seoAudit.tabs.cro} (${scores.cro.scorePercent}%)`, croItems),
      mapGroup(
        `${t.phase2.seoAudit.tabs.technical} (${scores.technical.scorePercent}%)`,
        techItems
      ),
    ];

    if (includeMeta && (meta.metaTitle || meta.metaDescription || meta.pageUrl)) {
      sections.unshift({
        heading: t.phase2.seoAudit.tabs.preview,
        table: {
          headers: ['Tag', 'Value'],
          rows: [
            ['URL', meta.pageUrl || '—'],
            ['Meta Title', meta.metaTitle || '—'],
            ['Meta Description', meta.metaDescription || '—'],
            ['Robots', meta.robots],
            ['OG Title', meta.ogTitle || meta.metaTitle || '—'],
            ['OG Description', meta.ogDescription || meta.metaDescription || '—'],
          ],
        },
      });
    }

    return {
      title: `${t.phase2.seoAudit.title}${clientName.trim() ? ` — ${clientName.trim()}` : ''}`,
      subtitle: safePageUrl ?? (meta.pageUrl || undefined),
      clientName: clientName.trim() || undefined,
      preparedBy: user?.fullName || user?.email || 'Master All-in-One Toolkit',
      generatedAt: new Date().toISOString().slice(0, 10),
      locale,
      executiveSummary: `${t.phase2.seoAudit.overallScoreLabel}: ${scores.overall.scorePercent}% (${scores.overall.passedCount}/${scores.overall.applicableCount} passed, ${scores.overall.needsFixCount} needs fix).`,
      sections,
    };
  };

  const handleSave = async () => {
    const res = await saveWorkspaceArtifact({
      toolSlug: 'meta-open-graph-builder',
      artifactType: 'seo_audit',
      title: clientName.trim()
        ? `${clientName.trim()} — SEO Audit`
        : `${displayDomain} — SEO Audit`,
      locale,
      payload: {
        clientName,
        meta: { ...meta },
        statuses,
        notes,
        scores,
      },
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
  };

  const lengthTone = (status: 'empty' | 'short' | 'good' | 'long') => {
    if (status === 'good') return 'text-[#15803D]';
    if (status === 'long') return 'text-[#B91C1C]';
    if (status === 'short') return 'text-[#B45309]';
    return 'text-[#64748B]';
  };

  const lengthLabel = (status: 'empty' | 'short' | 'good' | 'long') => {
    if (status === 'good') return t.phase2.seoAudit.statusGood;
    if (status === 'long') return t.phase2.seoAudit.statusLong;
    if (status === 'short') return t.phase2.seoAudit.statusShort;
    return t.phase2.seoAudit.statusEmpty;
  };

  const tabs: { id: SeoTab; label: string }[] = [
    { id: 'preview', label: t.phase2.seoAudit.tabs.preview },
    { id: 'page_audit', label: `${t.phase2.seoAudit.tabs.page_audit} (${scores.page_audit.scorePercent}%)` },
    { id: 'cro', label: `${t.phase2.seoAudit.tabs.cro} (${scores.cro.scorePercent}%)` },
    { id: 'technical', label: `${t.phase2.seoAudit.tabs.technical} (${scores.technical.scorePercent}%)` },
    { id: 'report', label: t.phase2.seoAudit.tabs.report },
  ];

  const activeGroupItems =
    tab === 'page_audit' ? pageItems : tab === 'cro' ? croItems : techItems;

  const openIssues = SEO_AUDIT_CHECKLIST.filter(
    (item) => (statuses[item.id] ?? 'pending') !== 'pass' && statuses[item.id] !== 'na'
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="pb-5 border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#1D4ED8] mb-1.5">
            {t.phase2.seoAudit.eyebrow}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {t.phase2.seoAudit.title}
          </h1>
          <p className="text-sm text-[#475569] mt-1.5 leading-relaxed">
            {t.phase2.seoAudit.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <p className="text-xs text-[#64748B]">{t.phase2.seoAudit.overallScoreLabel}</p>
            <p className="text-2xl font-bold tabular-nums text-[#0F172A]">
              {scores.overall.scorePercent}%
            </p>
          </div>
          {confirmClearDraft ? (
            <div className="flex items-center gap-1.5">
              <Button variant="danger" size="sm" onClick={clearDraft}>
                {locale === 'bn' ? 'রিসেট নিশ্চিত' : 'Confirm'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmClearDraft(false)}>
                {locale === 'bn' ? 'বাতিল' : 'Cancel'}
              </Button>
            </div>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setConfirmClearDraft(true)}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.phase2.common.clear}</span>
            </Button>
          )}
        </div>
      </header>

      {/* Tabs */}
      <div
        role="tablist"
        className="flex flex-wrap gap-1 border-b border-[#E2E8F0]"
        aria-label={t.phase2.seoAudit.title}
      >
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-[#1D4ED8] text-[#1D4ED8]'
                  : 'border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Meta & OpenGraph Preview Tab */}
      {tab === 'preview' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
            <div>
              <label htmlFor="seo-client" className="block text-xs font-medium text-[#334155] mb-1.5">
                {t.phase2.common.clientNameLabel}
              </label>
              <input
                id="seo-client"
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label htmlFor="seo-url" className="block text-xs font-medium text-[#334155] mb-1.5">
                {t.phase2.seoAudit.pageUrlLabel}
              </label>
              <input
                id="seo-url"
                type="url"
                value={meta.pageUrl}
                onChange={(e) => setMeta((p) => ({ ...p, pageUrl: e.target.value }))}
                placeholder={t.phase2.seoAudit.pageUrlPlaceholder}
                className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
              {meta.pageUrl.trim() && !safePageUrl && (
                <p className="text-xs text-[#B91C1C] mt-1 inline-flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.phase2.seoAudit.invalidUrlWarning}</span>
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="seo-title" className="text-xs font-medium text-[#334155]">
                  {t.phase2.seoAudit.metaTitleLabel}
                </label>
                <span className={`text-xs tabular-nums ${lengthTone(titleCheck.status)}`}>
                  {titleCheck.length} {t.phase2.seoAudit.charsLabel} · {lengthLabel(titleCheck.status)}
                </span>
              </div>
              <input
                id="seo-title"
                type="text"
                value={meta.metaTitle}
                onChange={(e) => setMeta((p) => ({ ...p, metaTitle: e.target.value }))}
                placeholder={t.phase2.seoAudit.metaTitlePlaceholder}
                className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="seo-desc" className="text-xs font-medium text-[#334155]">
                  {t.phase2.seoAudit.metaDescLabel}
                </label>
                <span className={`text-xs tabular-nums ${lengthTone(descCheck.status)}`}>
                  {descCheck.length} {t.phase2.seoAudit.charsLabel} · {lengthLabel(descCheck.status)}
                </span>
              </div>
              <textarea
                id="seo-desc"
                rows={3}
                value={meta.metaDescription}
                onChange={(e) => setMeta((p) => ({ ...p, metaDescription: e.target.value }))}
                placeholder={t.phase2.seoAudit.metaDescPlaceholder}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="og-title" className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t.phase2.seoAudit.ogTitleLabel}
                </label>
                <input
                  id="og-title"
                  type="text"
                  value={meta.ogTitle}
                  onChange={(e) => setMeta((p) => ({ ...p, ogTitle: e.target.value }))}
                  className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <div>
                <label htmlFor="seo-robots" className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t.phase2.seoAudit.robotsLabel}
                </label>
                <select
                  id="seo-robots"
                  value={meta.robots}
                  onChange={(e) =>
                    setMeta((p) => ({
                      ...p,
                      robots: e.target.value as MetaPreviewInput['robots'],
                    }))
                  }
                  className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                >
                  <option value="index, follow">index, follow</option>
                  <option value="noindex, follow">noindex, follow</option>
                  <option value="index, nofollow">index, nofollow</option>
                  <option value="noindex, nofollow">noindex, nofollow</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="og-desc" className="block text-xs font-medium text-[#334155] mb-1.5">
                {t.phase2.seoAudit.ogDescLabel}
              </label>
              <input
                id="og-desc"
                type="text"
                value={meta.ogDescription}
                onChange={(e) => setMeta((p) => ({ ...p, ogDescription: e.target.value }))}
                className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="og-image" className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t.phase2.seoAudit.ogImageLabel}
                </label>
                <input
                  id="og-image"
                  type="url"
                  value={meta.ogImageUrl}
                  onChange={(e) => setMeta((p) => ({ ...p, ogImageUrl: e.target.value }))}
                  placeholder="https://example.com/cover.jpg"
                  className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <div>
                <label htmlFor="seo-canonical" className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t.phase2.seoAudit.canonicalLabel}
                </label>
                <input
                  id="seo-canonical"
                  type="url"
                  value={meta.canonicalUrl}
                  onChange={(e) => setMeta((p) => ({ ...p, canonicalUrl: e.target.value }))}
                  placeholder="https://example.com/canonical"
                  className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            </div>
          </div>

          <div className="space-y-5">
            {/* Google SERP Preview */}
            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5">
              <h2 className="text-xs font-semibold text-[#64748B] uppercase tracking-wide mb-3">
                {t.phase2.seoAudit.serpHeading}
              </h2>
              <div className="space-y-1">
                <p className="text-xs text-[#475569] truncate">
                  {safePageUrl ?? 'https://example.com/page'}
                </p>
                <p className="text-lg font-medium text-[#1D4ED8] leading-snug line-clamp-1">
                  {meta.metaTitle.trim() || t.phase2.seoAudit.metaTitlePlaceholder}
                </p>
                <p className="text-sm text-[#475569] leading-relaxed line-clamp-2">
                  {meta.metaDescription.trim() || t.phase2.seoAudit.metaDescPlaceholder}
                </p>
              </div>
            </section>

            {/* OpenGraph Preview */}
            <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-[#E2E8F0]">
                <h2 className="text-xs font-semibold text-[#64748B] uppercase tracking-wide">
                  {t.phase2.seoAudit.ogHeading}
                </h2>
              </div>
              <div className="h-40 bg-[#F1F5F9] flex items-center justify-center overflow-hidden">
                {safeOgImage ? (
                  <img
                    src={safeOgImage}
                    alt={meta.ogTitle || meta.metaTitle || 'OpenGraph preview'}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="flex flex-col items-center text-[#94A3B8] text-xs gap-1.5">
                    <Globe className="w-6 h-6" aria-hidden="true" />
                    <span>1200 × 630 OpenGraph preview</span>
                  </div>
                )}
              </div>
              <div className="p-4 bg-[#F8FAFC] border-t border-[#E2E8F0]">
                <p className="text-[11px] uppercase tracking-wide text-[#64748B]">{displayDomain}</p>
                <p className="text-sm font-semibold text-[#0F172A] mt-0.5 line-clamp-1">
                  {(meta.ogTitle || meta.metaTitle).trim() || t.phase2.seoAudit.metaTitlePlaceholder}
                </p>
                <p className="text-xs text-[#475569] mt-1 line-clamp-2">
                  {(meta.ogDescription || meta.metaDescription).trim() ||
                    t.phase2.seoAudit.metaDescPlaceholder}
                </p>
              </div>
            </section>

            {/* HTML Snippet */}
            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h2 className="text-xs font-semibold text-[#64748B] uppercase tracking-wide">
                  {t.phase2.seoAudit.htmlHeading}
                </h2>
                <Button variant="secondary" size="sm" onClick={() => void copySnippet()}>
                  {copiedHtml ? (
                    <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedHtml ? t.phase2.common.copied : t.phase2.common.copy}</span>
                </Button>
              </div>
              <pre className="p-3 bg-[#0F172A] text-[#E2E8F0] rounded-lg text-xs font-mono overflow-x-auto leading-relaxed">
                <code>{htmlSnippet}</code>
              </pre>
              {copyError && (
                <p role="alert" className="text-xs text-[#B91C1C] mt-2">
                  {copyError}
                </p>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Checklist Tabs */}
      {(tab === 'page_audit' || tab === 'cro' || tab === 'technical') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E2E8F0] rounded-xl px-5 py-3.5">
            <div className="flex items-center gap-6 text-sm">
              <div>
                <span className="text-[#64748B]">{t.phase2.common.scoreLabel}: </span>
                <span className="font-semibold tabular-nums text-[#0F172A]">
                  {scores[tab].scorePercent}%
                </span>
              </div>
              <div>
                <span className="text-[#64748B]">{t.phase2.common.completedLabel}: </span>
                <span className="font-semibold tabular-nums text-[#15803D]">
                  {scores[tab].passedCount} {t.phase2.common.ofLabel} {scores[tab].applicableCount}
                </span>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => resetGroup(tab)}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.phase2.common.resetChecklist}</span>
            </Button>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#F1F5F9]">
            {activeGroupItems.map((item) => {
              const status = statuses[item.id] ?? 'pending';
              return (
                <div key={item.id} className="p-5 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                    <div className="min-w-0 max-w-2xl">
                      <h3 className="text-sm font-semibold text-[#0F172A]">
                        {pick(item.title)}
                      </h3>
                      <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                        {pick(item.guidance)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {(['pending', 'pass', 'needs_fix', 'na'] as const).map((st) => {
                        const active = status === st;
                        const activeClass =
                          st === 'pass'
                            ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]'
                            : st === 'needs_fix'
                              ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                              : st === 'na'
                                ? 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]'
                                : 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]';
                        return (
                          <button
                            key={st}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setItemStatus(item.id, st)}
                            className={`px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                              active
                                ? activeClass
                                : 'bg-white text-[#64748B] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                            }`}
                          >
                            {t.phase2.seoAudit.checklistStatus[st]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={notes[item.id] ?? ''}
                    onChange={(e) => setNotes((p) => ({ ...p, [item.id]: e.target.value }))}
                    placeholder={t.phase2.common.notesLabel}
                    aria-label={`${pick(item.title)} — ${t.phase2.common.notesLabel}`}
                    className="w-full h-8 px-3 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Client Audit Report Tab */}
      {tab === 'report' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#F1F5F9] pb-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  {t.phase2.seoAudit.reportSummaryHeading}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {clientName.trim() || displayDomain} · {new Date().toISOString().slice(0, 10)}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeMeta}
                  onChange={(e) => setIncludeMeta(e.target.checked)}
                  className="rounded border-[#CBD5E1]"
                />
                <span>{t.phase2.seoAudit.reportIncludeMeta}</span>
              </label>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E2E8F0] rounded-lg overflow-hidden">
              {[
                { label: t.phase2.seoAudit.overallScoreLabel, value: `${scores.overall.scorePercent}%`, tone: 'text-[#0F172A]' },
                { label: t.phase2.seoAudit.tabs.page_audit, value: `${scores.page_audit.scorePercent}%`, tone: 'text-[#1D4ED8]' },
                { label: t.phase2.seoAudit.tabs.cro, value: `${scores.cro.scorePercent}%`, tone: 'text-[#0F766E]' },
                { label: t.phase2.seoAudit.tabs.technical, value: `${scores.technical.scorePercent}%`, tone: 'text-[#4338CA]' },
              ].map((stat, idx) => (
                <div
                  key={stat.label}
                  className={`p-4 ${idx % 2 === 1 ? 'border-l border-[#E2E8F0]' : ''} ${
                    idx >= 2 ? 'border-t border-[#E2E8F0] lg:border-t-0' : ''
                  } ${idx >= 1 ? 'lg:border-l lg:border-[#E2E8F0]' : ''}`}
                >
                  <p className="text-xs text-[#64748B]">{stat.label}</p>
                  <p className={`text-xl font-bold tabular-nums mt-1 ${stat.tone}`}>{stat.value}</p>
                </div>
              ))}
            </div>

            <ExportToolbar
              filenameBase={clientName.trim() ? `${clientName}-seo-audit` : `${displayDomain}-seo-audit`}
              buildReport={buildReport}
              jsonPayload={() => ({ clientName, meta, statuses, notes, scores })}
              onSave={handleSave}
            />
          </div>

          <section className="bg-white border border-[#E2E8F0] rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#0F172A] mb-3">
              {t.phase2.seoAudit.priorityIssuesLabel} ({openIssues.length})
            </h3>
            {openIssues.length === 0 ? (
              <p className="text-sm text-[#15803D]">{t.phase2.seoAudit.noIssuesText}</p>
            ) : (
              <ul className="divide-y divide-[#F1F5F9]">
                {openIssues.map((item) => (
                  <li key={item.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                    <span className="text-[#0F172A]">{pick(item.title)}</span>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        statuses[item.id] === 'needs_fix' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                      }`}
                    >
                      {t.phase2.seoAudit.checklistStatus[statuses[item.id] ?? 'pending']}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
