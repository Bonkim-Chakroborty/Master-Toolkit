import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Lock,
  LogIn,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../lib/auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import {
  deleteWorkspaceArtifact,
  listWorkspaceArtifacts,
  saveWorkspaceArtifact,
  type WorkspaceArtifactRow,
} from '../lib/supabase/artifacts';
import type { Json } from '../lib/supabase/types';
import {
  downloadCsv,
  downloadDocx,
  downloadJson,
  downloadTxt,
  reportToCsvString,
  reportToPlainText,
  slugifyFilename,
  type StructuredReport,
} from '../utils/exportEngine';
import { Button } from '../components/ui/Button';
import { ExportToolbar } from '../components/export/ExportToolbar';

type ExportTab = 'saved' | 'builder';

interface ReportSectionDraft {
  id: string;
  heading: string;
  content: string;
}

interface ExportCenterViewProps {
  onOpenAuthModal: () => void;
}

function makeSectionId(): string {
  return `sec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function artifactToStructuredReport(row: WorkspaceArtifactRow): StructuredReport {
  const payload =
    row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)
      ? (row.payload as Record<string, unknown>)
      : {};

  if (row.artifact_type === 'client_report' && Array.isArray(payload.sections)) {
    const sections = payload.sections
      .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
      .map((s) => ({
        heading: typeof s.heading === 'string' ? s.heading : 'Section',
        paragraphs: typeof s.content === 'string' ? s.content.split('\n').filter(Boolean) : undefined,
        bullets: Array.isArray(s.bullets)
          ? s.bullets.filter((b): b is string => typeof b === 'string')
          : undefined,
      }));
    return {
      title: row.title,
      clientName: typeof payload.clientName === 'string' ? payload.clientName : undefined,
      preparedBy: typeof payload.preparedBy === 'string' ? payload.preparedBy : undefined,
      generatedAt: row.updated_at.slice(0, 10),
      locale: row.locale,
      executiveSummary:
        typeof payload.executiveSummary === 'string' ? payload.executiveSummary : undefined,
      sections,
    };
  }

  if (row.artifact_type === 'ai_copy' && Array.isArray(payload.items)) {
    const items = payload.items.filter(
      (entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object'
    );
    const headers = items.length > 0 ? Object.keys(items[0] ?? {}) : ['Value'];
    return {
      title: row.title,
      generatedAt: row.updated_at.slice(0, 10),
      locale: row.locale,
      executiveSummary: typeof payload.summary === 'string' ? payload.summary : undefined,
      sections: [
        {
          heading: typeof payload.mode === 'string' ? payload.mode : 'AI Copy',
          table: {
            headers,
            rows: items.map((item) =>
              headers.map((k) => String(item[k] ?? ''))
            ),
          },
        },
      ],
    };
  }

  const flatRows = Object.entries(payload).map(([k, v]) => [
    k,
    typeof v === 'string' ? v : JSON.stringify(v),
  ]);
  return {
    title: row.title,
    generatedAt: row.updated_at.slice(0, 10),
    locale: row.locale,
    sections: [
      {
        heading: row.artifact_type,
        table: {
          headers: ['Field', 'Value'],
          rows: flatRows.length > 0 ? flatRows : [['data', '{}']],
        },
      },
    ],
  };
}

export function ExportCenterView({ onOpenAuthModal }: ExportCenterViewProps) {
  const { t, locale } = useI18n();
  const { user, activeRole, can } = useAuth();
  const allowed = can('tools:marketing') || can('tools:web_dev');

  const [tab, setTab] = useState<ExportTab>('saved');
  const [artifacts, setArtifacts] = useState<WorkspaceArtifactRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadState, setLoadState] = useState<
    'idle' | 'unauthenticated' | 'no_workspace' | 'migration_missing' | 'error'
  >('idle');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Quick Report Builder state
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
    } else if (res.errorCode === 'unauthenticated') {
      setLoadState('unauthenticated');
      setArtifacts([]);
    } else {
      setLoadState('error');
      setLoadError(res.errorMessage || t.phase2.common.exportError);
    }
  }, [t, user]);

  useEffect(() => {
    if (allowed && tab === 'saved') {
      void loadArtifacts();
    }
  }, [allowed, loadArtifacts, tab]);

  const handleDelete = async (id: string) => {
    setBusyId(id);
    const res = await deleteWorkspaceArtifact(id);
    setBusyId(null);
    if (res.ok) {
      setArtifacts((prev) => prev.filter((item) => item.id !== id));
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
          paragraphs: s.content
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean),
        })),
    };
  }, [clientName, executiveSummary, locale, preparedBy, reportTitle, sections, user]);

  const handleSaveReport = useCallback(async () => {
    if (!user) return { ok: false, hint: t.phase2.common.saveSignInHint };
    const title = reportTitle.trim() || 'Client Report';
    const saveRes = await saveWorkspaceArtifact({
      toolSlug: 'export-report-center',
      artifactType: 'client_report',
      title,
      locale,
      payload: {
        clientName: clientName.trim(),
        preparedBy: preparedBy.trim() || user.fullName || user.email || '',
        executiveSummary: executiveSummary.trim(),
        sections: sections
          .filter((s) => s.heading.trim() || s.content.trim())
          .map((s) => ({ heading: s.heading.trim(), content: s.content.trim() })),
      } as unknown as Json,
    });
    if (saveRes.ok) {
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
  }, [clientName, executiveSummary, loadArtifacts, locale, preparedBy, reportTitle, sections, t, user]);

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
            Active role: {activeRole}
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
          {loadState === 'unauthenticated' && (
            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="text-sm text-[#1E3A8A]">
                <p className="font-semibold">{t.phase2.common.signInRequired}</p>
                <p className="mt-1">{t.phase2.common.saveSignInHint}</p>
              </div>
              <Button variant="primary" size="sm" onClick={onOpenAuthModal} className="shrink-0">
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{t.phase2.common.signInAction}</span>
              </Button>
            </div>
          )}

          {loadState === 'migration_missing' && (
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-5 text-sm text-[#92400E]">
              <p className="font-semibold">Migration 002 pending</p>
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

          {loadState === 'idle' && !loading && artifacts.length === 0 && (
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

          {artifacts.length > 0 && (
            <div className="space-y-3">
              {artifacts.map((row) => {
                const baseName = slugifyFilename(row.title);
                const report = artifactToStructuredReport(row);
                return (
                  <article
                    key={row.id}
                    className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#F1F5F9] text-[#334155] text-xs font-medium">
                          {t.phase2.exports.typeLabels[row.artifact_type]}
                        </span>
                        <span className="text-xs font-mono text-[#64748B]">
                          {row.locale.toUpperCase()} · {row.updated_at.slice(0, 10)}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#0F172A] mt-1.5 truncate">
                        {row.title}
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                        variant="primary"
                        size="sm"
                        onClick={() => void downloadDocx(baseName, report)}
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>DOCX</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyId === row.id}
                        onClick={() => void handleDelete(row.id)}
                        aria-label={t.phase2.exports.deleteArtifact}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[#B91C1C]" aria-hidden="true" />
                      </Button>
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
