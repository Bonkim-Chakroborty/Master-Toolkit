import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileDown,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Lock,
  LogIn,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import {
  deleteWorkspaceArtifact,
  duplicateWorkspaceArtifact,
  listWorkspaceArtifacts,
  saveWorkspaceArtifact,
  updateWorkspaceArtifact,
  type WorkspaceArtifactRow,
  type WorkspaceArtifactType,
} from '../lib/supabase/artifacts';
import type { Json } from '../lib/supabase/types';
import {
  downloadCsv,
  downloadDocx,
  downloadJson,
  downloadPdf,
  downloadTxt,
  reportToCsvString,
  reportToPlainText,
  slugifyFilename,
  type StructuredReport,
} from '../utils/exportEngine';
import { filterAndSortArtifacts, type ArtifactSortOrder } from '../utils/artifactFilters';
import { resolveArtifactEditor } from '../utils/artifactRouting';
import { artifactRowToStructuredReport } from '../utils/toolkitHelpers';
import { Button } from '../components/ui/Button';
import { ExportToolbar } from '../components/export/ExportToolbar';

type ExportTab = 'saved' | 'builder';
type ArtifactFilter = 'all' | WorkspaceArtifactType;

interface ReportSectionDraft {
  id: string;
  heading: string;
  content: string;
}

interface ExportCenterViewProps {
  onOpenAuthModal: () => void;
  onOpenArtifact?: (artifact: WorkspaceArtifactRow) => void;
}

