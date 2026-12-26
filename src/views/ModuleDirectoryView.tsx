import { useState } from 'react';
import { Search } from 'lucide-react';
import { TOOL_CATEGORY_META, TOOL_REGISTRY } from '../config/toolRegistry';
import { useAuth } from '../lib/auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { canRoleAccessTool, filterTools } from '../utils/toolFilters';
import type { ToolCategory, ToolDescriptor, ToolFilterCriteria } from '../types/tools';
import type { DisplayDensity } from '../lib/useWorkspacePreferences';
import { ToolCard } from '../components/tools/ToolCard';
import { ToolFilterBar } from '../components/tools/ToolFilterBar';
import { EmptyState } from '../components/ui/EmptyState';

interface ModuleDirectoryViewProps {
  category: ToolCategory;
  pinnedToolIds: string[];
  onTogglePin: (toolId: string) => void;
  onSelectTool: (tool: ToolDescriptor) => void;
  density: DisplayDensity;
}

export function ModuleDirectoryView({
  category,
  pinnedToolIds,
  onTogglePin,
  onSelectTool,
  density,
}: ModuleDirectoryViewProps) {
  const { t, pick } = useI18n();
  const { activeRole } = useAuth();
  const meta = TOOL_CATEGORY_META[category];

  const [criteria, setCriteria] = useState<ToolFilterCriteria>({
    query: '',
    category,
    phase: 'all',
    accessScope: 'all',
    onlyPinned: false,
  });

  const activeCriteria: ToolFilterCriteria = { ...criteria, category };
  const tools = filterTools(TOOL_REGISTRY, activeCriteria, activeRole, pinnedToolIds);

  const reset = () =>
    setCriteria({
      query: '',
      category,
      phase: 'all',
      accessScope: 'all',
      onlyPinned: false,
    });

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <p className="text-xs font-medium text-[#64748B] mb-1.5">
          {t.nav.sectionModules}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {pick(meta.label)}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl leading-relaxed">
          {pick(meta.description)}
        </p>
      </header>

      <ToolFilterBar
        criteria={activeCriteria}
        onChange={setCriteria}
        totalMatching={tools.length}
        showCategoryTabs={false}
        onReset={reset}
      />

      {tools.length === 0 ? (
        <EmptyState
          icon={<Search className="w-5 h-5" aria-hidden="true" />}
          title={t.filters.emptyTitle}
          description={t.filters.emptyDescription}
          actionLabel={t.filters.resetFilters}
          onAction={reset}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {tools.map((tool) => (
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
    </div>
  );
}
