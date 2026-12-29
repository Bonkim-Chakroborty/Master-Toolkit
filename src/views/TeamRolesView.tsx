import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardCheck,
  Database,
  History,
  MailPlus,
  Minus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  getRoleList,
  hasPermission,
  PERMISSION_CATALOG,
  ROLE_ORDER,
} from '../config/roles';
import { useAuth } from '../lib/auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import {
  createWorkspaceInvitation,
  listTrainerSignoffs,
  listWorkspaceInvitations,
  loadActiveWorkspaceSnapshot,
  renameWorkspace,
  saveTrainerSignoff,
  updateWorkspaceInvitationStatus,
  updateWorkspaceMemberRole,
  type TrainerSignoffRecord,
  type WorkspaceInvitationRecord,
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
  const { locale, t, pick } = useI18n();
  const {
    user,
    activeRole,
    roleSource,
    requestedAccountType,
    roleLookupError,
    setPreviewRole,
    isPreviewMode,
    refreshRole,
  } = useAuth();
  const roles = getRoleList();
  const isCompact = density === 'compact';

  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [loadingSnapshot, setLoadingSnapshot] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [workspaceNameInput, setWorkspaceNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [memberQuery, setMemberQuery] = useState('');
  const [memberRoleFilter, setMemberRoleFilter] = useState<'all' | UserRole>('all');
  const [auditQuery, setAuditQuery] = useState('');
  const [auditTargetFilter, setAuditTargetFilter] = useState<string>('all');
  const [auditPage, setAuditPage] = useState(1);
  const AUDIT_PAGE_SIZE = 10;

  // Invitations state (Proposal 006 aware)
  const [invitations, setInvitations] = useState<WorkspaceInvitationRecord[]>([]);
  const [inviteMigrationMissing, setInviteMigrationMissing] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<UserRole, 'super_admin'>>('team_member');
  const [inviteNote, setInviteNote] = useState('');
  const [inviteDays, setInviteDays] = useState(14);
  const [inviteBusy, setInviteBusy] = useState(false);

  // Trainer sign-off state (Proposal 005 aware)
  const [signoffs, setSignoffs] = useState<TrainerSignoffRecord[]>([]);
  const [signoffMigrationMissing, setSignoffMigrationMissing] = useState<string | null>(null);
  const [signoffError, setSignoffError] = useState<string | null>(null);
  const [signoffNotice, setSignoffNotice] = useState<string | null>(null);
  const [signoffLearnerId, setSignoffLearnerId] = useState('');
  const [signoffModuleId, setSignoffModuleId] = useState('module-01-fundamentals');
  const [signoffStatus, setSignoffStatus] = useState<'pending' | 'verified' | 'needs_review'>('verified');
  const [signoffNote, setSignoffNote] = useState('');
  const [signoffBusy, setSignoffBusy] = useState(false);

  const loadGovernanceExtras = useCallback(async (role: UserRole | null) => {
    if (!role) return;
    const isTrainer = role === 'super_admin' || role === 'admin_trainer';
    const tasks: Promise<void>[] = [
      listTrainerSignoffs().then((res) => {
        if (res.ok && res.data) {
          setSignoffs(res.data.signoffs);
          setSignoffMigrationMissing(null);
          setSignoffError(null);
        } else if (res.code === 'MIGRATION_REQUIRED') {
          setSignoffMigrationMissing(res.proposalFile ?? 'supabase/proposals/005_trainer_signoff_and_member_display_proposal.sql');
          setSignoffs([]);
        } else {
          setSignoffError(res.error ?? null);
        }
      }),
    ];
    if (isTrainer) {
      tasks.push(
        listWorkspaceInvitations().then((res) => {
          if (res.ok && res.data) {
            setInvitations(res.data.invitations);
            setInviteMigrationMissing(null);
            setInviteError(null);
          } else if (res.code === 'MIGRATION_REQUIRED') {
            setInviteMigrationMissing(res.proposalFile ?? 'supabase/proposals/006_quiz_assessments_and_invitations_proposal.sql');
            setInvitations([]);
          } else {
            setInviteError(res.error ?? null);
          }
        })
      );
    }
    await Promise.all(tasks);
  }, []);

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
      if (res.data.members.length > 0) {
        setSignoffLearnerId((prev) => prev || res.data!.members[0].user_id);
      }
      void loadGovernanceExtras(res.data.currentRole);
    } else {
      setSnapshotError(res.error ?? 'Unable to load workspace directory.');
    }
  }, [loadGovernanceExtras, user]);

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

  const handleChangeMemberRole = async (targetUserId: string, nextRole: UserRole) => {
    if (!snapshot?.workspace || !snapshot.currentUserId || !snapshot.currentRole) return;
    setUpdatingUserId(targetUserId);
    setSaveNotice(null);
    setSnapshotError(null);
    const res = await updateWorkspaceMemberRole({
      workspaceId: snapshot.workspace.id,
      targetUserId,
      nextRole,
      actorUserId: snapshot.currentUserId,
      actorRole: snapshot.currentRole,
      currentMembers: snapshot.members,
    });
    setUpdatingUserId(null);
    if (res.ok && res.data) {
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              members: prev.members.map((m) =>
                m.user_id === targetUserId ? { ...res.data!, full_name: m.full_name } : m
              ),
            }
          : prev
      );
      setSaveNotice(t.roles.roleUpdatedNote);
      void refreshRole();
    } else {
      setSnapshotError(res.error ?? t.roles.roleUpdateError);
    }
  };

  const handleCreateInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviteBusy(true);
    setInviteError(null);
    const res = await createWorkspaceInvitation({
      email: inviteEmail.trim(),
      intendedRole: inviteRole,
      note: inviteNote.trim(),
      expiresInDays: inviteDays,
    });
    setInviteBusy(false);
    if (res.ok && res.data) {
      setInvitations((prev) => [res.data!.invitation, ...prev]);
      setInviteEmail('');
      setInviteNote('');
    } else if (res.code === 'MIGRATION_REQUIRED') {
      setInviteMigrationMissing(res.proposalFile ?? 'supabase/proposals/006_quiz_assessments_and_invitations_proposal.sql');
    } else {
      setInviteError(res.error ?? 'Failed to create invitation.');
    }
  };

  const handleRevokeInvitation = async (invitationId: string) => {
    setInviteBusy(true);
    setInviteError(null);
    const res = await updateWorkspaceInvitationStatus(invitationId, 'revoked');
    setInviteBusy(false);
    if (res.ok && res.data) {
      setInvitations((prev) =>
        prev.map((inv) => (inv.id === invitationId ? res.data!.invitation : inv))
      );
    } else {
      setInviteError(res.error ?? 'Failed to revoke invitation.');
    }
  };

  const handleSaveSignoff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signoffLearnerId || !signoffModuleId.trim()) return;
    setSignoffBusy(true);
    setSignoffError(null);
    setSignoffNotice(null);
    const res = await saveTrainerSignoff({
      learnerId: signoffLearnerId,
      moduleId: signoffModuleId.trim(),
      status: signoffStatus,
      trainerNote: signoffNote.trim(),
    });
    setSignoffBusy(false);
    if (res.ok && res.data) {
      setSignoffs((prev) => [
        res.data!.signoff,
        ...prev.filter((s) => s.id !== res.data!.signoff.id),
      ]);
      setSignoffNote('');
      setSignoffNotice(
        locale === 'bn' ? 'প্রশিক্ষক সাইন-অফ সংরক্ষিত হয়েছে।' : 'Trainer sign-off saved.'
      );
    } else if (res.code === 'MIGRATION_REQUIRED') {
      setSignoffMigrationMissing(res.proposalFile ?? 'supabase/proposals/005_trainer_signoff_and_member_display_proposal.sql');
    } else {
      setSignoffError(res.error ?? 'Failed to save trainer sign-off.');
    }
  };

  const canRenameWorkspace = snapshot?.currentRole === 'super_admin' && Boolean(snapshot.workspace);
  const canManageRoles = snapshot?.currentRole === 'super_admin' && Boolean(snapshot.workspace);
  const isTrainerOrAdmin =
    snapshot?.currentRole === 'super_admin' || snapshot?.currentRole === 'admin_trainer';
  const superAdminCount =
    snapshot?.members.filter((m) => m.role === 'super_admin').length ?? 0;

  const memberNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of snapshot?.members ?? []) {
      map.set(m.user_id, m.full_name?.trim() || m.user_id.slice(0, 8));
    }
    return map;
  }, [snapshot]);

  const filteredMembers = useMemo(() => {
    if (!snapshot) return [];
    const q = memberQuery.trim().toLowerCase();
    return snapshot.members.filter((m) => {
      if (memberRoleFilter !== 'all' && m.role !== memberRoleFilter) return false;
      if (!q) return true;
      return (
        m.user_id.toLowerCase().includes(q) ||
        (m.full_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [memberQuery, memberRoleFilter, snapshot]);

  const auditTargetTypes = useMemo(() => {
    if (!snapshot) return [];
    return Array.from(new Set(snapshot.auditEvents.map((ev) => ev.target_type))).sort();
  }, [snapshot]);

  const filteredAuditEvents = useMemo(() => {
    if (!snapshot) return [];
    const q = auditQuery.trim().toLowerCase();
    return snapshot.auditEvents.filter((ev) => {
      if (auditTargetFilter !== 'all' && ev.target_type !== auditTargetFilter) return false;
      if (!q) return true;
      return `${ev.action} ${ev.target_type} ${ev.target_id ?? ''}`.toLowerCase().includes(q);
    });
  }, [auditQuery, auditTargetFilter, snapshot]);

  const auditTotalPages = Math.max(1, Math.ceil(filteredAuditEvents.length / AUDIT_PAGE_SIZE));
  const safeAuditPage = Math.min(auditPage, auditTotalPages);
  const pagedAuditEvents = filteredAuditEvents.slice(
    (safeAuditPage - 1) * AUDIT_PAGE_SIZE,
    safeAuditPage * AUDIT_PAGE_SIZE
  );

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

      {user && roleSource === 'default_unassigned' && (
        <div
          role="status"
          className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#92400E]">{t.roles.unassignedTitle}</p>
              <p className="text-xs text-[#92400E] leading-relaxed max-w-2xl">
                {t.roles.unassignedBody}
              </p>
              {requestedAccountType && (
                <p className="text-xs text-[#92400E]">
                  {t.authModal.requestedTypeLabel}:{' '}
                  <span className="font-mono font-medium">{requestedAccountType}</span>
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                await refreshRole();
                await fetchSnapshot();
              }}
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.roles.refreshRoleButton}</span>
            </Button>
            <Button variant="primary" size="sm" onClick={onGoToSettings}>
              {t.roles.configureAction}
            </Button>
          </div>
        </div>
      )}

      {user && roleSource === 'lookup_error' && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[#991B1B]">{t.roles.lookupErrorTitle}</p>
            <p className="text-xs text-[#991B1B]">{t.roles.lookupErrorBody}</p>
            {roleLookupError && (
              <p className="text-[11px] font-mono text-[#991B1B]">{roleLookupError}</p>
            )}
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              await refreshRole();
              await fetchSnapshot();
            }}
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.roles.refreshRoleButton}</span>
          </Button>
        </div>
      )}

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
              <span>{t.roles.refreshButton}</span>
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

            <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#F1F5F9] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-[#0F172A]">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                    <span>
                      {filteredMembers.length} / {snapshot.members.length}
                    </span>
                  </div>
                  {!canManageRoles && (
                    <span className="text-xs font-normal text-[#64748B]">
                      {t.roles.superAdminOnlyRoleHint}
                    </span>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="relative flex-1 max-w-xs">
                    <Search
                      className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={memberQuery}
                      onChange={(e) => setMemberQuery(e.target.value)}
                      placeholder={t.roles.searchMembersPlaceholder}
                      aria-label={t.roles.searchMembersPlaceholder}
                      className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                    />
                  </div>
                  <select
                    value={memberRoleFilter}
                    onChange={(e) => setMemberRoleFilter(e.target.value as 'all' | UserRole)}
                    aria-label={t.roles.allRolesFilter}
                    className="h-8 px-2.5 text-xs rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A]"
                  >
                    <option value="all">{t.roles.allRolesFilter}</option>
                    {ROLE_ORDER.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[11px] text-[#64748B] leading-relaxed">
                  {snapshot.displayNameAvailable
                    ? locale === 'bn'
                      ? 'Proposal 005 সক্রিয়: প্রদর্শিত নাম নিরাপদ RPC থেকে লোড হচ্ছে (ইমেইল গোপন রাখা হয়)।'
                      : 'Proposal 005 active: member display names loaded via safe workspace RPC (email addresses omitted).'
                    : `${t.roles.memberNameNote} (${
                        locale === 'bn'
                          ? 'SQL Proposal 005 প্রয়োগ না করা পর্যন্ত শুধু UUID দেখাবে'
                          : 'Apply SQL Proposal 005 to enable display names'
                      })`}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#475569]">
                      <th className="text-left font-semibold px-5 py-2.5">
                        {locale === 'bn' ? 'সদস্য / UUID' : 'Member / UUID'}
                      </th>
                      <th className="text-left font-semibold px-4 py-2.5">{t.roles.roleColumn}</th>
                      <th className="text-left font-semibold px-4 py-2.5">{t.roles.joinedColumn}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {filteredMembers.map((member) => {
                      const isSelf = member.user_id === snapshot.currentUserId;
                      const isLastAdmin =
                        member.role === 'super_admin' && superAdminCount <= 1;
                      const lockReason = isSelf
                        ? t.roles.selfLockedHint
                        : isLastAdmin
                          ? t.roles.lastAdminLockedHint
                          : null;
                      return (
                        <tr key={`${member.workspace_id}-${member.user_id}`}>
                          <td className="px-5 py-3 text-xs text-[#0F172A] break-all">
                            {member.full_name && (
                              <p className="font-semibold text-[#0F172A] mb-0.5">{member.full_name}</p>
                            )}
                            <span className="font-mono text-[11px] text-[#475569]">
                              {member.user_id}
                            </span>
                            {isSelf && (
                              <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] font-sans font-medium">
                                {t.roles.youBadge}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-[#334155]">
                            <div className="space-y-1">
                              {canManageRoles ? (
                                <select
                                  aria-label={`${t.roles.roleColumn} for ${member.user_id}`}
                                  value={member.role}
                                  disabled={
                                    updatingUserId === member.user_id ||
                                    isLastAdmin ||
                                    isSelf
                                  }
                                  onChange={(e) =>
                                    void handleChangeMemberRole(
                                      member.user_id,
                                      e.target.value as UserRole
                                    )
                                  }
                                  className="h-8 px-2 text-xs rounded-md border border-[#CBD5E1] bg-white text-[#0F172A] disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                                >
                                  {ROLE_ORDER.map((r) => (
                                    <option key={r} value={r}>
                                      {r}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                member.role
                              )}
                              {canManageRoles && lockReason && (
                                <p className="text-[11px] font-normal text-[#64748B]">
                                  {lockReason}
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs font-mono text-[#64748B] whitespace-nowrap">
                            {member.joined_at.slice(0, 10)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#F1F5F9] space-y-3">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    {t.roles.auditHeading}
                  </h3>
                </div>
                {!snapshot.auditRestricted && snapshot.auditEvents.length > 0 && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="relative flex-1 max-w-xs">
                      <Search
                        className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={auditQuery}
                        onChange={(e) => {
                          setAuditQuery(e.target.value);
                          setAuditPage(1);
                        }}
                        placeholder={t.roles.searchAuditPlaceholder}
                        aria-label={t.roles.searchAuditPlaceholder}
                        className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A]"
                      />
                    </div>
                    <select
                      value={auditTargetFilter}
                      onChange={(e) => {
                        setAuditTargetFilter(e.target.value);
                        setAuditPage(1);
                      }}
                      aria-label={t.roles.allTargetsFilter}
                      className="h-8 px-2.5 text-xs rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A]"
                    >
                      <option value="all">{t.roles.allTargetsFilter}</option>
                      {auditTargetTypes.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              {snapshot.auditRestricted ? (
                <p className="px-5 py-4 text-xs text-[#64748B]">{t.roles.auditRestricted}</p>
              ) : filteredAuditEvents.length === 0 ? (
                <p className="px-5 py-4 text-xs text-[#64748B]">{t.roles.auditEmpty}</p>
              ) : (
                <>
                  <ul className="divide-y divide-[#F1F5F9]">
                    {pagedAuditEvents.map((ev) => (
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
                  {auditTotalPages > 1 && (
                    <div className="px-5 py-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2 text-xs text-[#475569]">
                      <span>
                        {t.roles.pageLabel} {safeAuditPage} / {auditTotalPages}
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={safeAuditPage <= 1}
                          onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                        >
                          {t.roles.prevPage}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={safeAuditPage >= auditTotalPages}
                          onClick={() => setAuditPage((p) => Math.min(auditTotalPages, p + 1))}
                        >
                          {t.roles.nextPage}
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Member Invitation Workflow (Proposal 006 aware) */}
            {isTrainerOrAdmin && (
              <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#F1F5F9] flex items-center gap-2">
                  <MailPlus className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    {locale === 'bn' ? 'সদস্য আমন্ত্রণ (Invitations)' : 'Member Invitations'}
                  </h3>
                </div>
                <div className="p-5 space-y-4">
                  {inviteMigrationMissing && (
                    <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
                      <p className="font-semibold">
                        {locale === 'bn'
                          ? 'ডাটাবেস টেবিল এখনও প্রস্তুত নয় (Proposal 006)'
                          : 'Invitation table pending setup (SQL Proposal 006)'}
                      </p>
                      <p className="mt-1 font-mono break-all">{inviteMigrationMissing}</p>
                    </div>
                  )}
                  {inviteError && (
                    <p role="alert" className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                      {inviteError}
                    </p>
                  )}
                  <form onSubmit={(e) => void handleCreateInvitation(e)} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                    <label className="md:col-span-4 text-xs text-[#334155] space-y-1">
                      <span>{locale === 'bn' ? 'ইমেইল' : 'Email'}</span>
                      <input
                        type="email"
                        required
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="member@example.com"
                        className="w-full h-9 rounded-lg border border-[#CBD5E1] px-3 text-xs"
                      />
                    </label>
                    <label className="md:col-span-3 text-xs text-[#334155] space-y-1">
                      <span>{locale === 'bn' ? 'নির্ধারিত ভূমিকা' : 'Intended role'}</span>
                      <select
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value as Exclude<UserRole, 'super_admin'>)}
                        className="w-full h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs bg-white"
                      >
                        <option value="team_member">team_member</option>
                        <option value="student_viewer">student_viewer</option>
                        {canManageRoles && <option value="admin_trainer">admin_trainer</option>}
                      </select>
                    </label>
                    <label className="md:col-span-2 text-xs text-[#334155] space-y-1">
                      <span>{locale === 'bn' ? 'মেয়াদ (দিন)' : 'Expiry (days)'}</span>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={inviteDays}
                        onChange={(e) => setInviteDays(Math.min(60, Math.max(1, Number(e.target.value) || 14)))}
                        className="w-full h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs"
                      />
                    </label>
                    <div className="md:col-span-3">
                      <Button type="submit" variant="primary" size="sm" disabled={inviteBusy} className="w-full h-9">
                        {locale === 'bn' ? 'আমন্ত্রণ রেকর্ড করুন' : 'Create invitation'}
                      </Button>
                    </div>
                    <label className="md:col-span-12 text-xs text-[#334155] space-y-1">
                      <span>{locale === 'bn' ? 'নোট (ঐচ্ছিক)' : 'Note (optional)'}</span>
                      <input
                        type="text"
                        maxLength={400}
                        value={inviteNote}
                        onChange={(e) => setInviteNote(e.target.value)}
                        placeholder={
                          locale === 'bn'
                            ? 'আমন্ত্রণ কখনোই স্বয়ংক্রিয়ভাবে super_admin দেয় না।'
                            : 'Invitations never grant super_admin automatically.'
                        }
                        className="w-full h-8 rounded-lg border border-[#CBD5E1] px-3 text-xs"
                      />
                    </label>
                  </form>

                  {invitations.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      {locale === 'bn' ? 'কোনো আমন্ত্রণ রেকর্ড পাওয়া যায়নি।' : 'No invitation records yet.'}
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#F1F5F9] border border-[#E2E8F0] rounded-lg">
                      {invitations.map((inv) => (
                        <li key={inv.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-medium text-[#0F172A] break-all">{inv.email}</p>
                            <p className="text-[#64748B]">
                              {inv.intended_role} · {inv.status} · {locale === 'bn' ? 'মেয়াদ' : 'expires'}: {inv.expires_at.slice(0, 10)}
                            </p>
                          </div>
                          {inv.status === 'pending' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={inviteBusy}
                              onClick={() => void handleRevokeInvitation(inv.id)}
                            >
                              {locale === 'bn' ? 'বাতিল' : 'Revoke'}
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {/* Trainer Sign-Off Workflow (Proposal 005 aware) */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#F1F5F9] flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-[#4338CA]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  {locale === 'bn' ? 'প্রশিক্ষক সাইন-অফ ও যাচাই ইতিহাস' : 'Trainer Sign-Off & Verification History'}
                </h3>
              </div>
              <div className="p-5 space-y-4">
                {signoffMigrationMissing && (
                  <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
                    <p className="font-semibold">
                      {locale === 'bn'
                        ? 'প্রশিক্ষক সাইন-অফ টেবিল প্রস্তুত নয় (Proposal 005)'
                        : 'Trainer sign-off table pending setup (SQL Proposal 005)'}
                    </p>
                    <p className="mt-1 font-mono break-all">{signoffMigrationMissing}</p>
                  </div>
                )}
                {signoffError && (
                  <p role="alert" className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                    {signoffError}
                  </p>
                )}
                {signoffNotice && (
                  <p role="status" className="text-xs text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg px-3 py-2">
                    {signoffNotice}
                  </p>
                )}

                {isTrainerOrAdmin && (
                  <form onSubmit={(e) => void handleSaveSignoff(e)} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                    <label className="md:col-span-4 text-xs text-[#334155] space-y-1">
                      <span>{locale === 'bn' ? 'শিক্ষার্থী / সদস্য' : 'Learner / member'}</span>
                      <select
                        value={signoffLearnerId}
                        onChange={(e) => setSignoffLearnerId(e.target.value)}
                        className="w-full h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs bg-white"
                      >
                        {snapshot.members.map((m) => (
                          <option key={m.user_id} value={m.user_id}>
                            {m.full_name ? `${m.full_name} (${m.user_id.slice(0, 8)})` : m.user_id}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="md:col-span-3 text-xs text-[#334155] space-y-1">
                      <span>{locale === 'bn' ? 'মডিউল আইডি' : 'Module ID'}</span>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={signoffModuleId}
                        onChange={(e) => setSignoffModuleId(e.target.value)}
                        className="w-full h-9 rounded-lg border border-[#CBD5E1] px-3 text-xs font-mono"
                      />
                    </label>
                    <label className="md:col-span-2 text-xs text-[#334155] space-y-1">
                      <span>{locale === 'bn' ? 'অবস্থা' : 'Status'}</span>
                      <select
                        value={signoffStatus}
                        onChange={(e) => setSignoffStatus(e.target.value as 'pending' | 'verified' | 'needs_review')}
                        className="w-full h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs bg-white"
                      >
                        <option value="verified">verified</option>
                        <option value="needs_review">needs_review</option>
                        <option value="pending">pending</option>
                      </select>
                    </label>
                    <div className="md:col-span-3">
                      <Button type="submit" variant="primary" size="sm" disabled={signoffBusy} className="w-full h-9">
                        {locale === 'bn' ? 'সাইন-অফ সংরক্ষণ' : 'Save sign-off'}
                      </Button>
                    </div>
                    <label className="md:col-span-12 text-xs text-[#334155] space-y-1">
                      <span>{locale === 'bn' ? 'প্রশিক্ষক মন্তব্য' : 'Trainer note'}</span>
                      <input
                        type="text"
                        maxLength={1000}
                        value={signoffNote}
                        onChange={(e) => setSignoffNote(e.target.value)}
                        className="w-full h-8 rounded-lg border border-[#CBD5E1] px-3 text-xs"
                      />
                    </label>
                  </form>
                )}

                {signoffs.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    {locale === 'bn' ? 'কোনো সাইন-অফ ইতিহাস নেই।' : 'No trainer sign-off records yet.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-[#E2E8F0] rounded-lg">
                    <table className="w-full min-w-[520px] text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                          <th className="text-left px-4 py-2 font-semibold">{locale === 'bn' ? 'শিক্ষার্থী' : 'Learner'}</th>
                          <th className="text-left px-4 py-2 font-semibold">{locale === 'bn' ? 'মডিউল' : 'Module'}</th>
                          <th className="text-left px-4 py-2 font-semibold">{locale === 'bn' ? 'অবস্থা' : 'Status'}</th>
                          <th className="text-left px-4 py-2 font-semibold">{locale === 'bn' ? 'নোট' : 'Note'}</th>
                          <th className="text-left px-4 py-2 font-semibold">{locale === 'bn' ? 'সময়' : 'Reviewed'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {signoffs.map((s) => {
                          const learnerLabel = memberNameById.get(s.learner_id);
                          return (
                            <tr key={s.id}>
                              <td className="px-4 py-2 text-[#0F172A]">
                                {learnerLabel ?? (
                                  <span className="text-[#64748B] italic">
                                    {locale === 'bn' ? 'নিষ্ক্রিয়/অনুপলব্ধ সদস্য' : 'Inactive / unavailable'} ({s.learner_id.slice(0, 8)})
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2 font-mono">{s.module_id}</td>
                              <td className="px-4 py-2 font-medium">{s.status}</td>
                              <td className="px-4 py-2 text-[#475569]">{s.trainer_note || '—'}</td>
                              <td className="px-4 py-2 font-mono text-[#64748B]">
                                {s.reviewed_at.slice(0, 16).replace('T', ' ')}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
