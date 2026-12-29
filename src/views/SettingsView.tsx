import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Globe,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../lib/auth/AuthContext';
import { getActiveSessionAccessToken } from '../lib/supabase/artifacts';
import {
  buildWorkspaceHeaders,
  getActiveWorkspaceId,
  isWorkspaceForbiddenResponse,
  notifyWorkspaceForbidden,
} from '../lib/workspace/activeWorkspace';
import { useI18n } from '../i18n/I18nContext';
import { copyTextToClipboard } from '../utils/clipboard';
import type { DisplayDensity } from '../lib/useWorkspacePreferences';
import { Button } from '../components/ui/Button';

interface AiStatusData {
  configured: boolean;
  provider: string;
  model: string;
  modes?: string[];
}

type MigrationTabKey =
  | 'phase1'
  | 'phase2'
  | 'phase3'
  | 'owner_proposal'
  | 'proposal_005'
  | 'proposal_006'
  | 'proposal_007'
  | 'proposal_008'
  | 'proposal_009';

interface VerifyTableEntry {
  name: string;
  exists: boolean;
  code: string | null;
}

interface VerifyResponse {
  configured: boolean;
  authReachable: boolean;
  authStatus: number | null;
  dbReachable: boolean;
  anonDiffersFromService: boolean;
  allTablesPresent: boolean;
  tables: VerifyTableEntry[];
  allPhase2TablesPresent?: boolean;
  phase2Tables?: VerifyTableEntry[];
  checkedAt: string;
  error?: string;
}

interface SettingsViewProps {
  density: DisplayDensity;
  onChangeDensity: (next: DisplayDensity) => void;
}