function makeSectionId(): string {
  return `sec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function ExportCenterView({ onOpenAuthModal, onOpenArtifact }: ExportCenterViewProps) {
  const { t, locale } = useI18n();
  const { user, activeRole, can } = useAuth();
  const allowed = can('tools:marketing') || can('tools:web_dev');

  const [tab, setTab] = useState<ExportTab>('saved');
  const [artifacts, setArtifacts] = useState<WorkspaceArtifactRow[]>([]);
  const [typeFilter, setTypeFilter] = useState<ArtifactFilter>('all');
  const [artifactSearch, setArtifactSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<ArtifactSortOrder>('newest');
  const [loading, setLoading] = useState(false);
  const [loadState, setLoadState] = useState<
    'idle' | 'unauthenticated' | 'session_expired' | 'no_workspace' | 'migration_missing' | 'error'
  >('idle');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyPdfId, setBusyPdfId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Quick Report Builder state
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [reportTitle, setReportTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [preparedBy, setPreparedBy] = useState('');
  const [executiveSummary, setExecutiveSummary] = useState('');
  const [sections, setSections] = useState<ReportSectionDraft[]>([
    { id: makeSectionId(), heading: '', content: '' },
  ]);

  const loadArtifacts = useCallback(async () => {
    if (!user) {
      setArtifacts([]);
      setLoadState('unauthenticated');
      setLoadError(null);
      return;
    }
    setLoading(true);
    setLoadError(null);
    setActionError(null);
    const res = await listWorkspaceArtifacts();
    setLoading(false);
    if (res.ok && res.data) {
      setArtifacts(res.data);
      setLoadState('idle');
      return;
    }
    if (res.errorCode === 'migration_missing') {
      setLoadState('migration_missing');
      setArtifacts([]);
    } else if (res.errorCode === 'no_workspace') {
      setLoadState('no_workspace');
      setArtifacts([]);
    } else if (res.errorCode === 'session_expired') {
      setLoadState('session_expired');
      setLoadError(
        locale === 'bn'
          ? 'আপনার সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে পুনরায় সাইন ইন করুন।'
          : 'Your session expired. Please sign in again to access cloud artifacts.'
      );
      setArtifacts([]);
    } else if (res.errorCode === 'unauthenticated') {
      setLoadState('unauthenticated');
      setArtifacts([]);
    } else {
      setLoadState('error');
      setLoadError(res.errorMessage || t.phase2.common.exportError);
    }
  }, [locale, t, user]);

  useEffect(() => {
    if (allowed && tab === 'saved') {
      void loadArtifacts();
    }
  }, [allowed, loadArtifacts, tab]);

  const handleRenameSubmit = async (id: string) => {
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      setActionError(locale === 'bn' ? 'শিরোনাম খালি রাখা যাবে না।' : 'Title cannot be empty.');
      return;
    }
    setBusyId(id);
    setActionError(null);
    const res = await updateWorkspaceArtifact(id, { title: trimmed });
    setBusyId(null);
    if (res.ok && res.data) {
      setArtifacts((prev) => prev.map((item) => (item.id === id ? res.data! : item)));
      setEditingId(null);
      setEditingTitle('');
    } else {
      setActionError(res.errorMessage || (locale === 'bn' ? 'আপডেট করা যায়নি।' : 'Failed to update artifact.'));
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setActionError(null);
    const res = await deleteWorkspaceArtifact(id);
    setBusyId(null);
    setConfirmDeleteId(null);
    if (res.ok) {
      setArtifacts((prev) => prev.filter((item) => item.id !== id));
      if (activeReportId === id) setActiveReportId(null);
    } else {
      setActionError(res.errorMessage || (locale === 'bn' ? 'মুছে ফেলা যায়নি।' : 'Failed to delete artifact.'));
    }
  };

  const handleDuplicate = async (source: WorkspaceArtifactRow) => {
    setBusyId(source.id);
    setActionError(null);
    setExportNotice(null);
    const res = await duplicateWorkspaceArtifact(source, locale === 'bn' ? '(কপি)' : '(Copy)');
    setBusyId(null);
    if (res.ok && res.data) {
      setArtifacts((prev) => [res.data!, ...prev]);
      setExportNotice({
        tone: 'ok',
        text: locale === 'bn'
          ? `আর্টিফ্যাক্টের কপি তৈরি হয়েছে: ${res.data.title}`
          : `Duplicated artifact: ${res.data.title}`,
      });
    } else {
      setActionError(
        res.errorMessage || (locale === 'bn' ? 'কপি করা যায়নি।' : 'Failed to duplicate artifact.')
      );
    }
  };

  const buildCustomReport = useCallback((): StructuredReport => {
    return {
      title: reportTitle.trim() || 'Client Report',
      clientName: clientName.trim() || undefined,
      preparedBy: preparedBy.trim() || user?.fullName || user?.email || undefined,
      generatedAt: new Date().toISOString().slice(0, 10),
      locale,
      executiveSummary: executiveSummary.trim() || undefined,
      sections: sections
        .filter((s) => s.heading.trim() || s.content.trim())
        .map((s) => ({
          heading: s.heading.trim() || 'Findings',
          body: s.content.trim() || undefined,
        })),
    };
  }, [clientName, executiveSummary, locale, preparedBy, reportTitle, sections, user]);

  const handleSaveReport = useCallback(async () => {
    if (!user) return { ok: false, hint: t.phase2.common.saveSignInHint };
    const title = reportTitle.trim() || 'Client Report';
    const payload = {
      clientName: clientName.trim(),
      preparedBy: preparedBy.trim() || user.fullName || user.email || '',
      executiveSummary: executiveSummary.trim(),
      sections: sections
        .filter((s) => s.heading.trim() || s.content.trim())
        .map((s) => ({ heading: s.heading.trim(), content: s.content.trim() })),
    } as unknown as Json;

    const saveRes = activeReportId
      ? await updateWorkspaceArtifact(activeReportId, { title, locale, payload })
      : await saveWorkspaceArtifact({
          toolSlug: 'export-report-center',
          artifactType: 'client_report',
          title,
          locale,
          payload,
        });

    if (saveRes.ok && saveRes.data) {
      setActiveReportId(saveRes.data.id);
      void loadArtifacts();
      return { ok: true };
    }
    if (saveRes.errorCode === 'migration_missing') {
      return { ok: false, hint: t.phase2.common.saveMigrationHint };
    }
    if (saveRes.errorCode === 'no_workspace') {
      return { ok: false, hint: t.phase2.common.saveNoWorkspaceHint };
    }
    return { ok: false, hint: saveRes.errorMessage || t.phase2.common.exportError };
  }, [activeReportId, clientName, executiveSummary, loadArtifacts, locale, preparedBy, reportTitle, sections, t, user]);

  const openClientReportInBuilder = (row: WorkspaceArtifactRow) => {
    const payload = row.payload as Record<string, unknown> | null;
    setActiveReportId(row.id);
    setReportTitle(row.title);
    setClientName(typeof payload?.clientName === 'string' ? payload.clientName : '');
    setPreparedBy(typeof payload?.preparedBy === 'string' ? payload.preparedBy : '');
    setExecutiveSummary(
      typeof payload?.executiveSummary === 'string' ? payload.executiveSummary : ''
    );
    if (Array.isArray(payload?.sections) && payload.sections.length > 0) {
      setSections(
        payload.sections.map((s) => {
          const sec = s as Record<string, unknown>;
          return {
            id: makeSectionId(),
            heading: typeof sec?.heading === 'string' ? sec.heading : '',
            content:
              typeof sec?.content === 'string'
                ? sec.content
                : typeof sec?.body === 'string'
                  ? sec.body
                  : '',
          };
        })
      );
    } else {
      setSections([{ id: makeSectionId(), heading: '', content: '' }]);
    }
    setTab('builder');
  };

  const handleOpenArtifact = (row: WorkspaceArtifactRow) => {
    setActionError(null);
    const target = resolveArtifactEditor(row);
    if (!target.supported || !target.view) {
      setActionError(
        target.reason
          ? locale === 'bn'
            ? target.reason.bn
            : target.reason.en
          : locale === 'bn'
            ? 'এই আর্টিফ্যাক্টটি কোনো এডিটরে পুনরায় খোলা যায় না।'
            : 'This artifact cannot be reopened in an editor.'
      );
      return;
    }
    if (target.opensInQuickBuilder) {
      openClientReportInBuilder(row);
      return;
    }
    onOpenArtifact?.(row);
  };

  const handleDownloadPdf = async (row: WorkspaceArtifactRow, baseName: string, report: StructuredReport) => {
    setBusyPdfId(row.id);
    setExportNotice(null);
    try {
      const res = await downloadPdf(baseName, report);
      if (res.containsBangla && res.banglaWarning) {
        setExportNotice({ tone: 'warn', text: res.banglaWarning });
      } else {
        setExportNotice({
          tone: 'ok',
          text: `${t.phase2.common.exportSuccess}: PDF (${res.pageCount}p) — ${baseName}.pdf`,
        });
      }
    } catch {
      setExportNotice({ tone: 'err', text: t.phase2.common.exportError });
    } finally {
      setBusyPdfId(null);
    }
  };

  const visibleArtifacts = filterAndSortArtifacts(artifacts, {
    artifactType: typeFilter,
    query: artifactSearch,
    sortOrder,
  });

  if (!allowed) {
    return (
      <div className="space-y-6">
        <header>
          <p className="text-xs font-medium text-[#2563EB] tracking-wide uppercase">
            {t.phase2.exports.eyebrow}
          </p>
          <h1 className="text-2xl font-semibold text-[#0F172A] mt-1">
            {t.phase2.exports.title}
          </h1>
          <p className="text-sm text-[#475569] mt-1 max-w-2xl">
            {t.phase2.exports.subtitle}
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
            {t.phase2.exports.activeRoleLabel} {activeRole}
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <p className="text-xs font-medium text-[#1D4ED8] mb-1.5">
          {t.phase2.exports.eyebrow}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {t.phase2.exports.title}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl leading-relaxed">
          {t.phase2.exports.subtitle}
        </p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0]">
        <div className="flex flex-wrap gap-1" role="tablist">
          {(['saved', 'builder'] as const).map((tabKey) => {
            const active = tab === tabKey;
            return (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(tabKey)}
                className={`px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#1D4ED8] text-[#1D4ED8]'
                    : 'border-transparent text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {t.phase2.exports.tabs[tabKey]}
              </button>
            );
          })}
        </div>

        {tab === 'saved' && user && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadArtifacts()}
            disabled={loading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>
              {loading ? t.phase2.exports.loadingButton : t.phase2.exports.refreshButton}
            </span>
          </Button>
        )}
      </div>

      {tab === 'saved' && (
        <section className="space-y-4">
          {actionError && (
            <div
              role="alert"
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B] flex items-center justify-between gap-3"
            >
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label={t.phase2.exports.dismissError}
                className="text-[#991B1B] hover:opacity-75 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {exportNotice && (
            <div
              role="status"
              className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
                exportNotice.tone === 'ok'
                  ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                  : exportNotice.tone === 'warn'
                    ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                    : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              <span>{exportNotice.text}</span>
              <button
                type="button"
                onClick={() => setExportNotice(null)}
                aria-label={t.phase2.exports.dismissError}
                className="hover:opacity-75 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {(loadState === 'unauthenticated' || loadState === 'session_expired') && (
            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="text-sm text-[#1E3A8A]">
                <p className="font-semibold">
                  {loadState === 'session_expired'
                    ? locale === 'bn'
                      ? 'সেশনের মেয়াদ শেষ হয়েছে'
                      : 'Session expired'
                    : t.phase2.common.signInRequired}
                </p>
                <p className="mt-1">{loadError || t.phase2.common.saveSignInHint}</p>
              </div>
              <Button variant="primary" size="sm" onClick={onOpenAuthModal} className="shrink-0">
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{t.phase2.common.signInAction}</span>
              </Button>
            </div>
          )}

          {loadState === 'migration_missing' && (
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-5 text-sm text-[#92400E]">
              <p className="font-semibold">{t.phase2.exports.migrationPendingShort}</p>
              <p className="mt-1">{t.phase2.common.saveMigrationHint}</p>
            </div>
          )}

          {loadState === 'no_workspace' && (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 text-sm text-[#475569]">
              <p>{t.phase2.common.saveNoWorkspaceHint}</p>
            </div>
          )}

          {loadState === 'error' && loadError && (
            <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
              {loadError}
            </div>
          )}

          {artifacts.length > 0 && (
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'ai_copy', 'seo_audit', 'woo_catalog', 'client_report'] as const).map(
                  (key) => {
                    const active = typeFilter === key;
                    const label =
                      key === 'all'
                        ? locale === 'bn'
                          ? 'সব ধরন'
                          : 'All types'
                        : t.phase2.exports.typeLabels[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setTypeFilter(key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  }
                )}
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search
                    className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={artifactSearch}
                    onChange={(e) => setArtifactSearch(e.target.value)}
                    placeholder={t.phase2.exports.searchArtifactsPlaceholder}
                    aria-label={t.phase2.exports.searchArtifactsPlaceholder}
                    className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A]"
                  />
                </div>
                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as ArtifactSortOrder)}
                  aria-label={locale === 'bn' ? 'সাজানোর ক্রম' : 'Sort artifacts'}
                  className="h-8 px-2.5 text-xs rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A]"
                >
                  <option value="newest">{locale === 'bn' ? 'সর্বশেষ আপডেট' : 'Newest first'}</option>
                  <option value="oldest">{locale === 'bn' ? 'পুরোনো প্রথম' : 'Oldest first'}</option>
                  <option value="title_asc">{locale === 'bn' ? 'শিরোনাম (A–Z)' : 'Title (A–Z)'}</option>
                  <option value="title_desc">{locale === 'bn' ? 'শিরোনাম (Z–A)' : 'Title (Z–A)'}</option>
                </select>
              </div>
            </div>
          )}

          {loadState === 'idle' && !loading && visibleArtifacts.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center">
              <FolderOpen className="w-8 h-8 text-[#94A3B8] mx-auto" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#0F172A] mt-3">
                {t.phase2.exports.savedEmptyTitle}
              </h2>
              <p className="text-sm text-[#64748B] mt-1 max-w-md mx-auto">
                {t.phase2.exports.savedEmptyDesc}
              </p>
            </div>
          )}

          {visibleArtifacts.length > 0 && (
            <div className="space-y-3">
              {visibleArtifacts.map((row) => {
                const baseName = slugifyFilename(row.title);
                const report = artifactRowToStructuredReport(row);
                const isEditing = editingId === row.id;
                const isConfirmingDelete = confirmDeleteId === row.id;
                return (
                  <article
                    key={row.id}
                    className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#F1F5F9] text-[#334155] text-xs font-medium">
                          {t.phase2.exports.typeLabels[row.artifact_type]}
                        </span>
                        <span className="text-xs font-mono text-[#64748B]">
                          {row.locale.toUpperCase()} · {row.updated_at.slice(0, 10)}
                        </span>
                      </div>
                      {isEditing ? (
                        <form
                          className="mt-2 flex items-center gap-2 max-w-md"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleRenameSubmit(row.id);
                          }}
                        >
                          <input
                            type="text"
                            maxLength={160}
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            aria-label={locale === 'bn' ? 'নতুন শিরোনাম' : 'New title'}
                            className="flex-1 rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                            autoFocus
                          />
                          <Button
                            type="submit"
                            variant="primary"
                            size="sm"
                            disabled={busyId === row.id}
                            aria-label={locale === 'bn' ? 'সংরক্ষণ করুন' : 'Save title'}
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setEditingId(null);
                              setEditingTitle('');
                            }}
                            aria-label={locale === 'bn' ? 'বাতিল করুন' : 'Cancel rename'}
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                        </form>
                      ) : (
                        <h3 className="text-sm font-semibold text-[#0F172A] mt-1.5 truncate">
                          {row.title}
                        </h3>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {(row.artifact_type === 'client_report' || Boolean(onOpenArtifact)) && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleOpenArtifact(row)}
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.phase2.exports.openInEditor}</span>
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => downloadCsv(baseName, reportToCsvString(report))}
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.phase2.common.exportCsv}</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => downloadJson(baseName, row.payload)}
                      >
                        <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.phase2.common.exportJson}</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => downloadTxt(baseName, reportToPlainText(report))}
                      >
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.phase2.common.exportTxt}</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyPdfId === row.id}
                        onClick={() => void handleDownloadPdf(row, baseName, report)}
                      >
                        <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{busyPdfId === row.id ? '...' : t.phase2.exports.pdfLabel}</span>
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => void downloadDocx(baseName, report)}
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.phase2.exports.docxLabel}</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyId === row.id}
                        onClick={() => void handleDuplicate(row)}
                        aria-label={locale === 'bn' ? 'আর্টিফ্যাক্ট কপি করুন' : 'Duplicate artifact'}
                      >
                        <Copy className="w-3.5 h-3.5 text-[#334155]" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyId === row.id}
                        onClick={() => {
                          setEditingId(row.id);
                          setEditingTitle(row.title);
                          setConfirmDeleteId(null);
                        }}
                        aria-label={locale === 'bn' ? 'শিরোনাম পরিবর্তন' : 'Rename artifact'}
                      >
                        <Pencil className="w-3.5 h-3.5 text-[#334155]" aria-hidden="true" />
                      </Button>
                      {isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={busyId === row.id}
                            onClick={() => void handleDelete(row.id)}
                          >
                            <span className="text-[#B91C1C]">
                              {locale === 'bn' ? 'নিশ্চিত মুছুন' : 'Confirm'}
                            </span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            {locale === 'bn' ? 'বাতিল' : 'Cancel'}
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busyId === row.id}
                          onClick={() => {
                            setConfirmDeleteId(row.id);
                            setEditingId(null);
                          }}
                          aria-label={t.phase2.exports.deleteArtifact}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-[#B91C1C]" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === 'builder' && (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F1F5F9]">
            <div className="inline-flex items-center gap-2 text-xs text-[#475569]">
              <Cloud className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              <span>
                {activeReportId
                  ? locale === 'bn'
                    ? 'বিদ্যমান ক্লাউড রিপোর্ট সম্পাদনা হচ্ছে — সংরক্ষণ করলে সেটিই আপডেট হবে।'
                    : 'Editing an existing cloud report — saving updates it in place.'
                  : locale === 'bn'
                    ? 'নতুন রিপোর্ট ড্রাফট — সংরক্ষণ করলে ক্লাউড ওয়ার্কস্পেসে জমা হবে।'
                    : 'New report draft — saving creates a cloud workspace artifact.'}
              </span>
            </div>
            {activeReportId && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setActiveReportId(null)}
              >
                {locale === 'bn' ? 'নতুন কপি হিসেবে সংরক্ষণ করুন' : 'Switch to save as new copy'}
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="rep-title"
                className="block text-xs font-medium text-[#334155] mb-1.5"
              >
                {t.phase2.exports.reportTitleLabel}
              </label>
              <input
                id="rep-title"
                type="text"
                maxLength={160}
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label
                htmlFor="rep-client"
                className="block text-xs font-medium text-[#334155] mb-1.5"
              >
                {t.phase2.exports.reportClientLabel}
              </label>
              <input
                id="rep-client"
                type="text"
                maxLength={120}
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label
                htmlFor="rep-author"
                className="block text-xs font-medium text-[#334155] mb-1.5"
              >
                {t.phase2.exports.reportAuthorLabel}
              </label>
              <input
                id="rep-author"
                type="text"
                maxLength={120}
                value={preparedBy}
                onChange={(e) => setPreparedBy(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="rep-summary"
              className="block text-xs font-medium text-[#334155] mb-1.5"
            >
              {t.phase2.exports.reportSummaryLabel}
            </label>
            <textarea
              id="rep-summary"
              rows={3}
              value={executiveSummary}
              onChange={(e) => setExecutiveSummary(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] resize-y"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                {t.phase2.exports.reportSectionsHeading}
              </h2>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setSections((prev) => [
                    ...prev,
                    { id: makeSectionId(), heading: '', content: '' },
                  ])
                }
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.phase2.exports.addSectionButton}</span>
              </Button>
            </div>

            {sections.map((section, idx) => (
              <div
                key={section.id}
                className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={section.heading}
                    placeholder={`${t.phase2.exports.sectionHeadingLabel} ${idx + 1}`}
                    onChange={(e) =>
                      setSections((prev) =>
                        prev.map((s) =>
                          s.id === section.id ? { ...s, heading: e.target.value } : s
                        )
                      )
                    }
                    className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-sm text-[#0F172A]"
                  />
                  {sections.length > 1 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        setSections((prev) => prev.filter((s) => s.id !== section.id))
                      }
                      aria-label={t.phase2.common.remove}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-[#B91C1C]" aria-hidden="true" />
                    </Button>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={section.content}
                  placeholder={t.phase2.exports.sectionContentLabel}
                  onChange={(e) =>
                    setSections((prev) =>
                      prev.map((s) =>
                        s.id === section.id ? { ...s, content: e.target.value } : s
                      )
                    )
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] resize-y"
                />
              </div>
            ))}
          </div>

          <div className="border-t border-[#E2E8F0] pt-4">
            <ExportToolbar
              filenameBase={reportTitle || 'client-report'}
              buildReport={buildCustomReport}
              onSave={handleSaveReport}
            />
          </div>
        </section>
      )}
    </div>
  );
}
