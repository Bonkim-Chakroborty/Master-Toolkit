import { GoogleGenAI } from '@google/genai';

export type AiCopyMode =
  | 'hooks'
  | 'facebook_ads'
  | 'ctas'
  | 'reels_story'
  | 'visual_prompts'
  | 'seo_keywords'
  | 'seo_brief'
  | 'email_sequence';

export type AiTone = 'professional' | 'energetic' | 'empathetic' | 'urgent';

export interface AiGenerateRequest {
  mode: AiCopyMode;
  product: string;
  audience: string;
  tone: AiTone;
  language: 'en' | 'bn';
  count: number;
  context?: string;
}

export interface AiStatusPayload {
  configured: boolean;
  provider: 'gemini';
  model: string;
  modes: AiCopyMode[];
}

export interface AiAdapterError {
  status: number;
  code: string;
  message: string;
}

const DEFAULT_MODEL = 'gemini-helium';

function getConfiguredApiKey(): string {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'YOUR_GEMINI_API_KEY' || key.length < 10) {
    return '';
  }
  return key;
}

function getConfiguredModel(): string {
  const envModel = (process.env.AI_MODEL || '').trim();
  return envModel.length > 0 ? envModel : DEFAULT_MODEL;
}

let cachedClientKey = '';
let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) return null;
  if (!cachedClient || cachedClientKey !== apiKey) {
    cachedClientKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return cachedClient;
}

export const SUPPORTED_AI_MODES: readonly AiCopyMode[] = [
  'hooks',
  'facebook_ads',
  'ctas',
  'reels_story',
  'visual_prompts',
  'seo_keywords',
  'seo_brief',
  'email_sequence',
];

export function getAiStatus(): AiStatusPayload {
  return {
    configured: getConfiguredApiKey().length > 0,
    provider: 'gemini',
    model: getConfiguredModel(),
    modes: [...SUPPORTED_AI_MODES],
  };
}

const TONE_GUIDE: Record<AiTone, string> = {
  professional: 'authoritative, clear, credible, and free of exaggerated hype',
  energetic: 'punchy, vivid, high-momentum, and direct without spammy caps',
  empathetic: 'warm, relatable, human, and grounded in real audience pain points',
  urgent: 'crisp, decisive, benefit-first, and focused on immediate action',
};

function buildSchemaForMode(mode: AiCopyMode): Record<string, unknown> {
  switch (mode) {
    case 'hooks':
      return {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                angle: { type: 'string' },
                hook: { type: 'string' },
                bestFor: { type: 'string' },
              },
              required: ['angle', 'hook', 'bestFor'],
            },
          },
        },
        required: ['summary', 'items'],
      };
    case 'facebook_ads':
      return {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                angle: { type: 'string' },
                primaryText: { type: 'string' },
                headline: { type: 'string' },
                description: { type: 'string' },
                suggestedCta: { type: 'string' },
              },
              required: ['angle', 'primaryText', 'headline', 'description', 'suggestedCta'],
            },
          },
        },
        required: ['summary', 'items'],
      };
    case 'ctas':
      return {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                stage: { type: 'string' },
                ctaText: { type: 'string' },
                supportingLine: { type: 'string' },
              },
              required: ['stage', 'ctaText', 'supportingLine'],
            },
          },
        },
        required: ['summary', 'items'],
      };
    case 'reels_story':
      return {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                beatNumber: { type: 'integer' },
                duration: { type: 'string' },
                section: { type: 'string' },
                voiceover: { type: 'string' },
                onScreenText: { type: 'string' },
              },
              required: ['beatNumber', 'duration', 'section', 'voiceover', 'onScreenText'],
            },
          },
        },
        required: ['summary', 'items'],
      };
    case 'visual_prompts':
      return {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                shotNumber: { type: 'integer' },
                duration: { type: 'string' },
                framing: { type: 'string' },
                cameraMotion: { type: 'string' },
                visualPrompt: { type: 'string' },
                audioCue: { type: 'string' },
              },
              required: ['shotNumber', 'duration', 'framing', 'cameraMotion', 'visualPrompt', 'audioCue'],
            },
          },
        },
        required: ['summary', 'items'],
      };
    case 'seo_keywords':
      return {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                keyword: { type: 'string' },
                cluster: { type: 'string' },
                intent: { type: 'string' },
                contentAngle: { type: 'string' },
              },
              required: ['keyword', 'cluster', 'intent', 'contentAngle'],
            },
          },
        },
        required: ['summary', 'items'],
      };
    case 'seo_brief':
      return {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                headingLevel: { type: 'string' },
                heading: { type: 'string' },
                keyPoints: { type: 'string' },
                targetKeyword: { type: 'string' },
              },
              required: ['headingLevel', 'heading', 'keyPoints', 'targetKeyword'],
            },
          },
        },
        required: ['summary', 'items'],
      };
    case 'email_sequence':
      return {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                dayOffset: { type: 'integer' },
                stage: { type: 'string' },
                subject: { type: 'string' },
                previewText: { type: 'string' },
                goal: { type: 'string' },
              },
              required: ['dayOffset', 'stage', 'subject', 'previewText', 'goal'],
            },
          },
        },
        required: ['summary', 'items'],
      };
  }
}

