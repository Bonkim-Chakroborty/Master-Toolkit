import {
  Code2,
  Download,
  Globe,
  GraduationCap,
  LayoutDashboard,
  Milestone,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { ROLE_ORDER, ROLE_DEFINITIONS } from '../../config/roles';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import type { UserRole } from '../../types/auth';
import type { WorkspaceViewId } from '../../types/navigation';

interface SidebarProps {
  activeView: WorkspaceViewId;
  onNavigate: (view: WorkspaceViewId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeView,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { t, pick } = useI18n();
  const { activeRole, setPreviewRole, isPreviewMode } = useAuth();

  const sections: {
    title: string;
    items: { id: WorkspaceViewId; label: string; icon: typeof LayoutDashboard }[];
  }[] = [
    {
      title: t.nav.sectionWorkspace,
      items: [{ id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard }],
    },
    {
      title: t.nav.sectionPhase2,
      items: [
        { id: 'ai_copy', label: t.nav.aiCopy, icon: Sparkles },
        { id: 'seo_audit', label: t.nav.seoAudit, icon: Globe },
        { id: 'woocommerce', label: t.nav.woocommerce, icon: ShoppingBag },
        { id: 'exports', label: t.nav.exports, icon: Download },
      ],
    },
    {
      title: t.nav.sectionModules,
      items: [
        { id: 'web_dev', label: t.nav.webDev, icon: Code2 },
        { id: 'marketing', label: t.nav.marketing, icon: TrendingUp },
        { id: 'training', label: t.nav.training, icon: GraduationCap },
      ],
    },
    {
      title: t.nav.sectionSystem,
      items: [
        { id: 'roles', label: t.nav.roles, icon: ShieldCheck },
        { id: 'roadmap', label: t.nav.roadmap, icon: Milestone },
        { id: 'settings', label: t.nav.settings, icon: Settings },
      ],
    },
  ];

  const handleSelect = (view: WorkspaceViewId) => {
    onNavigate(view);
    onCloseMobile();
  };

  const renderContent = (isMobileDrawer: boolean) => {
    const isCollapsed = isMobileDrawer ? false : collapsed;
    return (
      <div className="flex flex-col h-full bg-white border-r border-[#E2E8F0]">
        {/* Brand Header */}
        <div
          className={`h-14 flex items-center border-b border-[#E2E8F0] shrink-0 ${
            isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8] rounded-md"
          >
            <div className="w-7 h-7 rounded-md bg-[#0F172A] text-white flex items-center justify-center shrink-0 font-semibold text-xs tracking-tight">
              MT
            </div>
            {!isCollapsed && (
              <span className="text-sm font-semibold text-[#0F172A] whitespace-nowrap truncate">
                {t.brand.name}
              </span>
            )}
          </button>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label={t.nav.closeMenu}
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={t.nav.collapseSidebar}
                className="w-7 h-7 rounded-md inline-flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              </button>
            )
          )}
        </div>

        {/* Navigation Links */}
        <nav
          className={`flex-1 overflow-y-auto py-4 space-y-5 ${
            isCollapsed ? 'px-2' : 'px-3'
          }`}
          aria-label={t.nav.sectionWorkspace}
        >
          {sections.map((section) => (
            <div key={section.title}>
              {!isCollapsed && (
                <p className="px-2.5 mb-1.5 text-[11px] font-medium text-[#64748B] tracking-wide">
                  {section.title}
                </p>
              )}
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(item.id)}
                        aria-current={active ? 'page' : undefined}
                        title={isCollapsed ? item.label : undefined}
                        className={`w-full h-9 flex items-center gap-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8] ${
                          isCollapsed ? 'justify-center px-0' : 'px-2.5'
                        } ${
                          active
                            ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Bottom: Expand toggle or Role Preview Selector */}
        <div className="border-t border-[#E2E8F0] p-3 shrink-0">
          {isCollapsed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={t.nav.expandSidebar}
              className="w-full h-9 rounded-lg inline-flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            isPreviewMode && (
              <div className="space-y-1.5">
                <label
                  htmlFor={isMobileDrawer ? 'mobile-role-preview' : 'desktop-role-preview'}
                  className="block text-[11px] font-medium text-[#64748B]"
                >
                  {t.topbar.rolePreviewLabel}
                </label>
                <select
                  id={isMobileDrawer ? 'mobile-role-preview' : 'desktop-role-preview'}
                  value={activeRole}
                  onChange={(e) => setPreviewRole(e.target.value as UserRole)}
                  className="w-full h-8 px-2.5 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] cursor-pointer"
                >
                  {ROLE_ORDER.map((roleId) => (
                    <option key={roleId} value={roleId}>
                      {pick(ROLE_DEFINITIONS[roleId].label)}
                    </option>
                  ))}
                </select>
              </div>
            )
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden md:block shrink-0 h-screen sticky top-0 transition-none ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex bg-[#0F172A]/30 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={t.nav.openMenu}
          onClick={onCloseMobile}
        >
          <div className="w-72 max-w-[85vw] h-full" onClick={(e) => e.stopPropagation()}>
            {renderContent(true)}
          </div>
        </div>
      )}
    </>
  );
}