export function SettingsView({ density, onChangeDensity }: SettingsViewProps) {
  const { locale, setLocale, t } = useI18n();
  const { health, activeRole, user, activeWorkspaceId } = useAuth();
  const isSuperAdmin = activeRole === 'super_admin';
  const [migrationTab, setMigrationTab] = useState<MigrationTabKey>('phase1');
  const [sql, setSql] = useState<string>('');
  const [sqlFilename, setSqlFilename] = useState<string>('001_phase1_foundation.sql');
  const [sqlError, setSqlError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatusData | null>(null);

  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSuperAdmin) return;
    let active = true;
    fetch('/api/ai/status', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as AiStatusData;
      })
      .then((data) => {
        if (active) setAiStatus(data);
      })
      .catch(() => {
        if (active) setAiStatus(null);
      });
    return () => {
      active = false;
    };
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    let active = true;
    if (!user) {
      setSql('');
      setSqlError(
        locale === 'bn'
          ? 'মাইগ্রেশন SQL প্রিভিউ দেখতে অনুগ্রহ করে Super Admin অ্যাকাউন্ট দিয়ে সাইন ইন করুন।'
          : 'Sign in with a verified Super Admin account to preview SQL migrations.'
      );
      return;
    }
    const endpointMap: Record<MigrationTabKey, string> = {
      phase1: '/api/migrations/phase1',
      phase2: '/api/migrations/phase2',
      phase3: '/api/migrations/phase3',
      owner_proposal: '/api/migrations/owner-proposal',
      proposal_005: '/api/migrations/trainer-directory-proposal',
      proposal_006: '/api/migrations/assessments-proposal',
      proposal_007: '/api/migrations/training-proposal',
      proposal_008: '/api/migrations/protect-last-super-admin-proposal',
      proposal_009: '/api/migrations/restrict-global-tools-proposal',
    };
    const endpoint = endpointMap[migrationTab];
    setSql('');
    setSqlError(null);
    getActiveSessionAccessToken()
      .then(async (token) => {
        if (!token) {
          if (active) {
            setSqlError(
              locale === 'bn'
                ? 'মাইগ্রেশন SQL প্রিভিউ দেখতে অনুগ্রহ করে Super Admin অ্যাকাউন্ট দিয়ে সাইন ইন করুন।'
                : 'Sign in with a verified Super Admin account to preview SQL migrations.'
            );
          }
          return;
        }
        const wsId = activeWorkspaceId ?? getActiveWorkspaceId();
        const res = await fetch(endpoint, {
          headers: buildWorkspaceHeaders(token, wsId),
          cache: 'no-store',
        });
        const data = (await res.json().catch(() => ({}))) as {
          filename?: string;
          sql?: string;
          error?: string;
          code?: string;
        };
        if (!res.ok) {
          if (isWorkspaceForbiddenResponse(res.status, data.code)) {
            notifyWorkspaceForbidden({ code: data.code, message: data.error, workspaceId: wsId });
          }
          throw new Error(data.error || 'Failed to load migration');
        }
        if (active) {
          setSqlFilename(data.filename ?? '');
          setSql(data.sql ?? '');
          setSqlError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setSqlError(err instanceof Error && err.message ? err.message : t.settings.migrationError);
        }
      });
    return () => {
      active = false;
    };
  }, [activeWorkspaceId, isSuperAdmin, locale, migrationTab, t.settings.migrationError, user]);

  const handleVerifyConnection = async () => {
    setVerifying(true);
    setVerifyError(null);
    try {
      const res = await fetch('/api/supabase/verify', { cache: 'no-store' });
      const data = (await res.json()) as VerifyResponse;
      setVerifyResult(data);
    } catch {
      setVerifyError(t.settings.verifyError);
    } finally {
      setVerifying(false);
    }
  };

  const handleCopySql = async () => {
    if (!sql) return;
    setCopyError(null);
    const res = await copyTextToClipboard(sql);
    if (res.ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      setCopyError(t.settings.copyFailed);
    }
  };

  const readinessItems = [
    {
      label: t.settings.dbStatusLabel,
      configured: Boolean(health?.database.configured),
      optional: false,
      icon: Database,
    },
    {
      label: t.settings.authStatusLabel,
      configured: Boolean(health?.database.authConfigured),
      optional: false,
      icon: ShieldCheck,
    },
    {
      label: t.settings.serviceKeyLabel,
      configured: Boolean(health?.database.serviceKeyConfigured),
      optional: true,
      icon: KeyRound,
    },
  ];

  return (
    <div className="space-y-8">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {t.settings.title}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl leading-relaxed">
          {t.settings.subtitle}
        </p>
      </header>

      {/* Preferences */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#F1F5F9]">
        <div className="p-5 sm:p-6">
          <h2 className="text-base font-semibold text-[#0F172A]">
            {t.settings.preferencesHeading}
          </h2>
        </div>

        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
              <p className="text-sm font-medium text-[#0F172A]">
                {t.settings.languageLabel}
              </p>
            </div>
            <p className="text-xs text-[#64748B] max-w-md">
              {t.settings.languageDesc}
            </p>
          </div>

          <div
            className="inline-flex items-center p-1 bg-[#F1F5F9] rounded-lg border border-[#E2E8F0] self-start sm:self-auto"
            role="group"
            aria-label={t.settings.languageLabel}
          >
            <button
              type="button"
              onClick={() => setLocale('en')}
              aria-pressed={locale === 'en'}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                locale === 'en'
                  ? 'bg-white text-[#0F172A]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLocale('bn')}
              aria-pressed={locale === 'bn'}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                locale === 'bn'
                  ? 'bg-white text-[#0F172A]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              বাংলা
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-[#0F172A]">
              {t.settings.densityLabel}
            </p>
            <p className="text-xs text-[#64748B] max-w-md">
              {t.settings.densityDesc}
            </p>
          </div>

          <div
            className="inline-flex items-center p-1 bg-[#F1F5F9] rounded-lg border border-[#E2E8F0] self-start sm:self-auto"
            role="group"
            aria-label={t.settings.densityLabel}
          >
            <button
              type="button"
              onClick={() => onChangeDensity('comfortable')}
              aria-pressed={density === 'comfortable'}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                density === 'comfortable'
                  ? 'bg-white text-[#0F172A]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {t.settings.densityComfortable}
            </button>
            <button
              type="button"
              onClick={() => onChangeDensity('compact')}
              aria-pressed={density === 'compact'}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                density === 'compact'
                  ? 'bg-white text-[#0F172A]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {t.settings.densityCompact}
            </button>
          </div>
        </div>
      </section>

      {!isSuperAdmin ? (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
          <Lock className="w-6 h-6 text-[#B45309] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F172A] mt-3">
            {t.phase2.common.restrictedTitle}
          </h2>
          <p className="text-sm text-[#475569] mt-2">
            {locale === 'bn'
              ? 'সিস্টেম কনফিগারেশন, ডাটাবেস যাচাই এবং মাইগ্রেশন প্রিভিউ শুধুমাত্র Super Admin ভূমিকার জন্য সংরক্ষিত।'
              : 'System configuration, database verification, and migration previews are restricted to Super Admin accounts.'}
          </p>
          <p className="text-xs font-mono text-[#64748B] mt-3">
            {t.phase2.exports.activeRoleLabel} {activeRole}
          </p>
        </section>
      ) : (
        <>
      {/* Supabase Readiness + Live Connection Test */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#F1F5F9] flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              {t.settings.backendHeading}
            </h2>
            <p className="text-xs text-[#64748B] mt-1">{t.settings.backendDesc}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleVerifyConnection}
            disabled={verifying}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{verifying ? t.settings.verifyingButton : t.settings.verifyButton}</span>
          </Button>
        </div>

        <ul className="divide-y divide-[#F1F5F9]">
          {readinessItems.map((item) => {
            const Icon = item.icon;
            const statusText = item.configured
              ? t.settings.statusConnected
              : item.optional
                ? t.settings.statusOptional
                : t.settings.statusPending;
            const statusClass = item.configured
              ? 'text-[#15803D]'
              : item.optional
                ? 'text-[#64748B]'
                : 'text-[#B45309]';
            return (
              <li
                key={item.label}
                className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4"
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                  <span className="text-sm font-medium text-[#0F172A]">
                    {item.label}
                  </span>
                </div>
                <span className={`text-xs font-medium whitespace-nowrap ${statusClass}`}>
                  {statusText}
                </span>
              </li>
            );
          })}
        </ul>

        {verifyError && (
          <div className="px-5 sm:px-6 py-3 border-t border-[#FECACA] bg-[#FEF2F2]">
            <p className="text-xs text-[#B91C1C]" role="alert">
              {verifyError}
            </p>
          </div>
        )}

        {verifyResult && (
          <div className="px-5 sm:px-6 py-4 border-t border-[#E2E8F0] bg-[#FAFAFB] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="flex items-center justify-between sm:block">
                <span className="text-[#64748B]">{t.settings.verifyAuthLabel}</span>
                <p
                  className={`font-medium mt-0.5 tabular-nums ${
                    verifyResult.authReachable ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {verifyResult.authReachable
                    ? `${t.settings.verifyReachable} (${verifyResult.authStatus ?? 200})`
                    : t.settings.verifyUnreachable}
                </p>
              </div>
              <div className="flex items-center justify-between sm:block">
                <span className="text-[#64748B]">{t.settings.verifyDbLabel}</span>
                <p
                  className={`font-medium mt-0.5 ${
                    verifyResult.dbReachable ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {verifyResult.dbReachable
                    ? t.settings.verifyReachable
                    : t.settings.verifyUnreachable}
                </p>
              </div>
              <div className="flex items-center justify-between sm:block">
                <span className="text-[#64748B]">{t.settings.verifyKeySepLabel}</span>
                <p
                  className={`font-medium mt-0.5 ${
                    verifyResult.anonDiffersFromService ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {verifyResult.anonDiffersFromService
                    ? t.settings.statusOk
                    : t.settings.statusWarning}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 pt-2 border-t border-[#E2E8F0]">
              {verifyResult.tables.map((tbl) => (
                <div
                  key={tbl.name}
                  className="flex items-center justify-between gap-4 text-xs py-1"
                >
                  <span className="font-mono text-[#0F172A] truncate">{tbl.name}</span>
                  <span
                    className={`font-medium whitespace-nowrap ${
                      tbl.exists
                        ? 'text-[#15803D]'
                        : verifyResult.dbReachable
                          ? 'text-[#B45309]'
                          : 'text-[#B91C1C]'
                    }`}
                  >
                    {tbl.exists
                      ? tbl.code === 'RLS_PROTECTED'
                        ? `${t.settings.verifyTablePresent} (RLS)`
                        : t.settings.verifyTablePresent
                      : verifyResult.dbReachable
                        ? t.settings.verifyTableMissing
                        : t.settings.verifyUnreachable}
                  </span>
                </div>
              ))}
            </div>

            {verifyResult.phase2Tables && verifyResult.phase2Tables.length > 0 && (
              <div className="pt-2 border-t border-[#E2E8F0] space-y-1.5">
                <p className="text-xs font-medium text-[#475569]">
                  {t.settings.verifyPhase2Heading}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2">
                  {verifyResult.phase2Tables.map((tbl) => (
                    <div
                      key={tbl.name}
                      className="flex items-center justify-between gap-4 text-xs py-1"
                    >
                      <span className="font-mono text-[#0F172A] truncate">{tbl.name}</span>
                      <span
                        className={`font-medium whitespace-nowrap ${
                          tbl.exists
                            ? 'text-[#15803D]'
                            : verifyResult.dbReachable
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }`}
                      >
                        {tbl.exists
                          ? tbl.code === 'RLS_PROTECTED'
                            ? `${t.settings.verifyTablePresent} (RLS)`
                            : t.settings.verifyTablePresent
                          : verifyResult.dbReachable
                            ? t.settings.verifyTableMissing
                            : t.settings.verifyUnreachable}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="px-5 sm:px-6 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0]">
          <p className="text-xs font-medium text-[#475569] mb-2">
            {t.settings.envChecklistTitle}
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-xs text-[#0F172A]">
            <span>VITE_SUPABASE_URL</span>
            <span>VITE_SUPABASE_ANON_KEY</span>
            <span>GEMINI_API_KEY</span>
            <span className="text-[#64748B]">SUPABASE_SERVICE_ROLE_KEY (optional)</span>
          </div>
        </div>
      </section>

      {/* AI / Gemini Readiness */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#F1F5F9] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F172A]">
              {t.settings.aiHeading}
            </h2>
          </div>
          <span
            className={`text-xs font-medium whitespace-nowrap ${
              aiStatus?.configured ? 'text-[#15803D]' : 'text-[#B45309]'
            }`}
          >
            {aiStatus?.configured ? t.settings.statusConnected : t.settings.statusPending}
          </span>
        </div>
        <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <p className="text-[#64748B]">{t.settings.aiStatusLabel}</p>
            <p className="font-mono font-medium text-[#0F172A] mt-1">
              {aiStatus?.provider ?? 'gemini'} ·{' '}
              {aiStatus?.configured ? t.settings.statusOk : t.settings.statusPending}
            </p>
          </div>
          <div>
            <p className="text-[#64748B]">{t.settings.aiModelLabel}</p>
            <p className="font-mono font-medium text-[#0F172A] mt-1">
              {aiStatus?.model ?? '—'}
            </p>
          </div>
          {aiStatus?.modes && aiStatus.modes.length > 0 && (
            <div className="sm:col-span-2">
              <p className="text-[#64748B] mb-1.5">{t.settings.aiModesLabel}</p>
              <div className="flex flex-wrap gap-1.5">
                {aiStatus.modes.map((m) => (
                  <span
                    key={m}
                    className="px-2 py-0.5 rounded bg-[#F1F5F9] font-mono text-[11px] text-[#334155]"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* SQL Migration Preview */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#F1F5F9] flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-base font-semibold text-[#0F172A]">
              {t.settings.migrationHeading}
            </h2>
            <p className="text-xs text-[#64748B] leading-relaxed">
              {t.settings.migrationDesc}
            </p>
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg border border-[#E2E8F0]">
              {(
                [
                  'phase1',
                  'phase2',
                  'phase3',
                  'owner_proposal',
                  'proposal_005',
                  'proposal_006',
                  'proposal_007',
                  'proposal_008',
                  'proposal_009',
                ] as const
              ).map((tabKey) => {
                const labels: Record<MigrationTabKey, string> = {
                  phase1: t.settings.migrationPhase1Tab,
                  phase2: t.settings.migrationPhase2Tab,
                  phase3: t.settings.migrationPhase3Tab,
                  owner_proposal: t.settings.migrationOwnerProposalTab,
                  proposal_005: t.settings.migrationProposal005Tab,
                  proposal_006: t.settings.migrationProposal006Tab,
                  proposal_007: t.settings.migrationProposal007Tab,
                  proposal_008: t.settings.migrationProposal008Tab,
                  proposal_009: t.settings.migrationProposal009Tab,
                };
                return (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setMigrationTab(tabKey)}
                    className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                      migrationTab === tabKey
                        ? 'bg-white text-[#0F172A]'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {labels[tabKey]}
                  </button>
                );
              })}
            </div>
            <p className="font-mono text-xs text-[#475569]">
              supabase/
              {migrationTab === 'owner_proposal' ||
              migrationTab === 'proposal_005' ||
              migrationTab === 'proposal_006' ||
              migrationTab === 'proposal_007' ||
              migrationTab === 'proposal_008' ||
              migrationTab === 'proposal_009'
                ? 'proposals'
                : 'migrations'}
              /{sqlFilename}
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleCopySql()}
              disabled={!sql}
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copied ? t.settings.copiedSql : t.settings.copySql}</span>
            </Button>
            {copyError && (
              <p role="alert" className="text-[11px] text-[#B91C1C]">
                {copyError}
              </p>
            )}
          </div>
        </div>

        <div className="p-4 bg-[#0F172A] text-[#E2E8F0] overflow-x-auto max-h-96 overflow-y-auto">
          {sqlError ? (
            <p className="text-xs text-[#FCA5A5]">{sqlError}</p>
          ) : (
            <pre className="font-mono text-xs leading-relaxed whitespace-pre">
              {sql || '-- Loading migration...'}
            </pre>
          )}
        </div>
      </section>
        </>
      )}
    </div>
  );
}
