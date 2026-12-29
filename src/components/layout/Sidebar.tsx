import { useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Braces,
  Briefcase,
  CalendarCheck,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Code2,
  Columns3,
  Download,
  FileCode2,
  FileSpreadsheet,
  Gauge,
  Globe,
  GraduationCap,
  IdCard,
  Keyboard,
  LayoutDashboard,
  LayoutGrid,
  Link2,
  Mail,
  Map,
  Milestone,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Type,
  Users,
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

interface NavItem {
  id: WorkspaceViewId;
  label: string;
  icon: typeof LayoutDashboard;
}

interface NavGroup {
  key: string;
  title: string;
  trackViewId?: WorkspaceViewId;
  collapsible?: boolean;
  items: NavItem[];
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

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    web_dev: true,
    marketing: true,
    training: true,
  });

  const groups: NavGroup[] = [
    {
      key: 'workspace',
      title: t.nav.sectionWorkspace,
      items: [
        { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
        { id: 'exports', label: t.nav.exports, icon: Download },
      ],
    },
    {
      key: 'web_dev',
      title: t.nav.webDev,
      trackViewId: 'web_dev',
      collapsible: true,
      items: [
        { id: 'json_formatter', label: t.nav.jsonFormatter, icon: Braces },
        { id: 'seo_audit', label: t.nav.seoAudit, icon: Globe },
        { id: 'woocommerce', label: t.nav.woocommerce, icon: ShoppingBag },
        { id: 'breakpoint_lab', label: t.nav.breakpointLab, icon: LayoutGrid },
        { id: 'api_registry', label: t.nav.apiRegistry, icon: Code2 },
        { id: 'web_vitals', label: t.nav.webVitals, icon: Gauge },
        { id: 'snippet_hub', label: t.nav.snippetHub, icon: FileCode2 },
        { id: 'live_preview', label: t.nav.livePreview, icon: Play },
        { id: 'robots_validator', label: t.nav.robotsValidator, icon: ShieldCheck },
        { id: 'sitemap_validator', label: t.nav.sitemapValidator, icon: Map },
        { id: 'schema_generator', label: t.nav.schemaGenerator, icon: Braces },
        { id: 'css_grid_gen', label: t.nav.cssGridGen, icon: LayoutGrid },
        { id: 'flexbox_gen', label: t.nav.flexboxGen, icon: Columns3 },
      ],
    },
    {
      key: 'marketing',
      title: t.nav.marketing,
      trackViewId: 'marketing',
      collapsible: true,
      items: [
        { id: 'utm_builder', label: t.nav.utmBuilder, icon: Link2 },
        { id: 'seo_brief', label: t.nav.seoBrief, icon: Search },
        { id: 'ai_copy', label: t.nav.aiCopy, icon: Sparkles },
        { id: 'email_sequence', label: t.nav.emailSequence, icon: Mail },
        { id: 'roas_calc', label: t.nav.roasCalc, icon: BarChart3 },
        { id: 'fb_page_audit', label: t.nav.fbPageAudit, icon: Share2 },
        { id: 'landing_cro', label: t.nav.landingCro, icon: CheckSquare },
      ],
    },
    {
      key: 'training',
      title: t.nav.training,
      trackViewId: 'training',
      collapsible: true,
      items: [
        { id: 'shortcut_handbook', label: t.nav.shortcutHandbook, icon: Keyboard },
        { id: 'typing_lab', label: t.nav.typingLab, icon: Type },
        { id: 'formula_studio', label: t.nav.formulaStudio, icon: FileSpreadsheet },
        { id: 'fundamentals_syllabus', label: t.nav.fundamentalsSyllabus, icon: BookOpen },
        { id: 'quiz_builder', label: t.nav.quizBuilder, icon: GraduationCap },
        { id: 'attendance_tracker', label: t.nav.attendanceTracker, icon: CalendarCheck },
        { id: 'homework_tracker', label: t.nav.homeworkTracker, icon: ClipboardList },
        { id: 'certificate_generator', label: t.nav.certificateGenerator, icon: Award },
        { id: 'admit_card_generator', label: t.nav.admitCardGenerator, icon: IdCard },
        { id: 'marksheet_generator', label: t.nav.marksheetGenerator, icon: BarChart3 },
        { id: 'batch_manager', label: t.nav.batchManager, icon: Users },
        { id: 'attachment_log', label: t.nav.attachmentLog, icon: Briefcase },
      ],
    },
    {
      key: 'system',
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

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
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
          className={`flex-1 overflow-y-auto py-3 space-y-4 ${
            isCollapsed ? 'px-2' : 'px-3'
          }`}
          aria-label={t.nav.sectionWorkspace}
        >
          {groups.map((group) => {
            const isOpen = !group.collapsible || isCollapsed || openGroups[group.key] !== false;
            const trackActive = group.trackViewId === activeView;
            return (
              <div key={group.key}>
                {!isCollapsed && (
                  group.collapsible ? (
                    <div className="flex items-center justify-between px-2 mb-1">
                      <button
                        type="button"
                        onClick={() => group.trackViewId && handleSelect(group.trackViewId)}
                        className={`text-[11px] font-semibold tracking-wide truncate cursor-pointer ${
                          trackActive ? 'text-[#1D4ED8]' : 'text-[#64748B] hover:text-[#0F172A]'
                        }`}
                      >
                        {group.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleGroup(group.key)}
                        aria-expanded={isOpen}
                        aria-label={`${group.title} toggle`}
                        className="p-0.5 rounded text-[#94A3B8] hover:text-[#0F172A] cursor-pointer"
                      >
                        {isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  ) : (
                    <p className="px-2 mb-1 text-[11px] font-semibold text-[#64748B] tracking-wide">
                      {group.title}
                    </p>
                  )
                )}

                {isOpen && (
                  <ul className="space-y-0.5">
                    {isCollapsed && group.trackViewId && (
                      <li>
                        <button
                          type="button"
                          onClick={() => handleSelect(group.trackViewId!)}
                          title={group.title}
                          aria-current={trackActive ? 'page' : undefined}
                          className={`w-full h-8 flex items-center justify-center rounded-lg cursor-pointer ${
                            trackActive
                              ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                              : 'text-[#64748B] hover:bg-[#F8FAFC]'
                          }`}
                        >
                          {group.key === 'web_dev' ? (
                            <Code2 className="w-4 h-4" aria-hidden="true" />
                          ) : group.key === 'marketing' ? (
                            <TrendingUp className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <GraduationCap className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </li>
                    )}
                    {(!isCollapsed || !group.collapsible) &&
                      group.items.map((item) => {
                        const Icon = item.icon;
                        const active = activeView === item.id;
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => handleSelect(item.id)}
                              aria-current={active ? 'page' : undefined}
                              title={isCollapsed ? item.label : undefined}
                              className={`w-full h-8 flex items-center gap-2.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D4ED8] ${
                                isCollapsed ? 'justify-center px-0' : 'px-2.5'
                              } ${
                                active
                                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                                  : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              {!isCollapsed && <span className="truncate">{item.label}</span>}
                            </button>
                          </li>
                        );
                      })}
                  </ul>
                )}
              </div>
            );
          })}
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
          collapsed ? 'w-16' : 'w-64'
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
