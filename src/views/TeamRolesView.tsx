import { useCallback, useEffect, useState } from 'react';
import { Check, Database, History, Minus, RefreshCw, Shield, Users } from 'lucide-react';
import {
  getRoleList,
  hasPermission,
  PERMISSION_CATALOG,
  ROLE_ORDER,
} from '../config/roles';
import { useAuth } from '../lib/auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import {
  loadActiveWorkspaceSnapshot,
  renameWorkspace,
  type WorkspaceSnapshot,
} from '../lib/supabase/workspace';
import type { UserRole } from '../types/auth';
import type { DisplayDensity } from '../lib/useWorkspacePreferences';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';

interface TeamRolesViewProps {
  density: DisplayDensity;
  onGoToSettings: () => void;
}

export function TeamRolesView({ density, onGoToSettings }: TeamRolesViewProps) {
  const { t, pick } = useI18n();
  const { user, activeRole, setPreviewRole, isPreviewMode } = useAuth();
  const roles = getRoleList();
  const isCompact = density === 'compact';

  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [loadingSnapshot, setLoadingSnapshot] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [workspaceNameInput, setWorkspaceNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const fetchSnapshot = useCallback(async () => {
    if (!user) {
      setSnapshot(null);
      setSnapshotError(null);
      return;
    }
    setLoadingSnapshot(true);
    setSnapshotError(null);
    const res = await loadActiveWorkspaceSnapshot();
    setLoadingSnapshot(false);
    if (res.ok && res.data) {
      setSnapshot(res.data);
      setWorkspaceNameInput(res.data.workspace?.name ?? '');
    } else {
      setSnapshotError(res.error ?? 'Unable to load workspace directory.');
    }
  }, [user]);

  useEffect(() => {
    void fetchSnapshot();
  }, [fetchSnapshot]);

  const handleRenameWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot?.workspace) return;
    setSavingName(true);
    setSaveNotice(null);
    setSnapshotError(null);
    const res = await renameWorkspace(snapshot.workspace.id, workspaceNameInput);
    setSavingName(false);
    if (res.ok && res.data) {
      setSnapshot((prev) => (prev ? { ...prev, workspace: res.data! } : prev));
      setSaveNotice(t.roles.workspaceSavedNote);
    } else {
      setSnapshotError(res.error ?? 'Failed to rename workspace.');
    }
  };

  const canRenameWorkspace = snapshot?.currentRole === 'super_admin' && Boolean(snapshot.workspace);

  return (
    <div className="space-y-8 w-full min-w-0 overflow-x-clip">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {t.roles.title}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl leading-relaxed">
          {t.roles.subtitle}
        </p>
      </header>

      {/* Active Role Preview / Real Role Indicator */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[#0F172A]">{t.roles.previewHeading}</h2>
          <p className="text-xs text-[#64748B] max-w-2xl leading-relaxed">
            {isPreviewMode ? t.roles.previewNotice : t.roles.signedInRoleNote}
          </p>
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          role="radiogroup"
          aria-label={t.roles.previewHeading}
        >
          {roles.map((role) => {
            const selected = activeRole === role.id;
            const disabled = !isPreviewMode;
            return (
              <button
                key={role.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={disabled}
                onClick={() => {
                  if (isPreviewMode) setPreviewRole(role.id as UserRole);
                }}
                className={`text-left p-4 rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-[#1D4ED8] ${
                  selected
                    ? 'bg-[#EFF6FF] border-[#93C5FD]'
                    : disabled
                      ? 'bg-[#F8FAFC] border-[#E2E8F0] opacity-60 cursor-not-allowed'
                      : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1] cursor-pointer'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-sm font-semibold ${
                      selected ? 'text-[#1D4ED8]' : 'text-[#0F172A]'
                    }`}
                  >
                    {pick(role.label)}
                  </span>
                  <span className="font-mono text-xs text-[#64748B] tabular-nums">
                    L{role.level}
                  </span>
                </div>
                <p className="text-xs text-[#475569] leading-relaxed mt-1.5">
                  {pick(role.description)}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Permission Matrix Table */}
      <section className="space-y-3 min-w-0">
        <h2 className="text-base font-semibold text-[#0F172A]">
          {t.roles.matrixHeading}
        </h2>

        <div className="w-full max-w-full bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                <th
                  scope="col"
                  className={`text-left font-semibold text-xs text-[#475569] ${
                    isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'
                  }`}
                >
                  {t.roles.permissionColumn}
                </th>
                {ROLE_ORDER.map((roleId) => {
                  const role = roles.find((r) => r.id === roleId);
                  if (!role) return null;
                  const isActiveCol = activeRole === roleId;
                  return (
                    <th
                      key={roleId}
                      scope="col"
                      className={`text-center font-semibold text-xs whitespace-nowrap ${
                        isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'
                      } ${isActiveCol ? 'text-[#1D4ED8] bg-[#EFF6FF]/60' : 'text-[#475569]'}`}
                    >
                      {pick(role.shortLabel)}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {PERMISSION_CATALOG.map((perm) => (
                <tr key={perm.id} className="hover:bg-[#FAFAFB]">
                  <td className={`${isCompact ? 'px-4 py-2.5' : 'px-5 py-3.5'}`}>
                    <p className="text-sm text-[#0F172A]">{pick(perm.label)}</p>
                    <p className="font-mono text-[11px] text-[#64748B] mt-0.5">
                      {perm.id}
                    </p>
                  </td>
                  {ROLE_ORDER.map((roleId) => {
                    const allowed = hasPermission(roleId, perm.id);
                    const isActiveCol = activeRole === roleId;
                    return (
                      <td
                        key={roleId}
                        className={`text-center ${
                          isCompact ? 'px-3 py-2.5' : 'px-4 py-3.5'
                        } ${isActiveCol ? 'bg-[#EFF6FF]/30' : ''}`}
                      >
                        {allowed ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D]">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.roles.allowedText}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-[#94A3B8]">
                            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span className="sr-only">{t.roles.deniedText}</span>
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Live Workspace Directory & Audit Log */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#0F172A]">
            {t.roles.memberRosterTitle}
          </h2>
          {user && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void fetchSnapshot()}
              disabled={loadingSnapshot}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingSnapshot ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
          )}
        </div>

        {snapshotError && (
          <div
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
          >
            {snapshotError}
          </div>
        )}

        {!user || !snapshot || snapshot.members.length === 0 ? (
          <EmptyState
            icon={<Database className="w-5 h-5" aria-hidden="true" />}
            title={t.roles.memberRosterEmptyTitle}
            description={t.roles.memberRosterEmptyDesc}
            actionLabel={t.roles.configureAction}
            onAction={onGoToSettings}
          />
        ) : (
          <div className="space-y-4">
            {snapshot.workspace && (
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                    <span className="text-xs font-medium text-[#64748B]">
                      {t.roles.workspaceNameLabel}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[#64748B]">
                    {snapshot.workspace.slug}
                  </span>
                </div>

                {canRenameWorkspace ? (
                  <form
                    onSubmit={(e) => void handleRenameWorkspace(e)}
                    className="flex flex-col sm:flex-row sm:items-center gap-2.5"
                  >
                    <input
                      type="text"
                      maxLength={100}
                      value={workspaceNameInput}
                      onChange={(e) => setWorkspaceNameInput(e.target.value)}
                      aria-label={t.roles.workspaceNameLabel}
                      className="flex-1 rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                    />
                    <Button type="submit" variant="primary" size="sm" disabled={savingName}>
                      {t.roles.workspaceSaveButton}
                    </Button>
                  </form>
                ) : (
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {snapshot.workspace.name}
                  </p>
                )}
                {saveNotice && (
                  <p className="text-xs text-[#15803D]">{saveNotice}</p>
                )}
              </div>
            )}

            <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-x-auto">
              <div className="px-5 py-3 border-b border-[#F1F5F9] flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                <Users className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                <span>{snapshot.members.length}</span>
              </div>
              <table className="w-full min-w-[480px] text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#475569]">
                    <th className="text-left font-semibold px-5 py-2.5">User ID</th>
                    <th className="text-left font-semibold px-4 py-2.5">Role</th>
                    <th className="text-left font-semibold px-4 py-2.5">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {snapshot.members.map((member) => {
                    const isSelf = member.user_id === snapshot.currentUserId;
                    return (
                      <tr key={`${member.workspace_id}-${member.user_id}`}>
                        <td className="px-5 py-3 font-mono text-xs text-[#0F172A]">
                          {member.user_id}
                          {isSelf && (
                            <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] font-sans font-medium">
                              {t.roles.youBadge}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-[#334155]">
                          {member.role}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono text-[#64748B]">
                          {member.joined_at.slice(0, 10)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#F1F5F9] flex items-center gap-2">
                <History className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  {t.roles.auditHeading}
                </h3>
              </div>
              {snapshot.auditRestricted ? (
                <p className="px-5 py-4 text-xs text-[#64748B]">{t.roles.auditRestricted}</p>
              ) : snapshot.auditEvents.length === 0 ? (
                <p className="px-5 py-4 text-xs text-[#64748B]">{t.roles.auditEmpty}</p>
              ) : (
                <ul className="divide-y divide-[#F1F5F9]">
                  {snapshot.auditEvents.map((ev) => (
                    <li
                      key={ev.id}
                      className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-mono font-medium text-[#0F172A]">{ev.action}</p>
                        <p className="text-[#64748B]">
                          {ev.target_type}
                          {ev.target_id ? ` · ${ev.target_id.slice(0, 8)}` : ''}
                        </p>
                      </div>
                      <span className="font-mono text-[#64748B]">
                        {ev.created_at.slice(0, 16).replace('T', ' ')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
