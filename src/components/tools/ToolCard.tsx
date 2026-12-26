import { ArrowUpRight, Lock, Pin } from 'lucide-react';
import { TOOL_CATEGORY_META } from '../../config/toolRegistry';
import { ROLE_DEFINITIONS } from '../../config/roles';
import { useI18n } from '../../i18n/I18nContext';
import type { ToolDescriptor } from '../../types/tools';
import type { DisplayDensity } from '../../lib/useWorkspacePreferences';
import { ToolIcon } from './ToolIcon';

interface ToolCardProps {
  tool: ToolDescriptor;
  canAccess: boolean;
  isPinned: boolean;
  density: DisplayDensity;
  onTogglePin: (toolId: string) => void;
  onSelect: (tool: ToolDescriptor) => void;
}

export function ToolCard({
  tool,
  canAccess,
  isPinned,
  density,
  onTogglePin,
  onSelect,
}: ToolCardProps) {
  const { t, pick } = useI18n();
  const category = TOOL_CATEGORY_META[tool.category];
  const minRole = ROLE_DEFINITIONS[tool.minimumRole];
  const isCompact = density === 'compact';

  return (
    <article
      className={`group flex flex-col justify-between bg-white border border-[#E2E8F0] rounded-xl transition-colors duration-150 ${
        canAccess ? 'hover:border-[#CBD5E1]' : 'bg-[#FAFAFB] border-[#E2E8F0]'
      } ${isCompact ? 'p-4' : 'p-5'}`}
    >
      <div>
        {/* Top row: Icon + clean unboxed kicker + pin button */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-[#F8FAFC] border border-[#E2E8F0]"
              style={{ color: canAccess ? category.accentColor : '#64748B' }}
            >
              <ToolIcon iconKey={tool.iconKey} className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-[#64748B] truncate">
                {pick(category.shortLabel)}
                <span aria-hidden="true" className="mx-1.5 text-[#CBD5E1]">
                  ·
                </span>
                <span className="tabular-nums">{pick(tool.phaseWeekLabel)}</span>
              </p>
              <h3 className="text-[15px] font-semibold text-[#0F172A] leading-snug truncate mt-0.5">
                {pick(tool.name)}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onTogglePin(tool.id)}
            aria-label={`${isPinned ? t.toolCard.unpin : t.toolCard.pin}: ${pick(tool.name)}`}
            aria-pressed={isPinned}
            className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8] ${
              isPinned
                ? 'text-[#1D4ED8] bg-[#EFF6FF]'
                : 'text-[#94A3B8] hover:text-[#475569] hover:bg-[#F1F5F9]'
            }`}
          >
            <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-current' : ''}`} aria-hidden="true" />
          </button>
        </div>

        {/* Description */}
        <p
          className={`text-sm text-[#475569] leading-relaxed ${
            isCompact ? 'mt-3 line-clamp-2' : 'mt-3.5 line-clamp-3'
          }`}
        >
          {pick(tool.shortDescription)}
        </p>
      </div>

      {/* Footer row: Clean unboxed state text + single action button */}
      <div
        className={`flex items-center justify-between gap-3 border-t border-[#F1F5F9] ${
          isCompact ? 'mt-3.5 pt-3' : 'mt-5 pt-3.5'
        }`}
      >
        <div className="flex items-center gap-1.5 text-xs min-w-0 truncate">
          {!canAccess ? (
            <span className="inline-flex items-center gap-1.5 text-[#B91C1C] font-medium truncate">
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {t.toolCard.minimumRolePrefix}: {pick(minRole.shortLabel)}
              </span>
            </span>
          ) : tool.status === 'active' ? (
            <span className="text-[#1D4ED8] font-medium truncate">
              {t.toolCard.statusActive}
            </span>
          ) : tool.status === 'foundation_ready' ? (
            <span className="text-[#15803D] font-medium truncate">
              {t.toolCard.statusReady}
            </span>
          ) : (
            <span className="text-[#B45309] font-medium truncate">
              {t.toolCard.statusPlanned}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelect(tool)}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8] rounded px-1.5 py-1 -mr-1.5"
        >
          <span>
            {canAccess && tool.status === 'active' && tool.viewId
              ? t.toolCard.openTool
              : t.toolCard.inspect}
          </span>
          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
