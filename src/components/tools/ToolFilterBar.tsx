import { Pin, RotateCcw, Search, X } from 'lucide-react';
import { TOOL_CATEGORIES_ORDER, TOOL_CATEGORY_META } from '../../config/toolRegistry';
import { useI18n } from '../../i18n/I18nContext';
import type { ToolCategory, ToolFilterCriteria, ToolPhase } from '../../types/tools';
import { Button } from '../ui/Button';

interface ToolFilterBarProps {
  criteria: ToolFilterCriteria;
  onChange: (next: ToolFilterCriteria) => void;
  totalMatching: number;
  showCategoryTabs?: boolean;
  onReset: () => void;
}

export function ToolFilterBar({
  criteria,
  onChange,
  totalMatching,
  showCategoryTabs = true,
  onReset,
}: ToolFilterBarProps) {
  const { t, pick } = useI18n();

  const hasActiveFilter =
    criteria.query.trim().length > 0 ||
    criteria.category !== 'all' ||
    criteria.phase !== 'all' ||
    criteria.accessScope !== 'all' ||
    criteria.onlyPinned;

  return (
    <div className="space-y-3">
      {/* Row 1: Category segmented tabs (optional when already in a track view) + Search input */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {showCategoryTabs && (
          <div
            className="inline-flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg overflow-x-auto max-w-full"
            role="tablist"
            aria-label={t.filters.allCategories}
          >
            <button
              type="button"
              role="tab"
              aria-selected={criteria.category === 'all'}
              onClick={() => onChange({ ...criteria, category: 'all' })}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                criteria.category === 'all'
                  ? 'bg-white text-[#0F172A] border border-[#E2E8F0]'
                  : 'text-[#475569] hover:text-[#0F172A] border border-transparent'
              }`}
            >
              {t.filters.allCategories}
            </button>
            {TOOL_CATEGORIES_ORDER.map((categoryId: ToolCategory) => {
              const active = criteria.category === categoryId;
              return (
                <button
                  key={categoryId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChange({ ...criteria, category: categoryId })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-[#0F172A] border border-[#E2E8F0]'
                      : 'text-[#475569] hover:text-[#0F172A] border border-transparent'
                  }`}
                >
                  {pick(TOOL_CATEGORY_META[categoryId].shortLabel)}
                </button>
              );
            })}
          </div>
        )}

        <div className="relative flex-1 max-w-md w-full">
          <label htmlFor="tool-catalog-search" className="sr-only">
            {t.filters.searchLabel}
          </label>
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="tool-catalog-search"
            type="search"
            value={criteria.query}
            onChange={(e) => onChange({ ...criteria, query: e.target.value })}
            placeholder={t.topbar.searchPlaceholder}
            className="w-full h-9 pl-9 pr-9 text-sm bg-white border border-[#E2E8F0] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 transition-colors"
          />
          {criteria.query && (
            <button
              type="button"
              onClick={() => onChange({ ...criteria, query: '' })}
              aria-label={t.filters.resetFilters}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Secondary filter controls + result count */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="filter-phase-select">
            {t.filters.allPhases}
          </label>
          <select
            id="filter-phase-select"
            value={String(criteria.phase)}
            onChange={(e) =>
              onChange({
                ...criteria,
                phase: e.target.value === 'all' ? 'all' : (Number(e.target.value) as ToolPhase),
              })
            }
            className="h-8 px-2.5 text-xs font-medium bg-white border border-[#E2E8F0] rounded-lg text-[#334155] focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
          >
            <option value="all">{t.filters.allPhases}</option>
            <option value="1">{t.filters.phase1}</option>
            <option value="2">{t.filters.phase2}</option>
            <option value="3">{t.filters.phase3}</option>
          </select>

          <label className="sr-only" htmlFor="filter-access-select">
            {t.filters.accessAll}
          </label>
          <select
            id="filter-access-select"
            value={criteria.accessScope}
            onChange={(e) =>
              onChange({
                ...criteria,
                accessScope: e.target.value as ToolFilterCriteria['accessScope'],
              })
            }
            className="h-8 px-2.5 text-xs font-medium bg-white border border-[#E2E8F0] rounded-lg text-[#334155] focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
          >
            <option value="all">{t.filters.accessAll}</option>
            <option value="accessible">{t.filters.accessAllowed}</option>
            <option value="restricted">{t.filters.accessRestricted}</option>
          </select>

          <button
            type="button"
            onClick={() => onChange({ ...criteria, onlyPinned: !criteria.onlyPinned })}
            aria-pressed={criteria.onlyPinned}
            className={`h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              criteria.onlyPinned
                ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                : 'bg-white border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <Pin className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.filters.pinnedOnly}</span>
          </button>

          {hasActiveFilter && (
            <Button variant="ghost" size="sm" onClick={onReset} className="h-8 px-2.5">
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.filters.resetFilters}</span>
            </Button>
          )}
        </div>

        <p className="text-xs text-[#64748B] tabular-nums whitespace-nowrap">
          {totalMatching}{' '}
          {totalMatching === 1 ? t.filters.resultsSingular : t.filters.resultsPlural}
        </p>
      </div>
    </div>
  );
}
