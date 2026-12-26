import { Check, Database, Minus } from 'lucide-react';
import {
  getRoleList,
  hasPermission,
  PERMISSION_CATALOG,
  ROLE_ORDER,
} from '../config/roles';
import { useAuth } from '../lib/auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import type { UserRole } from '../types/auth';
import type { DisplayDensity } from '../lib/useWorkspacePreferences';
import { EmptyState } from '../components/ui/EmptyState';

interface TeamRolesViewProps {
  density: DisplayDensity;
  onGoToSettings: () => void;
}

export function TeamRolesView({ density, onGoToSettings }: TeamRolesViewProps) {
  const { t, pick } = useI18n();
  const { activeRole, setPreviewRole, isPreviewMode } = useAuth();
  const roles = getRoleList();
  const isCompact = density === 'compact';

  return (
    <div className="space-y-8">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {t.roles.title}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl leading-relaxed">
          {t.roles.subtitle}
        </p>
      </header>

      {/* Interactive Preview Role Switcher (single elevation on canvas) */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[#0F172A]">{t.roles.previewHeading}</h2>
          {isPreviewMode && (
            <p className="text-xs text-[#64748B] max-w-2xl leading-relaxed">
              {t.roles.previewNotice}
            </p>
          )}
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          role="radiogroup"
          aria-label={t.roles.previewHeading}
        >
          {roles.map((role) => {
            const selected = activeRole === role.id;
            return (
              <button
                key={role.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setPreviewRole(role.id as UserRole)}
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8] ${
                  selected
                    ? 'bg-[#EFF6FF] border-[#93C5FD]'
                    : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1]'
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
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#0F172A]">
          {t.roles.matrixHeading}
        </h2>

        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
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

      {/* Honest Empty State for Live Member Roster */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#0F172A]">
          {t.roles.memberRosterTitle}
        </h2>
        <EmptyState
          icon={<Database className="w-5 h-5" aria-hidden="true" />}
          title={t.roles.memberRosterEmptyTitle}
          description={t.roles.memberRosterEmptyDesc}
          actionLabel={t.roles.configureAction}
          onAction={onGoToSettings}
        />
      </section>
    </div>
  );
}
