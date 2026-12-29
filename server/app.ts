import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { TOOL_REGISTRY } from '../src/config/toolRegistry.ts';
import { getRoleList, PERMISSION_CATALOG } from '../src/config/roles.ts';
import { APPROVED_ROADMAP } from '../src/config/roadmap.ts';
import {
  annotateToolsWithAccess,
  filterTools,
  summarizeToolRegistry,
} from '../src/utils/toolFilters.ts';
import { inspectSupabaseUrl } from '../src/lib/supabase/url.ts';
import { createAiRouter } from './routes/aiRoutes.ts';
import { createAuthRoleRouter, createWorkspaceRouter } from './routes/workspaceRoutes.ts';
import { createAssessmentRouter } from './routes/assessmentRoutes.ts';
import { createTrainingRouter } from './routes/trainingRoutes.ts';
import { createValidatorRouter } from './routes/validatorRoutes.ts';
import { verifyIpRateLimiter } from './lib/rateLimit.ts';
import { requireWorkspaceRole } from './lib/supabaseAuth.ts';
import type { BackendHealthStatus, UserRole } from '../src/types/auth.ts';
import type { ToolCategory, ToolPhase } from '../src/types/tools.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PHASE1_TABLES = [
  'profiles',
  'workspaces',
  'workspace_members',
  'tools',
  'user_tool_favorites',
  'audit_events',
] as const;

const PHASE2_TABLES = ['workspace_artifacts'] as const;

const toolQuerySchema = z.object({
  q: z.string().max(120).optional().default(''),
  category: z.enum(['all', 'web_dev', 'marketing', 'training']).optional().default('all'),
  phase: z.enum(['all', '1', '2', '3']).optional().default('all'),
  role: z
    .enum(['super_admin', 'admin_trainer', 'team_member', 'student_viewer'])
    .optional()
    .default('super_admin'),
});