function buildModeTaskInstructions(mode: AiCopyMode, count: number): string {
  switch (mode) {
    case 'hooks':
      return `Generate exactly ${count} distinct scroll-stopping marketing hooks covering varied angles (problem, curiosity, contrast, proof, direct benefit). Include bestFor (e.g., Facebook Feed, Reels 0-3s, Landing Hero).`;
    case 'facebook_ads':
      return `Generate exactly ${count} complete Facebook/Meta ad copy variants. Keep each headline crisp (under 45 characters ideally), primaryText structured with a clear hook + value + soft close, description concise, and suggestedCta realistic (e.g., Learn More, Shop Now, Send Message).`;
    case 'ctas':
      return `Generate exactly ${count} high-converting CTA variants organized across funnel stages (awareness, consideration, decision, urgency/follow-up) with a short supporting line beneath each button copy.`;
    case 'reels_story':
      return `Generate a cohesive vertical Reels/Shorts story script broken into exactly ${count} sequential beats (from 0-3s hook through proof/value to closing CTA). Provide natural spoken voiceover and concise onScreenText.`;
    case 'visual_prompts':
      return `Generate a shot-by-shot visual production prompt sequence with exactly ${count} sequential shots suitable for vertical short-form video. Specify framing, cameraMotion, rich visualPrompt (subject, environment, lighting, composition), and audioCue.`;
    case 'seo_keywords':
      return `Generate exactly ${count} qualitative keyword research ideas grouped by topic cluster and search intent (Informational, Commercial, Transactional, or Navigational). IMPORTANT: Do NOT invent or mention numeric search volumes, keyword difficulty scores, CPCs, or ranking guarantees.`;
    case 'seo_brief':
      return `Generate a structured SEO content brief outline with exactly ${count} sequential sections using headingLevel (H1, H2, or H3), clear heading, actionable keyPoints to cover, and natural targetKeyword placement. Do NOT invent fake statistics or search volumes.`;
    case 'email_sequence':
      return `Generate an email sequence plan with exactly ${count} ordered steps starting at dayOffset 0. Include stage (e.g., Welcome, Education, Proof, Offer, Follow-up), concise subject (under 55 characters, no spammy ALL CAPS), previewText (under 90 characters), and single clear goal.`;
  }
}

function extractErrorStatus(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const maybeStatus = (err as { status?: unknown; statusCode?: unknown }).status ??
    (err as { statusCode?: unknown }).statusCode;
  if (typeof maybeStatus === 'number' && maybeStatus >= 100 && maybeStatus < 600) {
    return maybeStatus;
  }
  const message = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|invalid api key/i.test(message)) return 400;
  if (/PERMISSION_DENIED|forbidden/i.test(message)) return 403;
  if (/RESOURCE_EXHAUSTED|quota|rate limit|429/i.test(message)) return 429;
  if (/NOT_FOUND|model.*not found/i.test(message)) return 404;
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateMarketingCopy(
  input: AiGenerateRequest
): Promise<
  | {
      ok: true;
      data: {
        mode: AiCopyMode;
        model: string;
        language: 'en' | 'bn';
        summary: string;
        items: Record<string, unknown>[];
        generatedAt: string;
      };
    }
  | { ok: false; error: AiAdapterError }
> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      ok: false,
      error: {
        status: 503,
        code: 'AI_NOT_CONFIGURED',
        message:
          'GEMINI_API_KEY is not configured on the server. Add it to your server environment variables.',
      },
    };
  }

  const model = getConfiguredModel();
  const languageDirective =
    input.language === 'bn'
      ? 'Write ALL generated copy strictly in natural, fluent, modern Bangladeshi Bangla (বাংলা script). Keep proper technical/brand acronyms accurate where appropriate.'
      : 'Write ALL generated copy strictly in crisp, natural English.';

  const systemInstruction = [
    'You are a senior digital marketing strategist and conversion copywriter inside Master All-in-One Toolkit.',
    languageDirective,
    `Tone requirement: ${TONE_GUIDE[input.tone]}.`,
    'Never invent fake statistics, fake testimonials, fake client names, or unverified claims. Keep every line directly usable by a marketing or web agency team.',
    'Return strictly valid JSON conforming to the requested response schema.',
  ].join(' ');

  const promptLines = [
    `Product / Offer / Topic: ${input.product}`,
    `Target Audience: ${input.audience}`,
    `Brand Tone: ${input.tone}`,
    input.context?.trim()
      ? `Additional Context / Proof Points / Constraints: ${input.context.trim()}`
      : 'Additional Context: None provided — avoid inventing specific prices, discounts, or numbers.',
    '',
    buildModeTaskInstructions(input.mode, input.count),
  ];

  const schema = buildSchemaForMode(input.mode);
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model,
        system_instruction: systemInstruction,
        input: promptLines.join('\n'),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return {
          ok: false,
          error: {
            status: 502,
            code: 'EMPTY_AI_RESPONSE',
            message: 'The AI provider returned an empty response. Please try again.',
          },
        };
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return {
          ok: false,
          error: {
            status: 502,
            code: 'INVALID_AI_JSON',
            message: 'The AI provider returned an unexpected format. Please retry.',
          },
        };
      }

      const obj = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
      const summary = typeof obj?.summary === 'string' ? obj.summary : '';
      const items = Array.isArray(obj?.items)
        ? obj.items.filter(
            (entry): entry is Record<string, unknown> =>
              Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry)
          )
        : [];

      if (items.length === 0) {
        return {
          ok: false,
          error: {
            status: 502,
            code: 'EMPTY_AI_ITEMS',
            message: 'The AI provider did not return structured items. Please adjust your prompt and retry.',
          },
        };
      }

      return {
        ok: true,
        data: {
          mode: input.mode,
          model,
          language: input.language,
          summary,
          items,
          generatedAt: new Date().toISOString(),
        },
      };
    } catch (err) {
      const status = extractErrorStatus(err);
      if (status === 400 || status === 403) {
        return {
          ok: false,
          error: {
            status: 503,
            code: 'AI_KEY_INVALID',
            message:
              'The AI provider rejected the server API key. Verify GEMINI_API_KEY in your server environment variables.',
          },
        };
      }
      if (status === 429) {
        return {
          ok: false,
          error: {
            status: 429,
            code: 'AI_QUOTA_EXCEEDED',
            message:
              'AI provider rate limit or quota reached. Wait a moment or verify billing tier in Settings → Secrets.',
          },
        };
      }
      if (status === 404) {
        return {
          ok: false,
          error: {
            status: 502,
            code: 'AI_MODEL_NOT_FOUND',
            message: `Configured AI model (${model}) is unavailable. Check AI_MODEL setting.`,
          },
        };
      }
      if (attempt < maxAttempts) {
        await sleep(600 * attempt);
        continue;
      }
      return {
        ok: false,
        error: {
          status: 502,
          code: 'AI_UPSTREAM_ERROR',
          message: 'Unable to reach the AI provider right now. Please retry shortly.',
        },
      };
    }
  }

  return {
    ok: false,
    error: {
      status: 502,
      code: 'AI_UPSTREAM_ERROR',
      message: 'AI generation failed after retry.',
    },
  };
}
