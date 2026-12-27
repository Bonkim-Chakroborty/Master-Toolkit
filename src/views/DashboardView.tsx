import { ArrowRight, Clock, Code2, GraduationCap, Pin, Search, TrendingUp } from 'lucide-react';
import { TOOL_CATEGORIES_ORDER, TOOL_CATEGORY_META, TOOL_REGISTRY } from '../config/toolRegistry';
import { ROLE_DEFINITIONS } from '../config/roles';
import { useAuth } from '../lib/auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { canRoleAccessTool, filterTools, summarizeToolRegistry } from '../utils/toolFilters';
import { readRecentTools } from '../utils/storage';
import type { WorkspaceViewId } from '../types/navigation';
import type { ToolCategory, ToolDescriptor, ToolFilterCriteria } from '../types/tools';
import type { DisplayDensity } from '../lib/useWorkspacePreferences';
import { ToolCard } from '../components/tools/ToolCard';
import { ToolFilterBar } from '../components/tools/ToolFilterBar';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';

interface DashboardViewProps {
  criteria: ToolFilterCriteria;
  onCriteriaChange: (next: ToolFilterCriteria) => void;
  onResetFilters: () => void;
  pinnedToolIds: string[];
  onTogglePin: (toolId: string) => void;
  onSelectTool: (tool: ToolDescriptor) => void;
  onNavigate: (view: WorkspaceViewId) => void;
  onOpenCommandPalette: () => void;
  density: DisplayDensity;
}

