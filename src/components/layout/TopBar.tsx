import { Building2, Menu, Search, User } from 'lucide-react';
import { ROLE_DEFINITIONS } from '../../config/roles';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import type { WorkspaceViewId } from '../../types/navigation';

interface TopBarProps {
  activeView: WorkspaceViewId;
  onOpenMobileMenu: () => void;
  onOpenCommandPalette: () => void;
  onOpenAuthModal: () => void;
}

export function TopBar({
  activeView,
  onOpenMobileMenu,
  onOpenCommandPalette,
  onOpenAuthModal,
}: TopBarProps) {
  const { locale, setLocale, t, pick } = useI18n();
  const { user, memberships, activeWorkspaceId, switchWorkspace } = useAuth();

  const breadcrumbMap: Record<WorkspaceViewId, string> = {
    dashboard: t.nav.dashboard,
    ai_copy: t.nav.aiCopy,
    seo_audit: t.nav.seoAudit,
    seo_brief: t.nav.seoBrief,
    woocommerce: t.nav.woocommerce,
    exports: t.nav.exports,
    web_dev: t.nav.webDev,
    marketing: t.nav.marketing,
    training: t.nav.training,
    roles: t.nav.roles,
    roadmap: t.nav.roadmap,
    settings: t.nav.settings,
    json_formatter: t.nav.jsonFormatter,
    breakpoint_lab: t.nav.breakpointLab,
    api_registry: t.nav.apiRegistry,
    utm_builder: t.nav.utmBuilder,
    roas_calc: t.nav.roasCalc,
    shortcut_handbook: t.nav.shortcutHandbook,
    typing_lab: t.nav.typingLab,
    formula_studio: t.nav.formulaStudio,
    web_vitals: t.nav.webVitals,
    email_sequence: t.nav.emailSequence,
    fundamentals_syllabus: t.nav.fundamentalsSyllabus,
    quiz_builder: t.nav.quizBuilder,
    snippet_hub: t.nav.snippetHub,
    live_preview: t.nav.livePreview,
    robots_validator: t.nav.robotsValidator,
    sitemap_validator: t.nav.sitemapValidator,
    schema_generator: t.nav.schemaGenerator,
    css_grid_gen: t.nav.cssGridGen,
    flexbox_gen: t.nav.flexboxGen,
    fb_page_audit: t.nav.fbPageAudit,
    landing_cro: t.nav.landingCro,
    attendance_tracker: t.nav.attendanceTracker,
    homework_tracker: t.nav.homeworkTracker,
    certificate_generator: t.nav.certificateGenerator,
    admit_card_generator: t.nav.admitCardGenerator,
    marksheet_generator: t.nav.marksheetGenerator,
    batch_manager: t.nav.batchManager,
    attachment_log: t.nav.attachmentLog,
  };

  const workspaceDisplayName = (m: (typeof memberships)[number]) =>
    m.name || m.slug || m.workspaceId.slice(0, 8);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E8F0]">
      <div className="h-14 px-4 md:px-6 flex items-center justify-between gap-4">
        {/* Left: Mobile menu button + Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label={t.nav.openMenu}
            className="md:hidden w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#475569] hover:bg-[#F1F5F9] cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
            <span className="hidden sm:inline text-[#64748B] whitespace-nowrap shrink-0">
              {t.brand.name}
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-[#CBD5E1]">
              /
            </span>
            <span className="font-semibold text-[#0F172A] truncate">
              {breadcrumbMap[activeView]}
            </span>
          </nav>
        </div>

        {/* Right: Workspace switcher + Search trigger + Language segmented toggle + Sign in */}
        <div className="flex items-center gap-2.5 shrink-0">
          {user && memberships.length > 0 && (
            <div className="hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] max-w-[220px]">
              <Building2 className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
              {memberships.length > 1 ? (
                <select
                  aria-label={locale === 'bn' ? 'সক্রিয় ওয়ার্কস্পেস নির্বাচন করুন' : 'Select active workspace'}
                  value={activeWorkspaceId ?? memberships[0]!.workspaceId}
                  onChange={(e) => switchWorkspace(e.target.value)}
                  className="bg-transparent text-xs font-medium text-[#0F172A] focus:outline-none truncate cursor-pointer max-w-[175px]"
                >
                  {memberships.map((m) => (
                    <option key={m.workspaceId} value={m.workspaceId}>
                      {workspaceDisplayName(m)} · {pick(ROLE_DEFINITIONS[m.role].shortLabel)}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-xs font-medium text-[#0F172A] truncate">
                  {workspaceDisplayName(memberships[0]!)}
                </span>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label={t.topbar.searchPlaceholder}
            className="h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#CBD5E1] text-xs text-[#64748B] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
          >
            <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">{t.topbar.searchPlaceholder}</span>
            <kbd className="hidden sm:inline font-mono text-[10px] text-[#64748B] bg-white border border-[#E2E8F0] rounded px-1.5 py-0.5">
              {t.topbar.searchShortcut}
            </kbd>
          </button>

          {/* Bilingual Segmented Control */}
          <div
            className="inline-flex items-center p-0.5 bg-[#F1F5F9] rounded-lg border border-[#E2E8F0]"
            role="group"
            aria-label={t.topbar.languageToggle}
          >
            <button
              type="button"
              onClick={() => setLocale('en')}
              aria-pressed={locale === 'en'}
              className={`px-2 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                locale === 'en'
                  ? 'bg-white text-[#0F172A]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLocale('bn')}
              aria-pressed={locale === 'bn'}
              className={`px-2 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                locale === 'bn'
                  ? 'bg-white text-[#0F172A]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              বাংলা
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenAuthModal}
            aria-label={user ? `${t.topbar.accountMenu}: ${user.email}` : t.topbar.signIn}
            className="h-9 px-3 rounded-lg bg-[#0F172A] text-white hover:bg-[#1E293B] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">
              {user ? user.email.split('@')[0] : t.topbar.signIn}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Active Workspace Switcher (<640px) */}
      {user && memberships.length > 0 && (
        <div className="sm:hidden px-4 py-2 border-t border-[#F1F5F9] bg-[#F8FAFC] flex items-center gap-2">
          <Building2 className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-medium text-[#64748B] shrink-0">
            {locale === 'bn' ? 'ওয়ার্কস্পেস:' : 'Workspace:'}
          </span>
          {memberships.length > 1 ? (
            <select
              aria-label={locale === 'bn' ? 'সক্রিয় ওয়ার্কস্পেস নির্বাচন করুন' : 'Select active workspace'}
              value={activeWorkspaceId ?? memberships[0]!.workspaceId}
              onChange={(e) => switchWorkspace(e.target.value)}
              className="flex-1 min-w-0 h-8 px-2 rounded-md bg-white border border-[#E2E8F0] text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
            >
              {memberships.map((m) => (
                <option key={m.workspaceId} value={m.workspaceId}>
                  {workspaceDisplayName(m)} · {pick(ROLE_DEFINITIONS[m.role].shortLabel)}
                </option>
              ))}
            </select>
          ) : (
            <span className="flex-1 min-w-0 text-xs font-medium text-[#0F172A] truncate">
              {workspaceDisplayName(memberships[0]!)} · {pick(ROLE_DEFINITIONS[memberships[0]!.role].shortLabel)}
            </span>
          )}
        </div>
      )}
    </header>
  );
}