function getSupabaseServerEnv() {
  const rawUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
  const urlInfo = inspectSupabaseUrl(rawUrl);
  const anonKey = (
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { url: urlInfo.normalizedUrl ?? '', urlInfo, anonKey, serviceKey };
}

function getDatabaseReadiness(): BackendHealthStatus['database'] {
  const { urlInfo, anonKey, serviceKey } = getSupabaseServerEnv();
  return {
    provider: 'supabase-postgresql',
    configured: urlInfo.isValid && anonKey.length > 10,
    authConfigured: urlInfo.isValid && anonKey.length > 10,
    serviceKeyConfigured: serviceKey.length > 10,
  };
}

function resolveMigrationsDir(): string {
  const cwdCandidate = path.resolve(process.cwd(), 'supabase', 'migrations');
  if (fs.existsSync(cwdCandidate)) {
    return cwdCandidate;
  }
  return path.resolve(__dirname, '..', 'supabase', 'migrations');
}

function serveMigrationFile(filename: string, res: Response): void {
  const migrationsDir = resolveMigrationsDir();
  const targetFile = path.resolve(migrationsDir, filename);
  if (!targetFile.startsWith(migrationsDir + path.sep)) {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  if (!fs.existsSync(targetFile)) {
    res.status(404).json({ error: 'Migration file not found' });
    return;
  }

  const sql = fs.readFileSync(targetFile, 'utf8');
  res.json({ filename, sql });
}

function resolveProposalsDir(): string {
  const cwdCandidate = path.resolve(process.cwd(), 'supabase', 'proposals');
  if (fs.existsSync(cwdCandidate)) {
    return cwdCandidate;
  }
  return path.resolve(__dirname, '..', 'supabase', 'proposals');
}

function serveProposalFile(filename: string, res: Response): void {
  const proposalsDir = resolveProposalsDir();
  const targetFile = path.resolve(proposalsDir, filename);
  if (!targetFile.startsWith(proposalsDir + path.sep)) {
    res.status(403).json({ error: 'Access denied' });
    return;
  }

  if (!fs.existsSync(targetFile)) {
    res.status(404).json({ error: 'Proposal file not found' });
    return;
  }

  const sql = fs.readFileSync(targetFile, 'utf8');
  res.json({ filename, sql });
}

/**
 * Pure Express API application (no Vite dev-server imports and no app.listen()).
 * Shared identically between local/Node server.ts and Vercel serverless api/index.js.
 */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  // Defensive security headers for all API endpoints
  app.use('/api', (_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Server-side health & readiness endpoint (never leaks secrets)
  app.get('/api/health', (_req: Request, res: Response) => {
    const payload: BackendHealthStatus = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      runtime: 'vite-express',
      database: getDatabaseReadiness(),
      toolRegistryCount: TOOL_REGISTRY.length,
    };
    res.json(payload);
  });

  // Live read-only Supabase connectivity & Phase 1 table verification
  // Never returns secrets, tokens, URLs, or row data.
  app.get('/api/supabase/verify', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const limit = verifyIpRateLimiter.check(clientIp);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({
        error: `Too many verification checks. Retry in ${limit.retryAfterSeconds} seconds.`,
      });
      return;
    }

    const { url, urlInfo, anonKey, serviceKey } = getSupabaseServerEnv();
    const validUrl = urlInfo.isValid && url.length > 0;
    const hasAnon = anonKey.length > 10;
    const hasService = serviceKey.length > 10;
    const checkedAt = new Date().toISOString();
    const { urlShape } = urlInfo;

    if (!validUrl || !hasAnon) {
      res.status(503).json({
        configured: false,
        urlShape,
        authReachable: false,
        authStatus: null,
        dbReachable: false,
        anonDiffersFromService: hasService ? anonKey !== serviceKey : true,
        allTablesPresent: false,
        tables: PHASE1_TABLES.map((name) => ({
          name,
          exists: false,
          code: 'MISSING_CONFIG',
        })),
        allPhase2TablesPresent: false,
        phase2Tables: PHASE2_TABLES.map((name) => ({
          name,
          exists: false,
          code: 'MISSING_CONFIG',
        })),
        checkedAt,
        error: 'Supabase URL or anon key is missing or not a valid Supabase HTTPS project URL.',
      });
      return;
    }

    const baseUrl = url;
    let authReachable = false;
    let authStatus: number | null = null;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const authHealthRes = await fetch(`${baseUrl}/auth/v1/health`, {
        method: 'GET',
        headers: { apikey: anonKey },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      authStatus = authHealthRes.status;
      const authCt = authHealthRes.headers.get('content-type') || '';
      authReachable = authHealthRes.ok && authCt.includes('application/json');
    } catch {
      authReachable = false;
    }

    let dbReachable = false;
    let restStatus: number | null = null;
    const tableResults: { name: string; exists: boolean; code: string | null }[] = [];

    // Probe PostgREST root/table endpoints directly so non-JSON 404/HTML hosts are never misclassified.
    // Only attach Authorization: Bearer for legacy 3-part JWT anon keys (modern sb_publishable_ keys use apikey only).
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const restHeaders: Record<string, string> = { apikey: anonKey };
      if (anonKey.split('.').length === 3) {
        restHeaders.Authorization = `Bearer ${anonKey}`;
      }
      const restProbe = await fetch(`${baseUrl}/rest/v1/`, {
        method: 'GET',
        headers: restHeaders,
        signal: controller.signal,
      });
      clearTimeout(timeout);
      restStatus = restProbe.status;
      const restCt = restProbe.headers.get('content-type') || '';
      dbReachable =
        restProbe.status >= 200 &&
        restProbe.status < 500 &&
        restProbe.status !== 404 &&
        (restCt.includes('application/json') || restCt.includes('openapi+json'));
    } catch {
      dbReachable = false;
    }

    const anonClient = createClient(baseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    for (const tableName of PHASE1_TABLES) {
      if (!dbReachable) {
        tableResults.push({ name: tableName, exists: false, code: 'REST_UNREACHABLE' });
        continue;
      }
      try {
        const keyCol =
          tableName === 'workspace_members'
            ? 'workspace_id'
            : tableName === 'user_tool_favorites'
              ? 'user_id'
              : 'id';
        const { error, status } = await anonClient
          .from(tableName)
          .select(keyCol)
          .limit(0);

        if (!error && status >= 200 && status < 300) {
          tableResults.push({ name: tableName, exists: true, code: null });
        } else if (
          error &&
          (error.code === '42P01' ||
            error.code === 'PGRST205' ||
            /does not exist|schema cache/i.test(error.message))
        ) {
          tableResults.push({
            name: tableName,
            exists: false,
            code: error.code || 'TABLE_MISSING',
          });
        } else if (error && error.code === '42501') {
          // Permission denied by RLS proves table exists and RLS is enforced
          tableResults.push({ name: tableName, exists: true, code: 'RLS_PROTECTED' });
        } else {
          tableResults.push({
            name: tableName,
            exists: false,
            code: error?.code || `HTTP_${status || 0}`,
          });
        }
      } catch {
        tableResults.push({ name: tableName, exists: false, code: 'NETWORK_ERROR' });
      }
    }

    const phase2TableResults: { name: string; exists: boolean; code: string | null }[] = [];
    for (const tableName of PHASE2_TABLES) {
      if (!dbReachable) {
        phase2TableResults.push({ name: tableName, exists: false, code: 'REST_UNREACHABLE' });
        continue;
      }
      try {
        const { error, status } = await anonClient
          .from(tableName)
          .select('id')
          .limit(0);

        if (!error && status >= 200 && status < 300) {
          phase2TableResults.push({ name: tableName, exists: true, code: null });
        } else if (
          error &&
          (error.code === '42P01' ||
            error.code === 'PGRST205' ||
            /does not exist|schema cache/i.test(error.message))
        ) {
          phase2TableResults.push({
            name: tableName,
            exists: false,
            code: error.code || 'TABLE_MISSING',
          });
        } else if (error?.code === '42501' || status === 401 || status === 403) {
          // Revoked anon access proves the table exists and is strictly protected
          phase2TableResults.push({ name: tableName, exists: true, code: 'RLS_PROTECTED' });
        } else {
          phase2TableResults.push({
            name: tableName,
            exists: false,
            code: error?.code || `HTTP_${status || 0}`,
          });
        }
      } catch {
        phase2TableResults.push({ name: tableName, exists: false, code: 'NETWORK_ERROR' });
      }
    }

    const allTablesPresent = dbReachable && tableResults.every((t) => t.exists);
    const allPhase2TablesPresent = dbReachable && phase2TableResults.every((t) => t.exists);
    res.json({
      configured: true,
      urlShape,
      authReachable,
      authStatus,
      dbReachable,
      restStatus,
      anonDiffersFromService: hasService ? anonKey !== serviceKey : true,
      allTablesPresent,
      tables: tableResults,
      allPhase2TablesPresent,
      phase2Tables: phase2TableResults,
      checkedAt,
    });
  });

  // Modular tool registry API with strict query validation
  app.get('/api/tools', (req: Request, res: Response) => {
    const parsed = toolQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid query parameters',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { q, category, phase, role } = parsed.data;
    const phaseValue: 'all' | ToolPhase =
      phase === 'all' ? 'all' : (Number(phase) as ToolPhase);

    const filtered = filterTools(
      TOOL_REGISTRY,
      {
        query: q,
        category: category as 'all' | ToolCategory,
        phase: phaseValue,
        accessScope: 'all',
        onlyPinned: false,
      },
      role as UserRole,
      []
    );

    const itemsWithAccess = annotateToolsWithAccess(filtered, role as UserRole);

    res.json({
      items: itemsWithAccess,
      summary: summarizeToolRegistry(TOOL_REGISTRY, role as UserRole),
    });
  });

  // Roles & permissions catalog API
  app.get('/api/roles', (_req: Request, res: Response) => {
    res.json({
      roles: getRoleList(),
      permissions: PERMISSION_CATALOG,
    });
  });

  // 6-Week approved roadmap API
  app.get('/api/roadmap', (_req: Request, res: Response) => {
    res.json({ phases: APPROVED_ROADMAP });
  });

  // Protected static SQL migration readers (super_admin only; strictly confined to supabase/)
  const requireSuperAdmin = requireWorkspaceRole(['super_admin']);

  app.get('/api/migrations/phase1', requireSuperAdmin, (_req: Request, res: Response) => {
    serveMigrationFile('001_phase1_foundation.sql', res);
  });

  app.get('/api/migrations/phase2', requireSuperAdmin, (_req: Request, res: Response) => {
    serveMigrationFile('002_phase2_workspace_artifacts.sql', res);
  });

  app.get('/api/migrations/phase3', requireSuperAdmin, (_req: Request, res: Response) => {
    serveMigrationFile('003_phase3_workspace_bootstrap_proposal.sql', res);
  });

  app.get('/api/migrations/owner-proposal', requireSuperAdmin, (_req: Request, res: Response) => {
    serveProposalFile('004_owner_provisioning_and_onboarding.sql', res);
  });

  app.get('/api/migrations/trainer-directory-proposal', requireSuperAdmin, (_req: Request, res: Response) => {
    serveProposalFile('005_trainer_signoff_and_member_display_proposal.sql', res);
  });

  app.get('/api/migrations/assessments-proposal', requireSuperAdmin, (_req: Request, res: Response) => {
    serveProposalFile('006_quiz_assessments_and_invitations_proposal.sql', res);
  });

  app.get('/api/migrations/training-proposal', requireSuperAdmin, (_req: Request, res: Response) => {
    serveProposalFile('007_training_operations_proposal.sql', res);
  });

  app.get(
    '/api/migrations/protect-last-super-admin-proposal',
    requireSuperAdmin,
    (_req: Request, res: Response) => {
      serveProposalFile('008_protect_last_super_admin_proposal.sql', res);
    }
  );

  app.get(
    '/api/migrations/restrict-global-tools-proposal',
    requireSuperAdmin,
    (_req: Request, res: Response) => {
      serveProposalFile('009_restrict_global_tools_catalog_proposal.sql', res);
    }
  );

  // Authoritative session role verification & public signup policy validation
  app.use('/api/auth', createAuthRoleRouter());

  // Protected workspace member listing & super_admin-only role management (RLS-enforced)
  app.use('/api/workspace', createWorkspaceRouter());

  // Protected education quiz/assessment engine routes (Proposal 006 aware, RLS-enforced)
  app.use('/api/assessments', createAssessmentRouter());

  // Protected training operations routes (Proposal 007 aware, RLS-enforced)
  app.use('/api/training', createTrainingRouter());

  // Isolated HTML sandbox shell for Live Code Preview (keeps parent app CSP strict script-src 'self')
  app.get('/api/sandbox-frame', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: https:; font-src data: https:; connect-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style id="mt-sandbox-style"></style>
</head>
<body>
<script>
(function () {
  var CHANNEL = '';
  var rendered = false;
  function reportError(msg) {
    if (!CHANNEL) return;
    parent.postMessage({ channel: CHANNEL, kind: 'error', message: String(msg || 'Runtime error') }, '*');
  }
  window.addEventListener('error', function (e) {
    reportError(e && e.message ? e.message : 'Runtime error');
  });
  window.addEventListener('unhandledrejection', function (e) {
    reportError(e && e.reason ? e.reason : 'Unhandled promise rejection');
  });
  window.addEventListener('message', function (event) {
    if (event.source !== window.parent) return;
    var data = event.data;
    if (!data || typeof data !== 'object' || data.kind !== 'render' || rendered) return;
    if (typeof data.channel !== 'string' || !data.channel) return;
    rendered = true;
    CHANNEL = data.channel;
    var styleEl = document.getElementById('mt-sandbox-style');
    if (styleEl) styleEl.textContent = String(data.css || '');
    document.body.innerHTML = String(data.html || '');
    var jsCode = String(data.js || '').trim();
    if (jsCode) {
      try {
        var scriptEl = document.createElement('script');
        scriptEl.textContent = '(function(){try{' + jsCode + '\\n}catch(err){parent.postMessage({channel:' + JSON.stringify(CHANNEL) + ',kind:\"error\",message:err&&err.message?err.message:String(err)},\"*\");}})();';
        document.body.appendChild(scriptEl);
      } catch (err) {
        reportError(err && err.message ? err.message : err);
      }
    }
  });
  parent.postMessage({ kind: 'mt-sandbox-ready' }, '*');
})();
</script>
</body>
</html>`);
  });

  // SSRF-hardened validator fetch & Meta Graph API status check
  app.use('/api/validators', createValidatorRouter());

  // Protected Phase 2 server-side AI routes (Supabase JWT + workspace RBAC + rate limit)
  app.use('/api/ai', createAiRouter());

  // Unknown API routes return JSON 404 instead of SPA index.html
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found' });
  });

  return app;
}
