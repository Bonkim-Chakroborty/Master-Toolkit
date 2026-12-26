import type { Permission, RoleDefinition, UserRole } from '../types/auth';
import type { LocalizedText } from '../types/i18n';

export const ROLE_ORDER: readonly UserRole[] = [
  'super_admin',
  'admin_trainer',
  'team_member',
  'student_viewer',
] as const;

export const PERMISSION_CATALOG: {
  id: Permission;
  label: LocalizedText;
  group: 'governance' | 'modules' | 'training';
}[] = [
  {
    id: 'workspace:configure',
    label: { en: 'Configure workspace settings', bn: 'ওয়ার্কস্পেস সেটিংস পরিচালনা' },
    group: 'governance',
  },
  {
    id: 'roles:manage',
    label: { en: 'Assign & edit user roles', bn: 'ব্যবহারকারীর ভূমিকা পরিবর্তন' },
    group: 'governance',
  },
  {
    id: 'members:invite',
    label: { en: 'Invite new members', bn: 'নতুন সদস্য আমন্ত্রণ' },
    group: 'governance',
  },
  {
    id: 'members:view',
    label: { en: 'View team roster', bn: 'দলের তালিকা দেখা' },
    group: 'governance',
  },
  {
    id: 'tools:manage_registry',
    label: { en: 'Manage tool registry & phases', bn: 'টুল রেজিস্ট্রি ও ধাপ পরিচালনা' },
    group: 'governance',
  },
  {
    id: 'audit:view',
    label: { en: 'Read workspace audit log', bn: 'ওয়ার্কস্পেস অডিট লগ দেখা' },
    group: 'governance',
  },
  {
    id: 'tools:web_dev',
    label: { en: 'Use Web Development Tools', bn: 'ওয়েব ডেভেলপমেন্ট টুল ব্যবহার' },
    group: 'modules',
  },
  {
    id: 'tools:marketing',
    label: { en: 'Use Digital Marketing Tools', bn: 'ডিজিটাল মার্কেটিং টুল ব্যবহার' },
    group: 'modules',
  },
  {
    id: 'tools:training',
    label: { en: 'Use Basic Computer & Training Tools', bn: 'বেসিক কম্পিউটার ও ট্রেনিং টুল ব্যবহার' },
    group: 'training',
  },
  {
    id: 'courses:manage',
    label: { en: 'Publish & update training guides', bn: 'ট্রেনিং গাইড প্রকাশ ও সম্পাদনা' },
    group: 'training',
  },
];

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  super_admin: {
    id: 'super_admin',
    level: 4,
    label: { en: 'Super Admin', bn: 'সুপার অ্যাডমিন' },
    shortLabel: { en: 'Super Admin', bn: 'সুপার অ্যাডমিন' },
    description: {
      en: 'Full governance over workspace settings, database readiness, role assignments, and all three tool tracks.',
      bn: 'ওয়ার্কস্পেস সেটিংস, ডাটাবেস সংযোগ, ভূমিকা নির্ধারণ এবং তিনটি মডিউলের ওপর সম্পূর্ণ নিয়ন্ত্রণ।',
    },
    permissions: [
      'workspace:configure',
      'roles:manage',
      'members:invite',
      'members:view',
      'tools:web_dev',
      'tools:marketing',
      'tools:training',
      'tools:manage_registry',
      'courses:manage',
      'audit:view',
    ],
  },
  admin_trainer: {
    id: 'admin_trainer',
    level: 3,
    label: { en: 'Admin / Trainer', bn: 'অ্যাডমিন / প্রশিক্ষক' },
    shortLabel: { en: 'Admin / Trainer', bn: 'প্রশিক্ষক' },
    description: {
      en: 'Manages training courses, invites cohorts, reviews audit activity, and uses every operational tool track.',
      bn: 'ট্রেনিং কোর্স পরিচালনা, সদস্য আমন্ত্রণ, অডিট লগ পর্যবেক্ষণ এবং সব টুল ব্যবহারের অধিকার।',
    },
    permissions: [
      'members:invite',
      'members:view',
      'tools:web_dev',
      'tools:marketing',
      'tools:training',
      'tools:manage_registry',
      'courses:manage',
      'audit:view',
    ],
  },
  team_member: {
    id: 'team_member',
    level: 2,
    label: { en: 'Team Member', bn: 'টিম মেম্বার' },
    shortLabel: { en: 'Team Member', bn: 'টিম মেম্বার' },
    description: {
      en: 'Executes day-to-day workflows across Web Development, Digital Marketing, and Training tool tracks.',
      bn: 'ওয়েব ডেভেলপমেন্ট, ডিজিটাল মার্কেটিং ও ট্রেনিং মডিউলের দৈনন্দিন কাজ সম্পাদনের অধিকার।',
    },
    permissions: [
      'members:view',
      'tools:web_dev',
      'tools:marketing',
      'tools:training',
    ],
  },
  student_viewer: {
    id: 'student_viewer',
    level: 1,
    label: { en: 'Student / Viewer', bn: 'শিক্ষার্থী / দর্শক' },
    shortLabel: { en: 'Student', bn: 'শিক্ষার্থী' },
    description: {
      en: 'Accesses Basic Computer & Training modules and browses published reference documentation.',
      bn: 'বেসিক কম্পিউটার ও ট্রেনিং মডিউল ব্যবহার এবং প্রকাশিত নির্দেশিকা দেখার সীমিত অধিকার।',
    },
    permissions: ['tools:training'],
  },
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  const def = ROLE_DEFINITIONS[role];
  if (!def) return false;
  return def.permissions.includes(permission);
}

export function meetsMinimumRole(currentRole: UserRole, minimumRole: UserRole): boolean {
  return ROLE_DEFINITIONS[currentRole].level >= ROLE_DEFINITIONS[minimumRole].level;
}

export function getRoleList(): RoleDefinition[] {
  return ROLE_ORDER.map((roleId) => ROLE_DEFINITIONS[roleId]);
}
