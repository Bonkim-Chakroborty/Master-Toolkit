import { useCallback, useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { AuthProvider, useAuth } from './lib/auth/AuthContext';
import { useWorkspacePreferences } from './lib/useWorkspacePreferences';
import type { WorkspaceArtifactRow } from './lib/supabase/artifacts';
import { ROLE_DEFINITIONS } from './config/roles';
import { TOOL_REGISTRY } from './config/toolRegistry';
import { canRoleAccessTool } from './utils/toolFilters';
import {
  buildHashForView,
  buildPathForView,
  isAuthCallbackHash,
  isAuthRecoveryHash,
  parseViewFromHash,
  resolveViewFromLocation,
} from './utils/routing';
import { resolveArtifactEditor } from './utils/artifactRouting';
import { recordRecentTool } from './utils/storage';
import type { WorkspaceViewId } from './types/navigation';
import type { ToolDescriptor, ToolFilterCriteria } from './types/tools';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { CommandPalette } from './components/layout/CommandPalette';
import { ToolDrawer } from './components/tools/ToolDrawer';
import { AuthModal } from './components/auth/AuthModal';
import { DashboardView } from './views/DashboardView';
import { ModuleDirectoryView } from './views/ModuleDirectoryView';
import { TeamRolesView } from './views/TeamRolesView';
import { RoadmapView } from './views/RoadmapView';
import { SettingsView } from './views/SettingsView';
import { AiStoryAdStudioView } from './views/AiStoryAdStudioView';
import { SeoAuditView } from './views/SeoAuditView';
import { WooCommerceHelpersView } from './views/WooCommerceHelpersView';
import { ExportCenterView } from './views/ExportCenterView';
import { JsonFormatterWorkbench } from './views/tools/JsonFormatterWorkbench';
import { BreakpointLabWorkbench } from './views/tools/BreakpointLabWorkbench';
import { ApiRegistryView } from './views/tools/ApiRegistryView';
import { SeoBriefView } from './views/tools/SeoBriefView';
import { ShortcutHandbookView } from './views/tools/ShortcutHandbookView';
import { UtmBuilderWorkbench } from './views/tools/UtmBuilderWorkbench';
import { RoasCalculatorWorkbench } from './views/tools/RoasCalculatorWorkbench';
import { TypingLabWorkbench } from './views/tools/TypingLabWorkbench';
import { FormulaStudioWorkbench } from './views/tools/FormulaStudioWorkbench';
import { ChecklistWorkbench } from './views/tools/ChecklistWorkbench';
import { EmailSequenceWorkbench } from './views/tools/EmailSequenceWorkbench';
import { QuizRubricWorkbench } from './views/tools/QuizRubricWorkbench';
import {
  FUNDAMENTALS_SYLLABUS_CHECKLIST,
  WEB_VITALS_CHECKLIST,
} from './data/toolkitReferenceData';
import { CodeSnippetHubView } from './views/tools/web/CodeSnippetHubView';
import { LiveCodePreviewView } from './views/tools/web/LiveCodePreviewView';
import { RobotsValidatorView } from './views/tools/web/RobotsValidatorView';
import { SitemapValidatorView } from './views/tools/web/SitemapValidatorView';
import { SchemaGeneratorView } from './views/tools/web/SchemaGeneratorView';
import { CssGridGeneratorView } from './views/tools/web/CssGridGeneratorView';
import { FlexboxGeneratorView } from './views/tools/web/FlexboxGeneratorView';
import { FacebookPageAuditView } from './views/tools/marketing/FacebookPageAuditView';
import { LandingPageCroView } from './views/tools/marketing/LandingPageCroView';
import { BatchCohortManagerView } from './views/tools/training/BatchCohortManagerView';
import { AttendanceTrackerView } from './views/tools/training/AttendanceTrackerView';
import { HomeworkTrackerView } from './views/tools/training/HomeworkTrackerView';
import { CertificateGeneratorView } from './views/tools/training/CertificateGeneratorView';
import { AdmitCardGeneratorView } from './views/tools/training/AdmitCardGeneratorView';
import { MarksheetGeneratorView } from './views/tools/training/MarksheetGeneratorView';
import { AttachmentLogView } from './views/tools/training/AttachmentLogView';

const INITIAL_FILTERS: ToolFilterCriteria = {
  query: '',
  category: 'all',
  phase: 'all',
  accessScope: 'all',
  onlyPinned: false,
};

const NON_TOOL_VIEWS = new Set<WorkspaceViewId>([
  'dashboard',
  'web_dev',
  'marketing',
  'training',
  'roles',
  'roadmap',
  'settings',
]);

const VIEW_TO_TOOL = new Map<WorkspaceViewId, ToolDescriptor>();
for (const tool of TOOL_REGISTRY) {
  if (tool.viewId) {
    VIEW_TO_TOOL.set(tool.viewId, tool);
  }
}

function readInitialView(): WorkspaceViewId {
  if (typeof window === 'undefined') return 'dashboard';
  return resolveViewFromLocation(window.location);
}

function WorkspaceShell() {
  const { t, locale, pick } = useI18n();
  const {
    user,
    activeRole,
    activeWorkspaceId,
    workspaceVersion,
    workspaceSwitchNotice,
    clearWorkspaceSwitchNotice,
    isRecoveryMode,
  } = useAuth();
  const {
    pinnedToolIds,
    togglePin,
    sidebarCollapsed,
    toggleSidebar,
    density,
    setDensity,
  } = useWorkspacePreferences();

  const [activeView, setActiveView] = useState<WorkspaceViewId>(readInitialView);
  const activeViewTool = VIEW_TO_TOOL.get(activeView) ?? null;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [selectedTool, setSelectedTool] = useState<ToolDescriptor | null>(null);
  const [criteria, setCriteria] = useState<ToolFilterCriteria>(INITIAL_FILTERS);
  const [loadedArtifact, setLoadedArtifact] = useState<WorkspaceArtifactRow | null>(null);

  const resetFilters = useCallback(() => {
    setCriteria(INITIAL_FILTERS);
  }, []);

  useEffect(() => {
    if (isRecoveryMode) {
      setAuthModalOpen(true);
    }
  }, [isRecoveryMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromLocation = () => {
      if (isAuthRecoveryHash(window.location.hash)) {
        setAuthModalOpen(true);
        return;
      }
      const next = resolveViewFromLocation(window.location);
      setActiveView(next);
      if (!NON_TOOL_VIEWS.has(next)) {
        recordRecentTool(next);
      }
    };
    const onHashChange = () => {
      if (isAuthRecoveryHash(window.location.hash)) {
        setAuthModalOpen(true);
        return;
      }
      const fromHash = parseViewFromHash(window.location.hash);
      if (fromHash) {
        setActiveView(fromHash);
        if (!NON_TOOL_VIEWS.has(fromHash)) {
          recordRecentTool(fromHash);
        }
      }
    };
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  useEffect(() => {
    if (!NON_TOOL_VIEWS.has(activeView)) {
      recordRecentTool(activeView);
    }
  }, [activeView]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleNavigate = useCallback((view: WorkspaceViewId) => {
    setActiveView(view);
    if (!NON_TOOL_VIEWS.has(view)) {
      recordRecentTool(view);
    }
    if (typeof window !== 'undefined' && !isAuthCallbackHash(window.location.hash)) {
      const nextPath = buildPathForView(view);
      try {
        if (window.location.pathname !== nextPath || window.location.hash) {
          window.history.pushState({ view }, '', nextPath);
        }
      } catch {
        const nextHash = buildHashForView(view);
        if (window.location.hash !== nextHash) {
          window.location.hash = nextHash;
        }
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleOpenArtifact = useCallback(
    (artifact: WorkspaceArtifactRow) => {
      const target = resolveArtifactEditor(artifact);
      if (!target.supported || !target.view || target.opensInQuickBuilder) {
        return;
      }
      setLoadedArtifact(artifact);
      handleNavigate(target.view);
    },
    [handleNavigate]
  );

  const handleClearLoadedArtifact = useCallback(() => {
    setLoadedArtifact(null);
  }, []);

  const handleSelectTool = useCallback(
    (tool: ToolDescriptor) => {
      if (tool.status === 'active' && tool.viewId && canRoleAccessTool(activeRole, tool)) {
        handleNavigate(tool.viewId);
        return;
      }
      setSelectedTool(tool);
    },
    [activeRole, handleNavigate]
  );

  return (
    <div className="min-h-screen flex bg-[#F8F9FB] text-[#0F172A]">
      <Sidebar
        activeView={activeView}
        onNavigate={handleNavigate}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebar}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeView={activeView}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenCommandPalette={() => setCommandOpen(true)}
          onOpenAuthModal={() => setAuthModalOpen(true)}
        />

        <main
          key={user ? `${activeWorkspaceId ?? 'none'}:${workspaceVersion}` : 'preview'}
          className="flex-1 w-full min-w-0 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8"
        >
          {workspaceSwitchNotice && (
            <div
              role="alert"
              className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#92400E]"
            >
              <span>{workspaceSwitchNotice}</span>
              <button
                type="button"
                onClick={clearWorkspaceSwitchNotice}
                className="font-semibold underline hover:text-[#78350F] cursor-pointer shrink-0"
              >
                {locale === 'bn' ? 'বন্ধ করুন' : 'Dismiss'}
              </button>
            </div>
          )}
          {activeViewTool && !canRoleAccessTool(activeRole, activeViewTool) ? (
            <div className="space-y-6">
              <header className="pb-5 border-b border-[#E2E8F0]">
                <h1 className="text-2xl font-bold text-[#0F172A]">
                  {pick(activeViewTool.name)}
                </h1>
              </header>
              <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
                <Lock className="w-6 h-6 text-[#B45309] mx-auto" aria-hidden="true" />
                <h2 className="text-base font-semibold text-[#0F172A] mt-3">
                  {t.phase2.common.restrictedTitle}
                </h2>
                <p className="text-sm text-[#475569] mt-2">
                  {locale === 'bn'
                    ? `এই টুলটি ব্যবহারের জন্য ন্যূনতম ${pick(ROLE_DEFINITIONS[activeViewTool.minimumRole].label)} ভূমিকা প্রয়োজন।`
                    : `This tool requires at least ${pick(ROLE_DEFINITIONS[activeViewTool.minimumRole].label)} access.`}
                </p>
                <p className="text-xs font-mono text-[#64748B] mt-3">
                  {t.phase2.exports.activeRoleLabel} {activeRole}
                </p>
              </section>
            </div>
          ) : (
            <>
          {activeView === 'dashboard' && (
            <DashboardView
              criteria={criteria}
              onCriteriaChange={setCriteria}
              onResetFilters={resetFilters}
              pinnedToolIds={pinnedToolIds}
              onTogglePin={togglePin}
              onSelectTool={handleSelectTool}
              onNavigate={handleNavigate}
              onOpenCommandPalette={() => setCommandOpen(true)}
              density={density}
            />
          )}

          {activeView === 'ai_copy' && (
            <AiStoryAdStudioView
              onOpenAuthModal={() => setAuthModalOpen(true)}
              loadedArtifact={loadedArtifact}
              onClearLoadedArtifact={handleClearLoadedArtifact}
            />
          )}

          {activeView === 'seo_audit' && (
            <SeoAuditView
              loadedArtifact={loadedArtifact}
              onClearLoadedArtifact={handleClearLoadedArtifact}
            />
          )}

          {activeView === 'seo_brief' && (
            <SeoBriefView
              onOpenAuthModal={() => setAuthModalOpen(true)}
              loadedArtifact={loadedArtifact}
              onClearLoadedArtifact={handleClearLoadedArtifact}
            />
          )}

          {activeView === 'woocommerce' && (
            <WooCommerceHelpersView
              loadedArtifact={loadedArtifact}
              onClearLoadedArtifact={handleClearLoadedArtifact}
            />
          )}

          {activeView === 'exports' && (
            <ExportCenterView
              onOpenAuthModal={() => setAuthModalOpen(true)}
              onOpenArtifact={handleOpenArtifact}
            />
          )}

          {(activeView === 'web_dev' ||
            activeView === 'marketing' ||
            activeView === 'training') && (
            <ModuleDirectoryView
              category={activeView}
              pinnedToolIds={pinnedToolIds}
              onTogglePin={togglePin}
              onSelectTool={handleSelectTool}
              density={density}
            />
          )}

          {activeView === 'roles' && (
            <TeamRolesView
              density={density}
              onGoToSettings={() => handleNavigate('settings')}
            />
          )}

          {activeView === 'roadmap' && <RoadmapView />}

          {activeView === 'settings' && (
            <SettingsView density={density} onChangeDensity={setDensity} />
          )}

          {activeView === 'json_formatter' && <JsonFormatterWorkbench />}
          {activeView === 'breakpoint_lab' && <BreakpointLabWorkbench />}
          {activeView === 'api_registry' && <ApiRegistryView />}
          {activeView === 'shortcut_handbook' && <ShortcutHandbookView />}
          {activeView === 'utm_builder' && <UtmBuilderWorkbench />}
          {activeView === 'roas_calc' && <RoasCalculatorWorkbench />}
          {activeView === 'typing_lab' && <TypingLabWorkbench />}
          {activeView === 'formula_studio' && <FormulaStudioWorkbench />}
          {activeView === 'email_sequence' && (
            <EmailSequenceWorkbench onOpenAuthModal={() => setAuthModalOpen(true)} />
          )}
          {activeView === 'quiz_builder' && (
            <QuizRubricWorkbench
              loadedArtifact={loadedArtifact}
              onClearLoadedArtifact={handleClearLoadedArtifact}
            />
          )}
          {activeView === 'web_vitals' && (
            <ChecklistWorkbench
              eyebrow={{ en: 'Web Development · Release QA', bn: 'ওয়েব ডেভেলপমেন্ট · রিলিজ QA' }}
              title={{ en: 'Launch & Web Vitals Audit', bn: 'লঞ্চ ও ওয়েব ভাইটালস অডিট' }}
              subtitle={{
                en: 'Verify Core Web Vitals, accessibility, caching, and security headers before shipping.',
                bn: 'প্রোডাকশনে নেওয়ার আগে Core Web Vitals, অ্যাক্সেসিবিলিটি, ক্যাশিং ও নিরাপত্তা যাচাই করুন।',
              }}
              accentColor="#1D4ED8"
              items={WEB_VITALS_CHECKLIST}
              filenameBase="web-vitals-launch-audit"
              storageKey="master_toolkit_web_vitals_v1"
              toolSlug="launch-web-vitals-audit"
              minRole="admin_trainer"
              loadedArtifact={loadedArtifact}
              onClearLoadedArtifact={handleClearLoadedArtifact}
            />
          )}
          {activeView === 'fundamentals_syllabus' && (
            <ChecklistWorkbench
              eyebrow={{ en: 'Basic Computer & Training', bn: 'বেসিক কম্পিউটার ও ট্রেনিং' }}
              title={{ en: 'Computer Fundamentals Syllabus', bn: 'কম্পিউটার ফান্ডামেন্টালস সিলেবাস' }}
              subtitle={{
                en: 'Track module completion across files, cloud storage, email etiquette, office essentials, and online safety.',
                bn: 'ফাইল, ক্লাউড স্টোরেজ, ইমেইল শিষ্টাচার, অফিস ও অনলাইন নিরাপত্তার মডিউল অগ্রগতি ট্র্যাক করুন।',
              }}
              accentColor="#4338CA"
              items={FUNDAMENTALS_SYLLABUS_CHECKLIST}
              filenameBase="computer-fundamentals-syllabus"
              storageKey="master_toolkit_fundamentals_syllabus_v1"
              toolSlug="computer-fundamentals-syllabus"
              showTrainerSignOff
              minRole="student_viewer"
              loadedArtifact={loadedArtifact}
              onClearLoadedArtifact={handleClearLoadedArtifact}
            />
          )}

          {activeView === 'snippet_hub' && <CodeSnippetHubView />}
          {activeView === 'live_preview' && <LiveCodePreviewView />}
          {activeView === 'robots_validator' && <RobotsValidatorView />}
          {activeView === 'sitemap_validator' && <SitemapValidatorView />}
          {activeView === 'schema_generator' && <SchemaGeneratorView />}
          {activeView === 'css_grid_gen' && <CssGridGeneratorView />}
          {activeView === 'flexbox_gen' && <FlexboxGeneratorView />}
          {activeView === 'fb_page_audit' && <FacebookPageAuditView />}
          {activeView === 'landing_cro' && <LandingPageCroView />}
          {activeView === 'batch_manager' && <BatchCohortManagerView />}
          {activeView === 'attendance_tracker' && <AttendanceTrackerView />}
          {activeView === 'homework_tracker' && <HomeworkTrackerView />}
          {activeView === 'certificate_generator' && <CertificateGeneratorView />}
          {activeView === 'admit_card_generator' && <AdmitCardGeneratorView />}
          {activeView === 'marksheet_generator' && <MarksheetGeneratorView />}
          {activeView === 'attachment_log' && <AttachmentLogView />}
            </>
          )}
        </main>

        <footer className="border-t border-[#E2E8F0] px-4 sm:px-6 lg:px-8 py-4 mt-auto">
          <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs text-[#64748B]">
            <span>{t.footer.copyright}</span>
            <span>{t.footer.languageNote}</span>
          </div>
        </footer>
      </div>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        activeRole={activeRole}
        onNavigate={handleNavigate}
        onSelectTool={handleSelectTool}
      />

      <ToolDrawer
        tool={selectedTool}
        canAccess={selectedTool ? canRoleAccessTool(activeRole, selectedTool) : false}
        isPinned={selectedTool ? pinnedToolIds.includes(selectedTool.id) : false}
        onTogglePin={togglePin}
        onOpenView={handleNavigate}
        onClose={() => setSelectedTool(null)}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onGoToSettings={() => handleNavigate('settings')}
        onAuthenticated={() => handleNavigate('dashboard')}
      />
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <WorkspaceShell />
      </AuthProvider>
    </I18nProvider>
  );
}
