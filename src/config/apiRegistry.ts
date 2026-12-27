import type { LocalizedText } from '../types/i18n';

export type ApiHttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';
export type ApiAuthScope = 'public' | 'authenticated' | 'team_member+' | 'super_admin';
export type ApiGroup = 'system' | 'auth' | 'workspace' | 'ai' | 'migrations' | 'registry';

export interface ApiEndpointSpec {
  id: string;
  method: ApiHttpMethod;
  path: string;
  group: ApiGroup;
  auth: ApiAuthScope;
  rateLimit: string;
  summary: LocalizedText;
  queryOrBody?: LocalizedText;
  responseSummary: LocalizedText;
}

/**
 * Single source of truth for Express API routes implemented in /server/app.ts,
 * /server/routes/workspaceRoutes.ts, and /server/routes/aiRoutes.ts.
 */
export const API_ENDPOINT_REGISTRY: readonly ApiEndpointSpec[] = [
  {
    id: 'health',
    method: 'GET',
    path: '/api/health',
    group: 'system',
    auth: 'public',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Reports runtime health and whether Supabase DB, Auth, and optional service key env vars are present.',
      bn: 'রানটাইমের অবস্থা এবং Supabase DB, Auth ও ঐচ্ছিক সার্ভিস কী কনফিগার করা আছে কি না তা জানায়।',
    },
    responseSummary: {
      en: '{ status, timestamp, runtime, database, toolRegistryCount } — zero secret values exposed.',
      bn: '{ status, timestamp, runtime, database, toolRegistryCount } — কোনো গোপন মান দেখানো হয় না।',
    },
  },
  {
    id: 'supabase-verify',
    method: 'GET',
    path: '/api/supabase/verify',
    group: 'system',
    auth: 'public',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Performs a read-only probe against Supabase Auth and REST APIs plus Phase 1/2 table readiness.',
      bn: 'Supabase Auth ও REST API এবং ধাপ ১/২ টেবিলের প্রস্তুতি রিড-অনলিভাবে যাচাই করে।',
    },
    responseSummary: {
      en: '{ authReachable, dbReachable, keysDistinct, tables }',
      bn: '{ authReachable, dbReachable, keysDistinct, tables }',
    },
  },
  {
    id: 'tools-list',
    method: 'GET',
    path: '/api/tools?q=&category=&phase=&role=',
    group: 'registry',
    auth: 'public',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Returns the 17 registered tools filtered by search query, category, phase, and preview role.',
      bn: 'সার্চ, বিভাগ, ধাপ ও প্রিভিউ ভূমিকা অনুযায়ী নিবন্ধিত ১৭টি টুলের তালিকা দেয়।',
    },
    queryOrBody: {
      en: 'Query params: q, category (web_dev|marketing|training), phase (1|2|3), role.',
      bn: 'কোয়েরি প্যারাম: q, category, phase (1|2|3), role।',
    },
    responseSummary: {
      en: '{ items, summary }',
      bn: '{ items, summary }',
    },
  },
  {
    id: 'roles-list',
    method: 'GET',
    path: '/api/roles',
    group: 'registry',
    auth: 'public',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Returns the 4 canonical RBAC role definitions and permission matrix.',
      bn: '৪টি নির্ধারিত RBAC ভূমিকার বিবরণ ও পারমিশন ম্যাট্রিক্স প্রদান করে।',
    },
    responseSummary: {
      en: '{ roles, permissions }',
      bn: '{ roles, permissions }',
    },
  },
  {
    id: 'roadmap-list',
    method: 'GET',
    path: '/api/roadmap',
    group: 'registry',
    auth: 'public',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Returns the 6-week approved implementation roadmap with bilingual milestone statuses.',
      bn: '৬-সপ্তাহের অনুমোদিত রোডম্যাপ ও দ্বিভাষিক মাইলস্টোন অবস্থা প্রদান করে।',
    },
    responseSummary: {
      en: '{ phases }',
      bn: '{ phases }',
    },
  },
  {
    id: 'auth-session-role',
    method: 'GET',
    path: '/api/auth/session-role',
    group: 'auth',
    auth: 'authenticated',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Verifies Bearer JWT and resolves authoritative role strictly from public.workspace_members.',
      bn: 'Bearer JWT যাচাই করে public.workspace_members থেকে প্রকৃত ভূমিকা নির্ধারণ করে।',
    },
    responseSummary: {
      en: '{ userId, email, fullName, role, roleSource, hasMembership, workspaceId, memberships }',
      bn: '{ userId, email, fullName, role, roleSource, hasMembership, workspaceId, memberships }',
    },
  },
  {
    id: 'auth-validate-signup',
    method: 'POST',
    path: '/api/auth/validate-signup-type',
    group: 'auth',
    auth: 'public',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Rejects privileged account-type requests during public signup; allows only team_member or student_viewer.',
      bn: 'পাবলিক সাইনআপে অ্যাডমিন রোল অনুরোধ প্রত্যাখ্যান করে; শুধু team_member বা student_viewer গ্রহণ করে।',
    },
    queryOrBody: {
      en: 'Body: { requestedAccountType: "team_member" | "student_viewer" }',
      bn: 'বডি: { requestedAccountType: "team_member" | "student_viewer" }',
    },
    responseSummary: {
      en: '{ allowed: true, requestedAccountType, grantsRoleImmediately: false }',
      bn: '{ allowed: true, requestedAccountType, grantsRoleImmediately: false }',
    },
  },
  {
    id: 'workspace-members-list',
    method: 'GET',
    path: '/api/workspace/members',
    group: 'workspace',
    auth: 'authenticated',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Lists active workspace members strictly through the caller JWT and Supabase RLS.',
      bn: 'ব্যবহারকারীর JWT ও Supabase RLS মেনে সক্রিয় ওয়ার্কস্পেসের সদস্যদের তালিকা দেয়।',
    },
    responseSummary: {
      en: '{ workspaceId, currentRole, members }',
      bn: '{ workspaceId, currentRole, members }',
    },
  },
  {
    id: 'workspace-member-role-patch',
    method: 'PATCH',
    path: '/api/workspace/members/:userId/role',
    group: 'workspace',
    auth: 'super_admin',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Updates a workspace member role (super_admin only). Blocks self-demotion and last super_admin removal.',
      bn: 'সদস্যের ভূমিকা পরিবর্তন করে (শুধু super_admin)। নিজেকে বা শেষ super_admin নামানো বন্ধ রাখে।',
    },
    queryOrBody: {
      en: 'Body: { role: "super_admin" | "admin_trainer" | "team_member" | "student_viewer", workspaceId? }',
      bn: 'বডি: { role, workspaceId? }',
    },
    responseSummary: {
      en: '{ member } + writes audit_events record',
      bn: '{ member } + audit_events এন্ট্রি সংরক্ষণ করে',
    },
  },
  {
    id: 'ai-status',
    method: 'GET',
    path: '/api/ai/status',
    group: 'ai',
    auth: 'public',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Reports whether server-side GEMINI_API_KEY is configured and lists supported generation modes.',
      bn: 'সার্ভারে GEMINI_API_KEY কনফিগার করা আছে কি না এবং সমর্থিত মোডগুলোর তালিকা দেয়।',
    },
    responseSummary: {
      en: '{ configured, provider, model, modes } — never leaks API key.',
      bn: '{ configured, provider, model, modes } — API কী কখনোই প্রকাশ করে না।',
    },
  },
  {
    id: 'ai-generate',
    method: 'POST',
    path: '/api/ai/generate',
    group: 'ai',
    auth: 'team_member+',
    rateLimit: 'In-memory sliding window (12 req / min)',
    summary: {
      en: 'Protected Gemini generation endpoint for ad copy, scripts, prompts, SEO keyword ideas, briefs, and email sequences.',
      bn: 'অ্যাড কপি, স্ক্রিপ্ট, প্রম্পট, এসইও কিওয়ার্ড, ব্রিফ ও ইমেইল সিকোয়েন্স তৈরির সুরক্ষিত Gemini এন্ডপয়েন্ট।',
    },
    queryOrBody: {
      en: 'Body: { mode, product, audience, tone, language ("en"|"bn"), count (1..8), context? }',
      bn: 'বডি: { mode, product, audience, tone, language ("en"|"bn"), count (1..8), context? }',
    },
    responseSummary: {
      en: '{ mode, language, provider, model, generatedAt, summary, items[] }',
      bn: '{ mode, language, provider, model, generatedAt, summary, items[] }',
    },
  },
  {
    id: 'migration-phase1',
    method: 'GET',
    path: '/api/migrations/phase1',
    group: 'migrations',
    auth: 'public',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Read-only preview of supabase/migrations/001_phase1_foundation.sql.',
      bn: 'supabase/migrations/001_phase1_foundation.sql-এর রিড-অনলি প্রিভিউ।',
    },
    responseSummary: { en: 'text/plain SQL blueprint', bn: 'text/plain SQL ব্লুপ্রিন্ট' },
  },
  {
    id: 'migration-phase2',
    method: 'GET',
    path: '/api/migrations/phase2',
    group: 'migrations',
    auth: 'public',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Read-only preview of supabase/migrations/002_phase2_workspace_artifacts.sql.',
      bn: 'supabase/migrations/002_phase2_workspace_artifacts.sql-এর রিড-অনলি প্রিভিউ।',
    },
    responseSummary: { en: 'text/plain SQL blueprint', bn: 'text/plain SQL ব্লুপ্রিন্ট' },
  },
  {
    id: 'migration-phase3',
    method: 'GET',
    path: '/api/migrations/phase3',
    group: 'migrations',
    auth: 'public',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Read-only preview of supabase/migrations/003_phase3_workspace_bootstrap_proposal.sql.',
      bn: 'supabase/migrations/003_phase3_workspace_bootstrap_proposal.sql-এর রিড-অনলি প্রিভিউ।',
    },
    responseSummary: { en: 'text/plain SQL proposal', bn: 'text/plain SQL প্রস্তাব' },
  },
  {
    id: 'migration-owner-proposal',
    method: 'GET',
    path: '/api/migrations/owner-proposal',
    group: 'migrations',
    auth: 'public',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Read-only preview of supabase/proposals/004_owner_provisioning_and_onboarding.sql.',
      bn: 'supabase/proposals/004_owner_provisioning_and_onboarding.sql-এর রিড-অনলি প্রিভিউ।',
    },
    responseSummary: { en: 'text/plain SQL proposal', bn: 'text/plain SQL প্রস্তাব' },
  },
  {
    id: 'migration-proposal-005',
    method: 'GET',
    path: '/api/migrations/trainer-directory-proposal',
    group: 'migrations',
    auth: 'public',
    rateLimit: 'Standard Express',
    summary: {
      en: 'Read-only preview of supabase/proposals/005_trainer_signoff_and_member_display_proposal.sql.',
      bn: 'supabase/proposals/005_trainer_signoff_and_member_display_proposal.sql-এর রিড-অনলি প্রিভিউ।',
    },
    responseSummary: { en: 'text/plain SQL proposal', bn: 'text/plain SQL প্রস্তাব' },
  },
];
