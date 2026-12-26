export type UserRole =
  | 'super_admin'
  | 'admin_trainer'
  | 'team_member'
  | 'student_viewer';

export type Permission =
  | 'workspace:configure'
  | 'roles:manage'
  | 'members:invite'
  | 'members:view'
  | 'tools:web_dev'
  | 'tools:marketing'
  | 'tools:training'
  | 'tools:manage_registry'
  | 'courses:manage'
  | 'audit:view';

export interface RoleDefinition {
  id: UserRole;
  level: number;
  label: {
    en: string;
    bn: string;
  };
  shortLabel: {
    en: string;
    bn: string;
  };
  description: {
    en: string;
    bn: string;
  };
  permissions: Permission[];
}

export interface AuthSessionUser {
  id: string;
  email: string;
  fullName: string | null;
  role: UserRole;
}

export interface BackendHealthStatus {
  status: 'ok';
  timestamp: string;
  runtime: 'vite-express';
  database: {
    provider: 'supabase-postgresql';
    configured: boolean;
    authConfigured: boolean;
    serviceKeyConfigured: boolean;
  };
  toolRegistryCount: number;
}
