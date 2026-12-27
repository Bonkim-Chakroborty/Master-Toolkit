import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Download,
  FolderKanban,
  Globe,
  LayoutDashboard,
  Lock,
  Milestone,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { TOOL_CATEGORY_META, TOOL_REGISTRY } from '../../config/toolRegistry';
import { useI18n } from '../../i18n/I18nContext';
import { canRoleAccessTool, filterTools } from '../../utils/toolFilters';
import type { UserRole } from '../../types/auth';
import type { WorkspaceViewId } from '../../types/navigation';
import type { ToolDescriptor } from '../../types/tools';
import { ToolIcon } from '../tools/ToolIcon';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  activeRole: UserRole;
  onNavigate: (view: WorkspaceViewId) => void;
  onSelectTool: (tool: ToolDescriptor) => void;
}

type ResultItem =
  | { kind: 'page'; id: WorkspaceViewId; label: string; subtitle: string }
  | { kind: 'tool'; tool: ToolDescriptor; label: string; subtitle: string; allowed: boolean };

export function CommandPalette({
  open,
  onClose,
  activeRole,
  onNavigate,
  onSelectTool,
}: CommandPaletteProps) {
  const { t, pick } = useI18n();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const pages: ResultItem[] = useMemo(() => {
    const all: { id: WorkspaceViewId; label: string; subtitle: string }[] = [
      { id: 'dashboard', label: t.nav.dashboard, subtitle: t.brand.workspaceLabel },
      { id: 'exports', label: t.nav.exports, subtitle: t.nav.sectionWorkspace },
      { id: 'web_dev', label: t.nav.webDev, subtitle: t.nav.sectionModules },
      { id: 'marketing', label: t.nav.marketing, subtitle: t.nav.sectionModules },
      { id: 'training', label: t.nav.training, subtitle: t.nav.sectionModules },
      { id: 'json_formatter', label: t.nav.jsonFormatter, subtitle: t.nav.webDev },
      { id: 'seo_audit', label: t.nav.seoAudit, subtitle: t.nav.webDev },
      { id: 'woocommerce', label: t.nav.woocommerce, subtitle: t.nav.webDev },
      { id: 'breakpoint_lab', label: t.nav.breakpointLab, subtitle: t.nav.webDev },
      { id: 'api_registry', label: t.nav.apiRegistry, subtitle: t.nav.webDev },
      { id: 'web_vitals', label: t.nav.webVitals, subtitle: t.nav.webDev },
      { id: 'utm_builder', label: t.nav.utmBuilder, subtitle: t.nav.marketing },
      { id: 'seo_brief', label: t.nav.seoBrief, subtitle: t.nav.marketing },
      { id: 'ai_copy', label: t.nav.aiCopy, subtitle: t.nav.marketing },
      { id: 'email_sequence', label: t.nav.emailSequence, subtitle: t.nav.marketing },
      { id: 'roas_calc', label: t.nav.roasCalc, subtitle: t.nav.marketing },
      { id: 'shortcut_handbook', label: t.nav.shortcutHandbook, subtitle: t.nav.training },
      { id: 'typing_lab', label: t.nav.typingLab, subtitle: t.nav.training },
      { id: 'formula_studio', label: t.nav.formulaStudio, subtitle: t.nav.training },
      { id: 'fundamentals_syllabus', label: t.nav.fundamentalsSyllabus, subtitle: t.nav.training },
      { id: 'quiz_builder', label: t.nav.quizBuilder, subtitle: t.nav.training },
      { id: 'roles', label: t.nav.roles, subtitle: t.nav.sectionSystem },
      { id: 'roadmap', label: t.nav.roadmap, subtitle: t.nav.sectionSystem },
      { id: 'settings', label: t.nav.settings, subtitle: t.nav.sectionSystem },
    ];
    const q = query.trim().toLowerCase();
    return all
      .filter((item) => !q || `${item.label} ${item.subtitle}`.toLowerCase().includes(q))
      .map((item) => ({ kind: 'page', ...item }));
  }, [query, t]);

  const tools: ResultItem[] = useMemo(() => {
    const matched = filterTools(
      TOOL_REGISTRY,
      {
        query,
        category: 'all',
        phase: 'all',
        accessScope: 'all',
        onlyPinned: false,
      },
      activeRole,
      []
    );
    return matched.slice(0, 8).map((tool) => ({
      kind: 'tool',
      tool,
      label: pick(tool.name),
      subtitle: `${pick(TOOL_CATEGORY_META[tool.category].shortLabel)} · ${pick(tool.phaseWeekLabel)}`,
      allowed: canRoleAccessTool(activeRole, tool),
    }));
  }, [query, activeRole, pick]);

  const combined = useMemo(() => [...pages, ...tools], [pages, tools]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const selectItem = (item: ResultItem) => {
    if (item.kind === 'page') {
      onNavigate(item.id);
    } else {
      onSelectTool(item.tool);
    }
    onClose();
  };

  const pageIcon = (id: WorkspaceViewId) => {
    switch (id) {
      case 'dashboard':
        return <LayoutDashboard className="w-4 h-4" aria-hidden="true" />;
      case 'ai_copy':
        return <Sparkles className="w-4 h-4" aria-hidden="true" />;
      case 'seo_audit':
        return <Globe className="w-4 h-4" aria-hidden="true" />;
      case 'woocommerce':
        return <ShoppingBag className="w-4 h-4" aria-hidden="true" />;
      case 'exports':
        return <Download className="w-4 h-4" aria-hidden="true" />;
      case 'web_dev':
      case 'marketing':
      case 'training':
        return <FolderKanban className="w-4 h-4" aria-hidden="true" />;
      case 'roles':
        return <ShieldCheck className="w-4 h-4" aria-hidden="true" />;
      case 'roadmap':
        return <Milestone className="w-4 h-4" aria-hidden="true" />;
      case 'settings':
        return <Settings className="w-4 h-4" aria-hidden="true" />;
      default:
        return <Compass className="w-4 h-4" aria-hidden="true" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-[#0F172A]/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={t.topbar.searchPlaceholder}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white border border-[#E2E8F0] rounded-xl overflow-hidden shadow-lg"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onClose();
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((prev) => (combined.length ? (prev + 1) % combined.length : 0));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((prev) =>
              combined.length ? (prev - 1 + combined.length) % combined.length : 0
            );
          } else if (e.key === 'Enter' && combined[activeIndex]) {
            e.preventDefault();
            selectItem(combined[activeIndex]);
          }
        }}
      >
        {/* Input */}
        <div className="flex items-center gap-3 px-4 border-b border-[#E2E8F0]">
          <Search className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.commandPalette.placeholder}
            aria-label={t.commandPalette.placeholder}
            className="flex-1 h-12 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none bg-transparent"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t.commandPalette.hintClose}
            className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto p-2">
          {combined.length === 0 ? (
            <p className="text-sm text-[#64748B] text-center py-10 px-4">
              {t.commandPalette.noResults}
            </p>
          ) : (
            <>
              {pages.length > 0 && (
                <div className="mb-2">
                  <p className="px-2.5 py-1.5 text-xs font-medium text-[#64748B]">
                    {t.commandPalette.groupPages}
                  </p>
                  {pages.map((item, idx) => {
                    const selected = idx === activeIndex;
                    return (
                      <button
                        key={item.kind === 'page' ? item.id : idx}
                        type="button"
                        onClick={() => selectItem(item)}
                        onMouseEnter={() => setActiveIndex(idx)}
                        className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left cursor-pointer transition-colors ${
                          selected ? 'bg-[#F1F5F9] text-[#0F172A]' : 'text-[#334155]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-[#64748B] shrink-0">
                            {item.kind === 'page' ? pageIcon(item.id) : null}
                          </span>
                          <span className="text-sm font-medium truncate">{item.label}</span>
                          <span className="text-xs text-[#94A3B8] truncate hidden sm:inline">
                            {item.subtitle}
                          </span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              )}

              {tools.length > 0 && (
                <div>
                  <p className="px-2.5 py-1.5 text-xs font-medium text-[#64748B]">
                    {t.commandPalette.groupTools}
                  </p>
                  {tools.map((item, offset) => {
                    const idx = pages.length + offset;
                    const selected = idx === activeIndex;
                    if (item.kind !== 'tool') return null;
                    return (
                      <button
                        key={item.tool.id}
                        type="button"
                        onClick={() => selectItem(item)}
                        onMouseEnter={() => setActiveIndex(idx)}
                        className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left cursor-pointer transition-colors ${
                          selected ? 'bg-[#F1F5F9] text-[#0F172A]' : 'text-[#334155]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-[#64748B] shrink-0">
                            <ToolIcon iconKey={item.tool.iconKey} className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#0F172A] truncate">
                              {item.label}
                            </p>
                            <p className="text-xs text-[#64748B] truncate">{item.subtitle}</p>
                          </div>
                        </div>
                        {!item.allowed ? (
                          <Lock className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" aria-hidden="true" />
                        ) : (
                          <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer hints */}
        <div className="flex items-center justify-between gap-4 px-4 py-2.5 border-t border-[#E2E8F0] bg-[#FAFAFB] text-xs text-[#64748B]">
          <span>{t.commandPalette.hintNavigate}</span>
          <div className="flex items-center gap-3">
            <span>{t.commandPalette.hintSelect}</span>
            <span aria-hidden="true" className="text-[#CBD5E1]">
              ·
            </span>
            <span>{t.commandPalette.hintClose}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
