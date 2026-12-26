import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, Loader2, X } from 'lucide-react';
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
  const { activeRole, authCallbackState, clearAuthCallbackState } = useAuth();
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

  useEffect(() => {
    if (authCallbackState.state === 'success' || authCallbackState.state === 'already_confirmed') {
      handleNavigate('dashboard');
    }
  }, [authCallbackState.state, handleNavigate]);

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
          {authCallbackState.state !== 'idle' && (
            <div className="mb-6">
              {authCallbackState.state === 'verifying' && (
                <div
                  role="status"
                  className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 flex items-center gap-2.5 text-sm text-[#1E3A8A]"
                >
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>{t.authModal.callbackVerifying}</span>
                </div>
              )}

              {(authCallbackState.state === 'success' ||
                authCallbackState.state === 'already_confirmed') && (
                <div
                  role="status"
                  className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 flex items-start justify-between gap-3 text-sm text-[#166534]"
                >
                  <div className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">
                        {authCallbackState.state === 'already_confirmed'
                          ? t.authModal.callbackAlreadyConfirmedTitle
                          : authCallbackState.source === 'synced'
                            ? t.authModal.callbackSyncedTitle
                            : t.authModal.callbackSuccessTitle}
                      </p>
                      <p className="text-xs mt-0.5 leading-relaxed">
                        {authCallbackState.state === 'already_confirmed'
                          ? t.authModal.callbackAlreadyConfirmedBody
                          : authCallbackState.source === 'synced'
                            ? t.authModal.callbackSyncedBody
                            : t.authModal.callbackSuccessBody}
                        {authCallbackState.email ? ` (${authCallbackState.email})` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearAuthCallbackState}
                    aria-label={t.authModal.callbackDismiss}
                    className="text-[#15803D] hover:opacity-75 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {authCallbackState.state === 'error' && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-[#92400E]"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">
                        {authCallbackState.reason === 'expired'
                          ? t.authModal.callbackExpiredTitle
                          : authCallbackState.reason === 'pkce_verifier_missing'
                            ? t.authModal.callbackPkceTitle
                            : t.authModal.callbackErrorTitle}
                      </p>
                      <p className="text-xs mt-0.5 leading-relaxed">
                        {authCallbackState.reason === 'expired'
                          ? t.authModal.callbackExpiredBody
                          : authCallbackState.reason === 'pkce_verifier_missing'
                            ? t.authModal.callbackPkceBody
                            : t.authModal.callbackErrorBody}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      {t.topbar.signIn}
                    </button>
                    <button
                      type="button"
                      onClick={clearAuthCallbackState}
                      aria-label={t.authModal.callbackDismiss}
                      className="text-[#92400E] hover:opacity-75 cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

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
