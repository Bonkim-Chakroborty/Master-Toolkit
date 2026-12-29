import { useEffect, useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  Lock,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { ROLE_DEFINITIONS } from '../../config/roles';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  getActiveSessionAccessToken,
  saveWorkspaceArtifact,
  type WorkspaceArtifactRow,
} from '../../lib/supabase/artifacts';
import {
  buildWorkspaceHeaders,
  getActiveWorkspaceId,
  isWorkspaceForbiddenResponse,
  notifyWorkspaceForbidden,
} from '../../lib/workspace/activeWorkspace';
import { copyTextToClipboard } from '../../utils/clipboard';
import { readJsonStorage, removeStorageKey, writeJsonStorage } from '../../utils/storage';
import { ExportToolbar } from '../../components/export/ExportToolbar';
import type { StructuredReport } from '../../utils/exportEngine';
import type { Json } from '../../lib/supabase/types';
import { Button } from '../../components/ui/Button';
import { ConfirmInline } from '../../components/ui/ConfirmInline';

type SearchIntent = 'informational' | 'commercial' | 'transactional' | 'navigational';

interface KeywordEntry {
  id: string;
  keyword: string;
  cluster: string;
  intent: SearchIntent;
  angle: string;
}

interface OutlineSection {
  id: string;
  level: 'H1' | 'H2' | 'H3';
  heading: string;
  notes: string;
  targetKeyword: string;
}

interface SeoBriefState {
  topic: string;
  audience: string;
  primaryKeyword: string;
  seoTitle: string;
  metaDescription: string;
  urlSlug: string;
  keywords: KeywordEntry[];
  outline: OutlineSection[];
  checkedPlacements: Record<string, boolean>;
  notes: string;
}

const STORAGE_KEY = 'master_toolkit_seo_brief_v1';

const PLACEMENT_CHECKS = [
  {
    id: 'kw-title',
    en: 'Primary keyword placed naturally near the start of SEO Title',
    bn: 'SEO টাইটেলের শুরুর দিকে মূল কিওয়ার্ড স্বাভাবিকভাবে রাখা হয়েছে',
  },
  {
    id: 'kw-h1',
    en: 'Single clear H1 matches search intent and primary topic',
    bn: 'একটি স্পষ্ট H1 সার্চ ইন্টেন্ট ও মূল বিষয়ের সাথে সামঞ্জস্যপূর্ণ',
  },
  {
    id: 'kw-intro',
    en: 'Primary keyword introduced within the first 100 words',
    bn: 'প্রথম ১০০ শব্দের মধ্যে মূল কিওয়ার্ড ব্যবহৃত হয়েছে',
  },
  {
    id: 'kw-slug',
    en: 'Short, lowercase, hyphenated URL slug without stop-word clutter',
    bn: 'সংক্ষিপ্ত, ছোট হাতের ও হাইফেনযুক্ত পরিষ্কার URL স্লাগ',
  },
  {
    id: 'kw-h2',
    en: 'Supporting cluster keywords covered in H2/H3 subheadings',
    bn: 'সহায়ক ক্লাস্টার কিওয়ার্ড H2/H3 সাবহেডিংয়ে অন্তর্ভুক্ত',
  },
  {
    id: 'kw-links',
    en: 'Internal link targets and clear CTA planned in outline',
    bn: 'আউটলাইনে ইন্টারনাল লিংক ও স্পষ্ট CTA পরিকল্পিত আছে',
  },
];

const DEFAULT_STATE: SeoBriefState = {
  topic: '',
  audience: '',
  primaryKeyword: '',
  seoTitle: '',
  metaDescription: '',
  urlSlug: '',
  keywords: [
    {
      id: 'kw-1',
      keyword: '',
      cluster: 'Core',
      intent: 'commercial',
      angle: '',
    },
  ],
  outline: [
    { id: 'ol-1', level: 'H1', heading: '', notes: '', targetKeyword: '' },
    { id: 'ol-2', level: 'H2', heading: '', notes: '', targetKeyword: '' },
  ],
  checkedPlacements: {},
  notes: '',
};

interface SeoBriefViewProps {
  onOpenAuthModal?: () => void;
  loadedArtifact?: WorkspaceArtifactRow | null;
  onClearLoadedArtifact?: () => void;
}

