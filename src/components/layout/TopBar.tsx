import { Menu, Search, User } from 'lucide-react';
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
  const { locale, setLocale, t } = useI18n();
  const { user } = useAuth();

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

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-sm border-b border-[#E2E8F0] px-4 md:px-6 flex items-center justify-between gap-4">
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

      {/* Right: Search trigger + Language segmented toggle + Sign in */}
      <div className="flex items-center gap-2.5 shrink-0">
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
    </header>
  );
}
