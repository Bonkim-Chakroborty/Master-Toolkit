import type { Permission, UserRole } from './auth';
import type { LocalizedText } from './i18n';
import type { WorkspaceViewId } from './navigation';

export type ToolCategory = 'web_dev' | 'marketing' | 'training';

export type ToolPhase = 1 | 2 | 3;

export type ToolLifecycleStatus = 'foundation_ready' | 'active' | 'planned';

export interface ToolDescriptor {
  id: string;
  slug: string;
  category: ToolCategory;
  phase: ToolPhase;
  phaseWeekLabel: LocalizedText;
  status: ToolLifecycleStatus;
  viewId?: WorkspaceViewId;
  name: LocalizedText;
  shortDescription: LocalizedText;
  detailedScope: LocalizedText;
  iconKey:
    | 'code'
    | 'globe'
    | 'braces'
    | 'layout'
    | 'gauge'
    | 'trending'
    | 'search'
    | 'megaphone'
    | 'mail'
    | 'barChart'
    | 'keyboard'
    | 'fileText'
    | 'presentation'
    | 'bookOpen'
    | 'graduationCap'
    | 'sparkles'
    | 'shoppingBag'
    | 'download'
    | 'play'
    | 'shield'
    | 'map'
    | 'columns'
    | 'checkSquare'
    | 'calendarCheck'
    | 'clipboardList'
    | 'award'
    | 'idCard'
    | 'users'
    | 'briefcase'
    | 'facebook'
    | 'fileCode';
  requiredPermission: Permission;
  minimumRole: UserRole;
  keywords: string[];
  deliverables: LocalizedText[];
}

export interface ToolFilterCriteria {
  query: string;
  category: 'all' | ToolCategory;
  phase: 'all' | ToolPhase;
  accessScope: 'all' | 'accessible' | 'restricted';
  onlyPinned: boolean;
}
