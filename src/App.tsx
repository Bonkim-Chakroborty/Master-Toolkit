import { useCallback, useEffect, useState } from 'react';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { AuthProvider, useAuth } from './lib/auth/AuthContext';
import { useWorkspacePreferences } from './lib/useWorkspacePreferences';
import { canRoleAccessTool } from './utils/toolFilters';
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

const INITIAL_FILTERS: ToolFilterCriteria = {
  query: '',
  category: 'all',
  phase: 'all',
  accessScope: 'all',
  onlyPinned: false,
};

function WorkspaceShell() {
  const { t } = useI18n();
  const { activeRole } = useAuth();
  const {
    pinnedToolIds,
    togglePin,
    sidebarCollapsed,
    toggleSidebar,
    density,
    setDensity,
  } = useWorkspacePreferences();

  const [activeView, setActiveView] = useState<WorkspaceViewId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [selectedTool, setSelectedTool] = useState<ToolDescriptor | null>(null);
  const [criteria, setCriteria] = useState<ToolFilterCriteria>(INITIAL_FILTERS);

  const resetFilters = useCallback(() => {
    setCriteria(INITIAL_FILTERS);
  }, []);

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
    window.scrollTo({ top: 0, behavior: 'auto' });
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

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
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
            <AiStoryAdStudioView onOpenAuthModal={() => setAuthModalOpen(true)} />
          )}

          {activeView === 'seo_audit' && <SeoAuditView />}

          {activeView === 'woocommerce' && <WooCommerceHelpersView />}

          {activeView === 'exports' && (
            <ExportCenterView onOpenAuthModal={() => setAuthModalOpen(true)} />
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