export function DashboardView({
  criteria,
  onCriteriaChange,
  onResetFilters,
  pinnedToolIds,
  onTogglePin,
  onSelectTool,
  onNavigate,
  onOpenCommandPalette,
  density,
}: DashboardViewProps) {
  const { t, pick } = useI18n();
  const { activeRole } = useAuth();

  const summary = summarizeToolRegistry(TOOL_REGISTRY, activeRole);
  const filteredTools = filterTools(TOOL_REGISTRY, criteria, activeRole, pinnedToolIds);
  const pinnedTools = TOOL_REGISTRY.filter((tool) => pinnedToolIds.includes(tool.id));
  const recentEntries = readRecentTools();
  const recentTools = recentEntries
    .map((entry) => ({
      entry,
      tool: TOOL_REGISTRY.find((tool) => tool.viewId === entry.viewId),
    }))
    .filter((item): item is { entry: (typeof recentEntries)[number]; tool: ToolDescriptor } =>
      Boolean(item.tool)
    )
    .slice(0, 4);
  const activeRoleDef = ROLE_DEFINITIONS[activeRole];

  const trackIcon = (cat: ToolCategory) => {
    switch (cat) {
      case 'web_dev':
        return <Code2 className="w-4 h-4" aria-hidden="true" />;
      case 'marketing':
        return <TrendingUp className="w-4 h-4" aria-hidden="true" />;
      case 'training':
        return <GraduationCap className="w-4 h-4" aria-hidden="true" />;
    }
  };

  return (
    <div className="space-y-8">
      {/* Header / Focal Anchor */}
      <section className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 pb-6 border-b border-[#E2E8F0]">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#1D4ED8] mb-2">
            {t.dashboard.eyebrow}
            <span aria-hidden="true" className="mx-1.5 text-[#93C5FD]">
              ·
            </span>
            <span>{pick(activeRoleDef.label)}</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] text-balance">
            {t.dashboard.title}
          </h1>
          <p className="text-sm sm:text-[15px] text-[#475569] leading-relaxed mt-2.5">
            {t.dashboard.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button variant="primary" onClick={onOpenCommandPalette}>
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>{t.dashboard.primaryAction}</span>
          </Button>
          <Button variant="secondary" onClick={() => onNavigate('roadmap')}>
            <span>{t.dashboard.secondaryAction}</span>
          </Button>
        </div>
      </section>

      {/* Real Registry-Derived Summary Strip (Single elevation hairline grid) */}
      <section
        aria-label="Registry summary"
        className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E8F0] rounded-xl overflow-hidden"
      >
        {[
          { label: t.dashboard.summaryTotalTools, value: summary.total, tone: 'text-[#0F172A]' },
          {
            label: t.dashboard.summaryReadyNow,
            value: summary.activeCount + summary.foundationReady,
            tone: 'text-[#15803D]',
          },
          {
            label: t.dashboard.summaryAccessible,
            value: `${summary.accessibleCount}/${summary.total}`,
            tone: 'text-[#1D4ED8]',
          },
          {
            label: t.dashboard.summaryPlanned,
            value: summary.planned,
            tone: 'text-[#B45309]',
          },
        ].map((metric, idx) => (
          <div
            key={metric.label}
            className={`p-5 ${
              idx % 2 === 1 ? 'border-l border-[#E2E8F0]' : ''
            } ${idx >= 2 ? 'border-t border-[#E2E8F0] lg:border-t-0' : ''} ${
              idx >= 1 ? 'lg:border-l lg:border-[#E2E8F0]' : ''
            }`}
          >
            <p className="text-xs font-medium text-[#64748B]">{metric.label}</p>
            <p className={`text-2xl font-bold tracking-tight tabular-nums mt-1.5 ${metric.tone}`}>
              {metric.value}
            </p>
          </div>
        ))}
      </section>

      {/* 3 Core Tracks Strip */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[#0F172A]">{t.dashboard.tracksTitle}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {TOOL_CATEGORIES_ORDER.map((cat) => {
            const meta = TOOL_CATEGORY_META[cat];
            const count = summary.byCategory[cat];
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onNavigate(cat)}
                className="group text-left p-5 bg-white border border-[#E2E8F0] rounded-xl hover:border-[#CBD5E1] transition-colors flex flex-col justify-between cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="w-8 h-8 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center"
                      style={{ color: meta.accentColor }}
                    >
                      {trackIcon(cat)}
                    </span>
                    <span className="text-xs text-[#64748B] tabular-nums">
                      {count} {t.dashboard.toolsCountSuffix}
                    </span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-[#0F172A] mt-3.5">
                    {pick(meta.label)}
                  </h3>
                  <p className="text-xs text-[#475569] leading-relaxed mt-1.5">
                    {pick(meta.description)}
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] mt-4">
                  <span>{t.dashboard.viewTrack}</span>
                  <ArrowRight
                    className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Pinned Tools */}
      <section className="space-y-3" data-testid="pinned-tools-section">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2">
            <Pin className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
            <span>{t.dashboard.pinnedSectionTitle}</span>
            <span className="text-xs font-normal text-[#64748B] tabular-nums">
              ({pinnedTools.length})
            </span>
          </h2>
        </div>

        {pinnedTools.length === 0 ? (
          <p className="text-sm text-[#64748B] py-4 px-5 bg-white border border-dashed border-[#CBD5E1] rounded-xl">
            {t.dashboard.pinnedEmpty}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {pinnedTools.map((tool) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                canAccess={canRoleAccessTool(activeRole, tool)}
                isPinned
                density="compact"
                onTogglePin={onTogglePin}
                onSelect={onSelectTool}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recently Opened (real localStorage usage history) */}
      {recentTools.length > 0 && (
        <section className="space-y-3" aria-label={t.dashboard.recentSectionTitle}>
          <h2 className="text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-[#475569]" aria-hidden="true" />
            <span>{t.dashboard.recentSectionTitle}</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {recentTools.map(({ entry, tool }) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool)}
                className="text-left p-3.5 bg-white border border-[#E2E8F0] rounded-xl hover:border-[#CBD5E1] transition-colors cursor-pointer"
              >
                <p className="text-sm font-medium text-[#0F172A] truncate">{pick(tool.name)}</p>
                <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                  {entry.count}× · {new Date(entry.openedAt).toLocaleDateString()}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Full Modular Tool Registry */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
          <h2 className="text-base font-semibold text-[#0F172A]">
            {t.dashboard.catalogSectionTitle}
          </h2>
          <p className="text-xs text-[#64748B]">{t.dashboard.catalogSectionSubtitle}</p>
        </div>

        <ToolFilterBar
          criteria={criteria}
          onChange={onCriteriaChange}
          totalMatching={filteredTools.length}
          onReset={onResetFilters}
        />

        {filteredTools.length === 0 ? (
          <EmptyState
            icon={<Search className="w-5 h-5" aria-hidden="true" />}
            title={t.filters.emptyTitle}
            description={t.filters.emptyDescription}
            actionLabel={t.filters.resetFilters}
            onAction={onResetFilters}
          />
        ) : (
          <div
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
            data-testid="tool-catalog-grid"
          >
            {filteredTools.map((tool) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                canAccess={canRoleAccessTool(activeRole, tool)}
                isPinned={pinnedToolIds.includes(tool.id)}
                density={density}
                onTogglePin={onTogglePin}
                onSelect={onSelectTool}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