export function SeoBriefView({
  onOpenAuthModal,
  loadedArtifact,
  onClearLoadedArtifact,
}: SeoBriefViewProps) {
  const { locale } = useI18n();
  const { activeRole, user, hasWorkspaceMembership, roleSource } = useAuth();
  const canAccess = ROLE_DEFINITIONS[activeRole].permissions.includes('tools:marketing');

  const [state, setState] = useState<SeoBriefState>(() =>
    readJsonStorage<SeoBriefState>(STORAGE_KEY, 1, DEFAULT_STATE)
  );
  const [aiBusy, setAiBusy] = useState<'keywords' | 'brief' | null>(null);
  const [aiStatus, setAiStatus] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!loadedArtifact || loadedArtifact.artifact_type !== 'client_report') return;
    const payload = loadedArtifact.payload as Record<string, unknown> | null;
    if (!payload || typeof payload !== 'object') return;
    const isBrief =
      payload.kind === 'seo_brief' || loadedArtifact.tool_slug === 'seo-brief-keyword-planner';
    if (!isBrief || !payload.briefData || typeof payload.briefData !== 'object') return;
    const data = payload.briefData as Partial<SeoBriefState>;
    setState({
      ...DEFAULT_STATE,
      ...data,
      keywords: Array.isArray(data.keywords) && data.keywords.length > 0 ? data.keywords : DEFAULT_STATE.keywords,
      outline: Array.isArray(data.outline) && data.outline.length > 0 ? data.outline : DEFAULT_STATE.outline,
      checkedPlacements:
        data.checkedPlacements && typeof data.checkedPlacements === 'object'
          ? data.checkedPlacements
          : {},
    });
    onClearLoadedArtifact?.();
  }, [loadedArtifact, onClearLoadedArtifact]);

  useEffect(() => {
    writeJsonStorage(STORAGE_KEY, 1, state);
  }, [state]);

  if (!canAccess) {
    return (
      <div className="p-8 bg-white border border-[#FECACA] rounded-xl text-center space-y-3">
        <Lock className="w-6 h-6 text-[#B91C1C] mx-auto" aria-hidden="true" />
        <h2 className="text-lg font-semibold text-[#0F172A]">
          {locale === 'bn' ? 'ভূমিকার অনুমতি প্রয়োজন' : 'Role access required'}
        </h2>
        <p className="text-sm text-[#475569] max-w-md mx-auto">
          {locale === 'bn'
            ? 'এই এসইও ব্রিফ ও কিওয়ার্ড প্ল্যানার ব্যবহার করতে Team Member, Admin / Trainer বা Super Admin ভূমিকা প্রয়োজন।'
            : 'SEO Brief & Keyword Planner requires Team Member, Admin / Trainer, or Super Admin access.'}
        </p>
      </div>
    );
  }

  const updateField = <K extends keyof SeoBriefState>(key: K, value: SeoBriefState[K]) => {
    setState((prev) => ({ ...prev, [key]: value }));
  };

  const addKeyword = () => {
    updateField('keywords', [
      ...state.keywords,
      {
        id: `kw-${Date.now()}`,
        keyword: '',
        cluster: '',
        intent: 'informational',
        angle: '',
      },
    ]);
  };

  const updateKeyword = (id: string, patch: Partial<KeywordEntry>) => {
    updateField(
      'keywords',
      state.keywords.map((k) => (k.id === id ? { ...k, ...patch } : k))
    );
  };

  const removeKeyword = (id: string) => {
    updateField(
      'keywords',
      state.keywords.filter((k) => k.id !== id)
    );
  };

  const addSection = () => {
    updateField('outline', [
      ...state.outline,
      { id: `ol-${Date.now()}`, level: 'H2', heading: '', notes: '', targetKeyword: '' },
    ]);
  };

  const updateSection = (id: string, patch: Partial<OutlineSection>) => {
    updateField(
      'outline',
      state.outline.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  };

  const removeSection = (id: string) => {
    updateField(
      'outline',
      state.outline.filter((s) => s.id !== id)
    );
  };

  const toggleCheck = (id: string) => {
    updateField('checkedPlacements', {
      ...state.checkedPlacements,
      [id]: !state.checkedPlacements[id],
    });
  };

  const handleReset = () => {
    removeStorageKey(STORAGE_KEY);
    setState(DEFAULT_STATE);
    setAiStatus(null);
    setConfirmReset(false);
  };

  const handleCopyText = async (key: string, value: string) => {
    const res = await copyTextToClipboard(value);
    setCopiedKey(res.ok ? key : `${key}:err`);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleAiAssist = async (mode: 'seo_keywords' | 'seo_brief') => {
    setAiStatus(null);
    if (state.topic.trim().length < 3 || state.audience.trim().length < 3) {
      setAiStatus({
        tone: 'err',
        text:
          locale === 'bn'
            ? 'এআই সাজেশনের জন্য বিষয় এবং টার্গেট অডিয়েন্স উভয়ই অন্তত ৩ অক্ষরে লিখুন।'
            : 'Enter both a topic and target audience (min 3 characters each) before requesting AI suggestions.',
      });
      return;
    }
    if (!user) {
      setAiStatus({
        tone: 'err',
        text:
          locale === 'bn'
            ? 'লাইভ এআই সাজেশনের জন্য সাইন ইন করুন।'
            : 'Sign in with a workspace account to use AI suggestions.',
      });
      onOpenAuthModal?.();
      return;
    }
    const token = await getActiveSessionAccessToken();
    if (!token) {
      setAiStatus({
        tone: 'err',
        text:
          locale === 'bn'
            ? 'সক্রিয় সেশন টোকেন পাওয়া যায়নি। আবার সাইন ইন করুন।'
            : 'No active auth session token found. Please sign in again.',
      });
      return;
    }

    setAiBusy(mode === 'seo_keywords' ? 'keywords' : 'brief');
    try {
      const activeWsId = getActiveWorkspaceId();
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: buildWorkspaceHeaders(token, activeWsId),
        body: JSON.stringify({
          mode,
          product: state.topic.trim(),
          audience: state.audience.trim(),
          tone: 'professional',
          language: locale,
          count: 5,
          context: state.primaryKeyword.trim()
            ? `Primary keyword focus: ${state.primaryKeyword.trim()}`
            : '',
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        code?: string;
        items?: Array<Record<string, unknown>>;
      };
      if (!res.ok || !Array.isArray(json.items)) {
        if (isWorkspaceForbiddenResponse(res.status, json.code)) {
          notifyWorkspaceForbidden({ code: json.code, message: json.error, workspaceId: activeWsId });
        }
        setAiStatus({
          tone: 'err',
          text:
            json.error ||
            (locale === 'bn'
              ? 'এআই সাজেশন আনা যায়নি। সার্ভারে GEMINI_API_KEY কনফিগার করা আছে কি না দেখুন।'
              : 'Could not fetch AI suggestions. Verify GEMINI_API_KEY is configured on the server.'),
        });
        return;
      }

      if (mode === 'seo_keywords') {
        const mapped: KeywordEntry[] = json.items.map((item, idx) => {
          const rawIntent = String(item.intent ?? 'informational').toLowerCase();
          const intent: SearchIntent =
            rawIntent.includes('trans')
              ? 'transactional'
              : rawIntent.includes('comm')
                ? 'commercial'
                : rawIntent.includes('nav')
                  ? 'navigational'
                  : 'informational';
          return {
            id: `ai-kw-${Date.now()}-${idx}`,
            keyword: String(item.keyword ?? ''),
            cluster: String(item.cluster ?? ''),
            intent,
            angle: String(item.contentAngle ?? ''),
          };
        });
        updateField('keywords', [...state.keywords.filter((k) => k.keyword.trim()), ...mapped]);
        setAiStatus({
          tone: 'ok',
          text:
            locale === 'bn'
              ? `${mapped.length}টি এআই-প্রস্তাবিত কিওয়ার্ড আইডিয়া যুক্ত হয়েছে (কোনো ভুয়া সার্চ ভলিউম নয়)।`
              : `Added ${mapped.length} qualitative AI keyword ideas (no fabricated search volumes).`,
        });
      } else {
        const mapped: OutlineSection[] = json.items.map((item, idx) => {
          const rawLevel = String(item.headingLevel ?? 'H2').toUpperCase();
          const level: 'H1' | 'H2' | 'H3' =
            rawLevel === 'H1' || rawLevel === 'H3' ? rawLevel : 'H2';
          return {
            id: `ai-ol-${Date.now()}-${idx}`,
            level,
            heading: String(item.heading ?? ''),
            notes: String(item.keyPoints ?? ''),
            targetKeyword: String(item.targetKeyword ?? ''),
          };
        });
        updateField('outline', [...state.outline.filter((o) => o.heading.trim()), ...mapped]);
        setAiStatus({
          tone: 'ok',
          text:
            locale === 'bn'
              ? `${mapped.length}টি এআই-প্রস্তাবিত আউটলাইন ধারা যুক্ত হয়েছে।`
              : `Added ${mapped.length} AI-drafted outline sections.`,
        });
      }
    } catch {
      setAiStatus({
        tone: 'err',
        text:
          locale === 'bn'
            ? 'নেটওয়ার্ক ত্রুটির কারণে এআই রিকোয়েস্ট সম্পন্ন হয়নি।'
            : 'Network error while reaching /api/ai/generate.',
      });
    } finally {
      setAiBusy(null);
    }
  };

  const buildReport = (): StructuredReport => ({
    title:
      state.topic.trim() ||
      (locale === 'bn' ? 'এসইও কনটেন্ট ব্রিফ' : 'SEO Content Brief'),
    subtitle: state.primaryKeyword.trim()
      ? `Primary keyword: ${state.primaryKeyword.trim()}`
      : undefined,
    executiveSummary: state.metaDescription.trim() || state.notes.trim() || undefined,
    locale,
    sections: [
      {
        heading: locale === 'bn' ? 'ব্রিফ ও মেটাডেটা' : 'Brief & Metadata',
        table: {
          headers: ['Field', 'Value'],
          rows: [
            ['Topic', state.topic],
            ['Audience', state.audience],
            ['Primary Keyword', state.primaryKeyword],
            ['URL Slug', state.urlSlug],
            ['SEO Title', `${state.seoTitle} (${state.seoTitle.length} chars)`],
            ['Meta Description', `${state.metaDescription} (${state.metaDescription.length} chars)`],
          ],
        },
      },
      {
        heading: locale === 'bn' ? 'কিওয়ার্ড ক্লাস্টার ও ইন্টেন্ট' : 'Keyword Clusters & Intent',
        table: {
          headers: ['Keyword', 'Cluster', 'Search Intent', 'Content Angle'],
          rows: state.keywords
            .filter((k) => k.keyword.trim() || k.cluster.trim())
            .map((k) => [k.keyword, k.cluster, k.intent, k.angle]),
        },
      },
      {
        heading: locale === 'bn' ? 'কনটেন্ট আউটলাইন (H1–H3)' : 'Content Outline (H1–H3)',
        table: {
          headers: ['Level', 'Heading', 'Target Keyword', 'Key Points'],
          rows: state.outline
            .filter((s) => s.heading.trim() || s.notes.trim())
            .map((s) => [s.level, s.heading, s.targetKeyword, s.notes]),
        },
      },
      {
        heading: locale === 'bn' ? 'কিওয়ার্ড প্লেসমেন্ট চেকলিস্ট' : 'Keyword Placement Checklist',
        bullets: PLACEMENT_CHECKS.map(
          (c) => `[${state.checkedPlacements[c.id] ? 'PASS' : 'PENDING'}] ${locale === 'bn' ? c.bn : c.en}`
        ),
      },
    ],
  });

  const handleSave = async () => {
    if (!user) {
      return {
        ok: false,
        hint: locale === 'bn' ? 'সংরক্ষণ করতে সাইন ইন করুন।' : 'Sign in to save to workspace.',
      };
    }
    if (!hasWorkspaceMembership || roleSource !== 'database') {
      return {
        ok: false,
        hint:
          locale === 'bn'
            ? 'ক্লাউডে সংরক্ষণের জন্য যাচাইকৃত ওয়ার্কস্পেস সদস্যপদ প্রয়োজন।'
            : 'Verified workspace membership is required for cloud saving.',
      };
    }
    // Uses allowed artifact_type 'client_report' to remain compatible with Migration 002 CHECK constraint
    const report = buildReport();
    const res = await saveWorkspaceArtifact({
      toolSlug: 'seo-brief-keyword-planner',
      artifactType: 'client_report',
      title: report.title,
      locale,
      payload: {
        kind: 'seo_brief',
        executiveSummary: report.executiveSummary ?? '',
        sections: report.sections.map((s) => ({
          heading: s.heading,
          content: s.bullets ? s.bullets.join('\n') : '',
          bullets: s.bullets,
        })),
        briefData: state as unknown as Json,
      } as Json,
    });
    if (!res.ok) {
      return { ok: false, hint: res.errorMessage };
    }
    return { ok: true };
  };

  const titleLen = state.seoTitle.length;
  const metaLen = state.metaDescription.length;
  const completedCount = PLACEMENT_CHECKS.filter((c) => state.checkedPlacements[c.id]).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div>
          <p className="text-xs font-medium text-[#0F766E] mb-1.5">
            {locale === 'bn'
              ? 'ডিজিটাল মার্কেটিং · এসইও প্ল্যানিং'
              : 'Digital Marketing · SEO Planning'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {locale === 'bn'
              ? 'এসইও ব্রিফ ও কিওয়ার্ড প্ল্যানার'
              : 'SEO Brief & Keyword Planner'}
          </h1>
          <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
            {locale === 'bn'
              ? 'কিওয়ার্ড ক্লাস্টার ও ইন্টেন্ট সাজান, SEO টাইটেল/মেটা লিখুন, H1–H3 আউটলাইন তৈরি করুন এবং ক্লায়েন্ট ব্রিফ এক্সপোর্ট করুন। কোনো ভুয়া সার্চ ভলিউম বা র‍্যাঙ্কিং দেখানো হয় না।'
              : 'Organize keyword clusters by search intent, draft SEO titles/meta descriptions, build H1–H3 outlines, and export briefs. Never fabricates search volumes, difficulty, or ranking predictions.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {confirmReset ? (
            <ConfirmInline
              message={
                locale === 'bn' ? 'বর্তমান ব্রিফ মুছে ফেলবেন?' : 'Clear current SEO brief?'
              }
              confirmLabel={locale === 'bn' ? 'হ্যাঁ, রিসেট' : 'Confirm reset'}
              cancelLabel={locale === 'bn' ? 'বাতিল' : 'Cancel'}
              onConfirm={handleReset}
              onCancel={() => setConfirmReset(false)}
            />
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setConfirmReset(true)}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{locale === 'bn' ? 'রিসেট' : 'Reset'}</span>
            </Button>
          )}
          <ExportToolbar
            filenameBase={state.topic || 'seo-content-brief'}
            buildReport={buildReport}
            jsonPayload={() => state}
            onSave={user ? handleSave : undefined}
          />
        </div>
      </header>

      {/* Core Brief Card */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            {locale === 'bn' ? 'মূল ব্রিফ ও মেটাডেটা' : 'Core Brief & Metadata'}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={aiBusy !== null}
              onClick={() => void handleAiAssist('seo_keywords')}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {aiBusy === 'keywords'
                  ? locale === 'bn'
                    ? 'তৈরি হচ্ছে...'
                    : 'Drafting...'
                  : locale === 'bn'
                    ? 'এআই কিওয়ার্ড আইডিয়া'
                    : 'AI Keyword Ideas'}
              </span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={aiBusy !== null}
              onClick={() => void handleAiAssist('seo_brief')}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {aiBusy === 'brief'
                  ? locale === 'bn'
                    ? 'তৈরি হচ্ছে...'
                    : 'Drafting...'
                  : locale === 'bn'
                    ? 'এআই আউটলাইন ড্রাফট'
                    : 'AI Outline Draft'}
              </span>
            </Button>
          </div>
        </div>

        {aiStatus && (
          <p
            role="status"
            className={`text-xs px-3 py-2 rounded-lg border ${
              aiStatus.tone === 'ok'
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            {aiStatus.text}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#475569]">
              {locale === 'bn' ? 'বিষয় / পেজ টপিক' : 'Topic / Target Page'}
            </span>
            <input
              type="text"
              value={state.topic}
              onChange={(e) => updateField('topic', e.target.value)}
              placeholder={
                locale === 'bn'
                  ? 'যেমন: ওয়ার্ডপ্রেস স্পিড অপটিমাইজেশন গাইড'
                  : 'e.g. WordPress Speed Optimization Guide'
              }
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#475569]">
              {locale === 'bn' ? 'টার্গেট অডিয়েন্স' : 'Target Audience'}
            </span>
            <input
              type="text"
              value={state.audience}
              onChange={(e) => updateField('audience', e.target.value)}
              placeholder={
                locale === 'bn'
                  ? 'যেমন: বাংলাদেশের ছোট ই-কমার্স উদ্যোক্তা'
                  : 'e.g. Small WooCommerce store owners'
              }
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#475569]">
              {locale === 'bn' ? 'মূল কিওয়ার্ড' : 'Primary Keyword'}
            </span>
            <input
              type="text"
              value={state.primaryKeyword}
              onChange={(e) => updateField('primaryKeyword', e.target.value)}
              placeholder="wordpress speed optimization"
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#475569]">
              {locale === 'bn' ? 'URL স্লাগ' : 'URL Slug'}
            </span>
            <input
              type="text"
              value={state.urlSlug}
              onChange={(e) => updateField('urlSlug', e.target.value)}
              placeholder="/wordpress-speed-optimization-guide"
              className="w-full h-9 px-3 text-sm font-mono border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#475569]">
                {locale === 'bn' ? 'SEO টাইটেল ড্রাফট' : 'SEO Title Draft'}
              </span>
              <span
                className={`tabular-nums ${
                  titleLen >= 45 && titleLen <= 60
                    ? 'text-[#15803D]'
                    : titleLen > 60
                      ? 'text-[#B91C1C]'
                      : 'text-[#64748B]'
                }`}
              >
                {titleLen}/60
              </span>
            </div>
            <input
              type="text"
              value={state.seoTitle}
              onChange={(e) => updateField('seoTitle', e.target.value)}
              className="w-full h-9 px-3 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#475569]">
                {locale === 'bn' ? 'মেটা বিবরণ ড্রাফট' : 'Meta Description Draft'}
              </span>
              <span
                className={`tabular-nums ${
                  metaLen >= 120 && metaLen <= 160
                    ? 'text-[#15803D]'
                    : metaLen > 160
                      ? 'text-[#B91C1C]'
                      : 'text-[#64748B]'
                }`}
              >
                {metaLen}/160
              </span>
            </div>
            <textarea
              rows={2}
              value={state.metaDescription}
              onChange={(e) => updateField('metaDescription', e.target.value)}
              className="w-full p-2.5 text-sm border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#0F766E]"
            />
          </label>
        </div>
      </section>

      {/* Keyword Clusters */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              {locale === 'bn'
                ? 'কিওয়ার্ড গ্রুপ ও সার্চ ইন্টেন্ট'
                : 'Keyword Groups & Search Intent'}
            </h2>
            <p className="text-xs text-[#64748B]">
              {locale === 'bn'
                ? 'সার্চ ভলিউম/ডিফিকাল্টি অনুমান না করে ইন্টেন্ট ও টপিক অনুযায়ী সাজান।'
                : 'Manual qualitative planning — no fabricated search volume or ranking difficulty scores.'}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={addKeyword}>
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{locale === 'bn' ? 'কিওয়ার্ড যোগ' : 'Add keyword'}</span>
          </Button>
        </div>

        <div className="space-y-2.5">
          {state.keywords.map((kw) => (
            <div
              key={kw.id}
              className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
            >
              <input
                type="text"
                value={kw.keyword}
                onChange={(e) => updateKeyword(kw.id, { keyword: e.target.value })}
                placeholder={locale === 'bn' ? 'কিওয়ার্ড' : 'Keyword phrase'}
                className="md:col-span-3 h-8 px-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md"
              />
              <input
                type="text"
                value={kw.cluster}
                onChange={(e) => updateKeyword(kw.id, { cluster: e.target.value })}
                placeholder={locale === 'bn' ? 'ক্লাস্টার / গ্রুপ' : 'Topic cluster'}
                className="md:col-span-2 h-8 px-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md"
              />
              <select
                value={kw.intent}
                onChange={(e) =>
                  updateKeyword(kw.id, { intent: e.target.value as SearchIntent })
                }
                aria-label="Search intent"
                className="md:col-span-2 h-8 px-2 text-xs bg-white border border-[#E2E8F0] rounded-md"
              >
                <option value="informational">
                  {locale === 'bn' ? 'তথ্যমূলক' : 'Informational'}
                </option>
                <option value="commercial">
                  {locale === 'bn' ? 'বাণিজ্যিক' : 'Commercial'}
                </option>
                <option value="transactional">
                  {locale === 'bn' ? 'লেনদেনমূলক' : 'Transactional'}
                </option>
                <option value="navigational">
                  {locale === 'bn' ? 'নেভিগেশনাল' : 'Navigational'}
                </option>
              </select>
              <input
                type="text"
                value={kw.angle}
                onChange={(e) => updateKeyword(kw.id, { angle: e.target.value })}
                placeholder={locale === 'bn' ? 'কনটেন্ট অ্যাঙ্গেল / নোট' : 'Content angle / note'}
                className="md:col-span-4 h-8 px-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md"
              />
              <button
                type="button"
                onClick={() => removeKeyword(kw.id)}
                aria-label={locale === 'bn' ? 'কিওয়ার্ড মুছুন' : 'Remove keyword'}
                className="md:col-span-1 h-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Content Outline Builder */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            {locale === 'bn'
              ? 'কনটেন্ট আউটলাইন ও হেডিং কাঠামো (H1–H3)'
              : 'Content Outline & Heading Structure (H1–H3)'}
          </h2>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                void handleCopyText(
                  'outline',
                  state.outline
                    .map((s) => `${s.level}: ${s.heading}${s.notes ? `\n  - ${s.notes}` : ''}`)
                    .join('\n')
                )
              }
            >
              {copiedKey === 'outline' ? (
                <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {copiedKey === 'outline'
                  ? locale === 'bn'
                    ? 'কপি হয়েছে'
                    : 'Copied'
                  : copiedKey === 'outline:err'
                    ? locale === 'bn'
                      ? 'কপি ব্যর্থ'
                      : 'Copy failed'
                    : locale === 'bn'
                      ? 'আউটলাইন কপি'
                      : 'Copy outline'}
              </span>
            </Button>
            <Button variant="secondary" size="sm" onClick={addSection}>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{locale === 'bn' ? 'সেকশন যোগ' : 'Add heading'}</span>
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          {state.outline.map((sec) => (
            <div
              key={sec.id}
              className={`p-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] space-y-2 ${
                sec.level === 'H3' ? 'ml-6' : sec.level === 'H2' ? 'ml-3' : ''
              }`}
            >
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <select
                  value={sec.level}
                  onChange={(e) =>
                    updateSection(sec.id, { level: e.target.value as 'H1' | 'H2' | 'H3' })
                  }
                  aria-label="Heading level"
                  className="h-8 px-2 text-xs font-mono font-semibold bg-white border border-[#E2E8F0] rounded-md shrink-0"
                >
                  <option value="H1">H1</option>
                  <option value="H2">H2</option>
                  <option value="H3">H3</option>
                </select>
                <input
                  type="text"
                  value={sec.heading}
                  onChange={(e) => updateSection(sec.id, { heading: e.target.value })}
                  placeholder={locale === 'bn' ? 'হেডিং শিরোনাম' : 'Section heading'}
                  className="flex-1 min-w-[160px] h-8 px-2.5 text-sm bg-white border border-[#E2E8F0] rounded-md"
                />
                <input
                  type="text"
                  value={sec.targetKeyword}
                  onChange={(e) => updateSection(sec.id, { targetKeyword: e.target.value })}
                  placeholder={locale === 'bn' ? 'টার্গেট কিওয়ার্ড' : 'Target keyword'}
                  className="w-full sm:w-44 h-8 px-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md"
                />
                <button
                  type="button"
                  onClick={() => removeSection(sec.id)}
                  aria-label={locale === 'bn' ? 'সেকশন মুছুন' : 'Remove section'}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <textarea
                rows={2}
                value={sec.notes}
                onChange={(e) => updateSection(sec.id, { notes: e.target.value })}
                placeholder={
                  locale === 'bn'
                    ? 'মূল পয়েন্ট, উদাহরণ বা ইন্টারনাল লিংক নোট...'
                    : 'Key points to cover, proof notes, or internal link targets...'
                }
                className="w-full p-2 text-xs bg-white border border-[#E2E8F0] rounded-md"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Keyword Placement Checklist */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            {locale === 'bn'
              ? 'কিওয়ার্ড প্লেসমেন্ট চেকলিস্ট'
              : 'Keyword Placement Checklist'}
          </h2>
          <span className="text-xs font-medium text-[#0F766E] tabular-nums">
            {completedCount}/{PLACEMENT_CHECKS.length}
          </span>
        </div>

        <ul className="divide-y divide-[#F1F5F9]">
          {PLACEMENT_CHECKS.map((item) => {
            const checked = Boolean(state.checkedPlacements[item.id]);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => toggleCheck(item.id)}
                  className="w-full py-2.5 flex items-start gap-2.5 text-left text-sm text-[#334155] hover:text-[#0F172A] cursor-pointer"
                >
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <Square className="w-4 h-4 text-[#94A3B8] shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <span className={checked ? 'line-through text-[#64748B]' : ''}>
                    {locale === 'bn' ? item.bn : item.en}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
