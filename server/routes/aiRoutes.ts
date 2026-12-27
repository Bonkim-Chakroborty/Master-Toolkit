import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { ALLOWED_AI_ROLES, requireWorkspaceRole } from '../lib/supabaseAuth.ts';
import { aiUserRateLimiter } from '../lib/rateLimit.ts';
import { generateMarketingCopy, getAiStatus } from '../lib/aiAdapter.ts';

const aiGenerateSchema = z.object({
  mode: z.enum([
    'hooks',
    'facebook_ads',
    'ctas',
    'reels_story',
    'visual_prompts',
    'seo_keywords',
    'seo_brief',
    'email_sequence',
  ]),
  product: z.string().trim().min(3, 'Product/offer must be at least 3 characters.').max(300),
  audience: z.string().trim().min(3, 'Target audience must be at least 3 characters.').max(250),
  tone: z.enum(['professional', 'energetic', 'empathetic', 'urgent']).default('professional'),
  language: z.enum(['en', 'bn']).default('en'),
  count: z.coerce.number().int().min(2).max(8).default(4),
  context: z.string().trim().max(1200).optional().default(''),
});

export function createAiRouter(): Router {
  const router = Router();

  // Safe readiness metadata (never returns API keys or secrets)
  router.get('/status', (_req: Request, res: Response) => {
    res.json(getAiStatus());
  });

  // Protected AI generation endpoint:
  // 1. Verifies valid Supabase Auth JWT
  // 2. Verifies workspace membership & allowed role (student_viewer denied)
  // 3. Applies per-user rate limit
  // 4. Validates payload via Zod
  // 5. Invokes server-side Gemini Interactions API adapter
  router.post(
    '/generate',
    requireWorkspaceRole(ALLOWED_AI_ROLES),
    async (req: Request, res: Response) => {
      const workspaceUser = req.workspaceUser;
      if (!workspaceUser) {
        res.status(401).json({ error: 'Authentication required.', code: 'AUTH_REQUIRED' });
        return;
      }

      const limit = aiUserRateLimiter.check(workspaceUser.userId);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSeconds));
        res.status(429).json({
          error: `Rate limit reached. Please retry in ${limit.retryAfterSeconds} seconds.`,
          code: 'RATE_LIMITED',
        });
        return;
      }

      const parsed = aiGenerateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Invalid generation request.',
          details: parsed.error.flatten().fieldErrors,
          code: 'VALIDATION_ERROR',
        });
        return;
      }

      const result = await generateMarketingCopy(parsed.data);
      if (!result.ok) {
        res.status(result.error.status).json({
          error: result.error.message,
          code: result.error.code,
        });
        return;
      }

      res.json({
        ...result.data,
        workspaceId: workspaceUser.workspaceId,
        role: workspaceUser.role,
      });
    }
  );

  return router;
}
