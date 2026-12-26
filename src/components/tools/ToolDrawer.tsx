import { useEffect } from 'react';
import { Check, Lock, Pin, X } from 'lucide-react';
import { TOOL_CATEGORY_META } from '../../config/toolRegistry';
import { ROLE_DEFINITIONS } from '../../config/roles';
import { useI18n } from '../../i18n/I18nContext';
import type { WorkspaceViewId } from '../../types/navigation';
import type { ToolDescriptor } from '../../types/tools';
import { Button } from '../ui/Button';
import { ToolIcon } from './ToolIcon';

interface ToolDrawerProps {
  tool: ToolDescriptor | null;
  canAccess: boolean;
  isPinned: boolean;
  onTogglePin: (toolId: string) => void;
  onOpenView?: (viewId: WorkspaceViewId) => void;
  onClose: () => void;
}

export function ToolDrawer({
  tool,
  canAccess,
  isPinned,
  onTogglePin,
  onOpenView,
  onClose,
}: ToolDrawerProps) {
  const { t, pick } = useI18n();

  useEffect(() => {
    if (!tool) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tool, onClose]);

  if (!tool) return null;

  const category = TOOL_CATEGORY_META[tool.category];
  const minRole = ROLE_DEFINITIONS[tool.minimumRole];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/25 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tool-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg h-full bg-white border-l border-[#E2E8F0] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#E2E8F0]">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-[#F8FAFC] border border-[#E2E8F0]"
              style={{ color: canAccess ? category.accentColor : '#64748B' }}
            >
              <ToolIcon iconKey={tool.iconKey} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-[#64748B]">
                {pick(category.label)}
                <span aria-hidden="true" className="mx-1.5 text-[#CBD5E1]">
                  ·
                </span>
                <span className="tabular-nums">{pick(tool.phaseWeekLabel)}</span>
              </p>
              <h2
                id="tool-drawer-title"
                className="text-lg font-semibold text-[#0F172A] leading-snug mt-0.5"
              >
                {pick(tool.name)}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.drawer.close}
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Status Callout */}
          {!canAccess ? (
            <div className="p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-3">
              <Lock className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm text-[#991B1B] leading-relaxed">
                {t.drawer.restrictedNote}
              </p>
            </div>
          ) : tool.status === 'active' ? (
            <div className="p-4 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-start gap-3">
              <Check className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm text-[#1E3A8A] leading-relaxed">
                {t.drawer.activeModuleNote}
              </p>
            </div>
          ) : tool.status === 'foundation_ready' ? (
            <div className="p-4 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] flex items-start gap-3">
              <Check className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm text-[#166534] leading-relaxed">
                {t.drawer.foundationReadyNote}
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-sm text-[#475569] leading-relaxed">
                {t.drawer.openSpecNote}
              </p>
            </div>
          )}

          {/* Scope */}
          <section>
            <h3 className="text-xs font-semibold text-[#64748B] tracking-wide mb-2">
              {t.drawer.overviewHeading}
            </h3>
            <p className="text-sm text-[#0F172A] leading-relaxed">
              {pick(tool.shortDescription)}
            </p>
            <p className="text-sm text-[#475569] leading-relaxed mt-2">
              {pick(tool.detailedScope)}
            </p>
          </section>

          {/* Planned Deliverables */}
          <section>
            <h3 className="text-xs font-semibold text-[#64748B] tracking-wide mb-2.5">
              {t.drawer.deliverablesHeading}
            </h3>
            <ul className="space-y-2 border-t border-[#F1F5F9] pt-2.5">
              {tool.deliverables.map((item, idx) => (
                <li
                  key={idx}
                  className="text-sm text-[#334155] flex items-start gap-2.5"
                >
                  <span className="font-mono text-xs text-[#94A3B8] tabular-nums mt-0.5">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{pick(item)}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Real Phase 1 Companion Reference for Foundation-Ready Modules */}
          {tool.id === 'api-route-blueprint' && (
            <section>
              <h3 className="text-xs font-semibold text-[#64748B] tracking-wide mb-2.5">
                {t.drawer.apiReferenceTitle}
              </h3>
              <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#F1F5F9] font-mono text-xs">
                {[
                  { method: 'GET', route: '/api/health' },
                  { method: 'GET', route: '/api/supabase/verify' },
                  { method: 'GET', route: '/api/tools?q=&category=&phase=&role=' },
                  { method: 'GET', route: '/api/roles' },
                  { method: 'GET', route: '/api/roadmap' },
                  { method: 'GET', route: '/api/migrations/phase1' },
                  { method: 'GET', route: '/api/migrations/phase2' },
                  { method: 'GET', route: '/api/ai/status' },
                  { method: 'POST', route: '/api/ai/generate' },
                ].map((endpoint) => (
                  <div
                    key={endpoint.route}
                    className="flex items-center gap-3 px-3 py-2.5"
                  >
                    <span className="font-semibold text-[#1D4ED8] w-10 shrink-0">
                      {endpoint.method}
                    </span>
                    <span className="text-[#0F172A] truncate">{endpoint.route}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tool.id === 'shortcut-reference' && (
            <section>
              <h3 className="text-xs font-semibold text-[#64748B] tracking-wide mb-2.5">
                {t.drawer.shortcutTitle}
              </h3>
              <div className="border border-[#E2E8F0] rounded-lg divide-y divide-[#F1F5F9] text-sm">
                {[
                  { action: 'Global search & jump', keys: 'Ctrl / Cmd + K' },
                  { action: 'Close dialog or drawer', keys: 'Esc' },
                  { action: 'Navigate search list', keys: '↑ / ↓' },
                  { action: 'Open highlighted item', keys: 'Enter' },
                ].map((item) => (
                  <div
                    key={item.action}
                    className="flex items-center justify-between gap-4 px-3.5 py-2.5"
                  >
                    <span className="text-[#334155]">{item.action}</span>
                    <kbd className="font-mono text-xs text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded px-2 py-0.5">
                      {item.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Metadata Table */}
          <section className="border-t border-[#E2E8F0] pt-5">
            <h3 className="text-xs font-semibold text-[#64748B] tracking-wide mb-3">
              {t.drawer.accessHeading}
            </h3>
            <dl className="grid grid-cols-1 gap-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#64748B]">{t.drawer.slugLabel}</dt>
                <dd className="font-mono text-xs text-[#0F172A] truncate">{tool.slug}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#64748B]">{t.drawer.permissionLabel}</dt>
                <dd className="font-mono text-xs text-[#0F172A]">
                  {tool.requiredPermission}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#64748B]">{t.toolCard.minimumRolePrefix}</dt>
                <dd className="font-medium text-[#0F172A]">{pick(minRole.label)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[#64748B]">{t.drawer.phaseLabel}</dt>
                <dd className="font-medium text-[#0F172A] tabular-nums">
                  {pick(tool.phaseWeekLabel)}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E2E8F0] bg-[#FAFAFB] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {canAccess && tool.status === 'active' && tool.viewId && onOpenView && (
              <Button
                variant="primary"
                onClick={() => {
                  onOpenView(tool.viewId!);
                  onClose();
                }}
              >
                <span>{t.drawer.openToolButton}</span>
              </Button>
            )}
            <Button
              variant={isPinned ? 'secondary' : canAccess && tool.status === 'active' ? 'secondary' : 'primary'}
              onClick={() => onTogglePin(tool.id)}
            >
              <Pin className="w-4 h-4" aria-hidden="true" />
              <span>{isPinned ? t.drawer.unpinButton : t.drawer.pinButton}</span>
            </Button>
          </div>
          <Button variant="ghost" onClick={onClose}>
            {t.drawer.close}
          </Button>
        </div>
      </div>
    </div>
  );
}
