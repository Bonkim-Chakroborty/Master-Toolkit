import type { ToolCategory, ToolDescriptor } from '../types/tools';
import type { LocalizedText } from '../types/i18n';

export const TOOL_CATEGORY_META: Record<
  ToolCategory,
  {
    id: ToolCategory;
    label: LocalizedText;
    shortLabel: LocalizedText;
    description: LocalizedText;
    accentColor: string;
  }
> = {
  web_dev: {
    id: 'web_dev',
    label: {
      en: 'Web Development Tools',
      bn: 'ওয়েব ডেভেলপমেন্ট টুলস',
    },
    shortLabel: {
      en: 'Web Dev',
      bn: 'ওয়েব ডেভ',
    },
    description: {
      en: 'Formatting, API inspection, responsive layout checks, and technical delivery helpers.',
      bn: 'কোড ফরম্যাটিং, এপিআই পরিদর্শন, রেসপন্সিভ লেআউট পরীক্ষা এবং কারিগরি ডেলিভারি সহায়ক।',
    },
    accentColor: '#1D4ED8',
  },
  marketing: {
    id: 'marketing',
    label: {
      en: 'Digital Marketing Tools',
      bn: 'ডিজিটাল মার্কেটিং টুলস',
    },
    shortLabel: {
      en: 'Marketing',
      bn: 'মার্কেটিং',
    },
    description: {
      en: 'SEO metadata audits, campaign UTM builders, content briefs, and channel planning templates.',
      bn: 'এসইও মেটাডেটা অডিট, ক্যাম্পেইন ইউটিএম বিল্ডার, কনটেন্ট ব্রিফ এবং চ্যানেল পরিকল্পনা টেমপ্লেট।',
    },
    accentColor: '#0F766E',
  },
  training: {
    id: 'training',
    label: {
      en: 'Basic Computer & Training Tools',
      bn: 'বেসিক কম্পিউটার ও ট্রেনিং টুলস',
    },
    shortLabel: {
      en: 'Training',
      bn: 'ট্রেনিং',
    },
    description: {
      en: 'Foundational typing drills, office productivity guides, shortcut references, and learner checklists.',
      bn: 'টাইপিং অনুশীলন, অফিস প্রোডাক্টিভিটি গাইড, শর্টকাট রেফারেন্স এবং শিক্ষার্থী চেকলিস্ট।',
    },
    accentColor: '#4338CA',
  },
};

export const TOOL_REGISTRY: readonly ToolDescriptor[] = [
  // Web Development Tools (6)
  {
    id: 'json-formatter',
    slug: 'json-formatter-validator',
    category: 'web_dev',
    phase: 2,
    phaseWeekLabel: { en: 'Phase 2 · Week 3', bn: 'ধাপ ২ · সপ্তাহ ৩' },
    status: 'active',
    viewId: 'json_formatter',
    name: { en: 'JSON Formatter & Validator', bn: 'JSON ফরম্যাটার ও ভ্যালিডেটর' },
    shortDescription: {
      en: 'Validate, pretty-print, minify, and inspect structured JSON payloads safely in the browser.',
      bn: 'ব্রাউজারেই নিরাপদে JSON ডেটা যাচাই, ফরম্যাট, মিনিফাই এবং পরিদর্শন করুন।',
    },
    detailedScope: {
      en: 'Will include syntax diagnostics with line numbers, collapsible tree preview, key sorting, and one-click export without transmitting payloads to external servers.',
      bn: 'লাইন নম্বরসহ সিনট্যাক্স ত্রুটি শনাক্তকরণ, কলাপসিবল ট্রি ভিউ, কি-সর্টিং এবং এক্সপোর্ট সুবিধা থাকবে।',
    },
    iconKey: 'braces',
    requiredPermission: 'tools:web_dev',
    minimumRole: 'team_member',
    keywords: ['json', 'format', 'validate', 'api', 'payload', 'developer', 'জেসন'],
    deliverables: [
      { en: 'Client-side parser with line-level error reporting', bn: 'লাইন-ভিত্তিক ত্রুটি রিপোর্টিংসহ পার্সার' },
      { en: 'Pretty-print and minify output toggle', bn: 'প্রিটি-প্রিন্ট ও মিনিফাই টগল' },
    ],
  },
  {
    id: 'meta-og-inspector',
    slug: 'meta-open-graph-builder',
    category: 'web_dev',
    phase: 2,
    phaseWeekLabel: { en: 'Phase 2 · Week 3', bn: 'ধাপ ২ · সপ্তাহ ৩' },
    status: 'active',
    viewId: 'seo_audit',
    name: { en: 'Page Audit & SEO Helpers', bn: 'পেজ অডিট ও এসইও হেল্পার' },
    shortDescription: {
      en: 'Audit pages, preview Meta/OpenGraph cards, run CRO and technical SEO checklists, and export client reports.',
      bn: 'পেজ অডিট, মেটা/ওপেন গ্রাফ প্রিভিউ, CRO ও টেকনিক্যাল এসইও চেকলিস্ট এবং ক্লায়েন্ট রিপোর্ট এক্সপোর্ট করুন।',
    },
    detailedScope: {
      en: 'Live Phase 2 workbench combining Page Audit, Meta title/description SERP preview, OpenGraph card preview, CRO checklist, technical SEO checks, and copy-ready HTML snippet generation.',
      bn: 'সক্রিয় ধাপ ২ ওয়ার্কবেঞ্চ যেখানে পেজ অডিট, মেটা/ওপেন গ্রাফ প্রিভিউ, CRO ও টেকনিক্যাল এসইও চেকলিস্ট এবং এক্সপোর্ট সুবিধা রয়েছে।',
    },
    iconKey: 'globe',
    requiredPermission: 'tools:web_dev',
    minimumRole: 'team_member',
    keywords: ['html', 'meta', 'og', 'open graph', 'seo', 'audit', 'cro', 'head', 'tags', 'এসইও', 'অডিট'],
    deliverables: [
      { en: 'Live Meta SERP & OpenGraph card previews', bn: 'লাইভ মেটা SERP ও ওপেন গ্রাফ প্রিভিউ' },
      { en: 'Weighted Page, CRO & Technical SEO checklists', bn: 'স্কোরিংসহ পেজ, CRO ও টেকনিক্যাল এসইও চেকলিস্ট' },
    ],
  },
  {
    id: 'woocommerce-helpers',
    slug: 'woocommerce-helpers',
    category: 'web_dev',
    phase: 2,
    phaseWeekLabel: { en: 'Phase 2 · Week 3–4', bn: 'ধাপ ২ · সপ্তাহ ৩–৪' },
    status: 'active',
    viewId: 'woocommerce',
    name: { en: 'WooCommerce Helpers', bn: 'WooCommerce হেল্পার' },
    shortDescription: {
      en: 'Format product import CSV catalogs, browse hooks and shortcodes, and track staging-to-live migrations.',
      bn: 'প্রোডাক্ট CSV ক্যাটালগ ফরম্যাট করুন, হুক ও শর্টকোড দেখুন এবং স্টেজিং-টু-লাইভ মাইগ্রেশন চেকলিস্ট ব্যবহার করুন।',
    },
    detailedScope: {
      en: 'Dedicated Phase 2 workbench for WooCommerce store builders with CSV schema validation, formula-safe exports, searchable action/filter hooks, shortcode examples, and deployment QA checklists.',
      bn: 'WooCommerce ডেভেলপারদের জন্য CSV ভ্যালিডেশন, নিরাপদ এক্সপোর্ট, হুক ও শর্টকোড রেফারেন্স এবং ডিপ্লয়মেন্ট চেকলিস্ট।',
    },
    iconKey: 'shoppingBag',
    requiredPermission: 'tools:web_dev',
    minimumRole: 'team_member',
    keywords: ['woocommerce', 'wordpress', 'csv', 'catalog', 'hooks', 'shortcode', 'staging', 'উকমার্স'],
    deliverables: [
      { en: 'Product CSV formatter with validation & export', bn: 'ভ্যালিডেশন ও এক্সপোর্টসহ প্রোডাক্ট CSV ফরম্যাটার' },
      { en: 'Hooks, shortcodes & staging-to-live checklist', bn: 'হুক, শর্টকোড ও স্টেজিং-টু-লাইভ চেকলিস্ট' },
    ],
  },
  {
    id: 'responsive-breakpoint-checker',
    slug: 'responsive-layout-checker',
    category: 'web_dev',
    phase: 2,
    phaseWeekLabel: { en: 'Phase 2 · Week 4', bn: 'ধাপ ২ · সপ্তাহ ৪' },
    status: 'active',
    viewId: 'breakpoint_lab',
    name: { en: 'Responsive Grid & Breakpoint Lab', bn: 'রেসপন্সিভ গ্রিড ও ব্রেকপয়েন্ট ল্যাব' },
    shortDescription: {
      en: 'Calculate CSS grid columns, fluid type clamps, and spacing tokens across viewports.',
      bn: 'বিভিন্ন স্ক্রিন সাইজের জন্য CSS গ্রিড কলাম, ফ্লুইড টাইপ এবং স্পেসিং টোকেন হিসাব করুন।',
    },
    detailedScope: {
      en: 'Interactive layout calculator tailored to Tailwind v4 breakpoints with copyable CSS clamp() and grid utility formulas.',
      bn: 'Tailwind v4 ব্রেকপয়েন্ট অনুযায়ী ইন্টারেক্টিভ গ্রিড ক্যালকুলেটর ও CSS clamp() আউটপুট।',
    },
    iconKey: 'layout',
    requiredPermission: 'tools:web_dev',
    minimumRole: 'team_member',
    keywords: ['css', 'responsive', 'grid', 'tailwind', 'breakpoint', 'clamp'],
    deliverables: [
      { en: 'Viewport-scaled clamp() generator', bn: 'ভিউপোর্ট স্কেলড clamp() জেনারেটর' },
      { en: 'Tailwind spacing & container reference', bn: 'Tailwind স্পেসিং ও কন্টেইনার রেফারেন্স' },
    ],
  },
  {
    id: 'api-route-blueprint',
    slug: 'api-endpoint-blueprint',
    category: 'web_dev',
    phase: 1,
    phaseWeekLabel: { en: 'Phase 1 · Week 2', bn: 'ধাপ ১ · সপ্তাহ ২' },
    status: 'active',
    viewId: 'api_registry',
    name: { en: 'API Contract Registry', bn: 'এপিআই কন্ট্রাক্ট রেজিস্ট্রি' },
    shortDescription: {
      en: 'Searchable reference for every server-side /api/* endpoint, auth guard, validation schema, and rate limit.',
      bn: 'প্রতিটি সার্ভার-সাইড /api/* এন্ডপয়েন্ট, অথ গার্ড, ভ্যালিডেশন স্কিমা এবং রেট লিমিটের সার্চযোগ্য রেফারেন্স।',
    },
    detailedScope: {
      en: 'Dedicated workbench synced directly with our Express API routes covering system health, auth role verification, workspace members, protected AI generation, and read-only SQL migration previews.',
      bn: 'Express API রুটের সাথে সরাসরি যুক্ত ওয়ার্কবেঞ্চ যেখানে হেলথ, অথ, ওয়ার্কস্পেস সদস্য, এআই জেনারেশন এবং SQL প্রিভিউ এন্ডপয়েন্ট নথিভুক্ত আছে।',
    },
    iconKey: 'code',
    requiredPermission: 'tools:web_dev',
    minimumRole: 'team_member',
    keywords: ['api', 'rest', 'express', 'schema', 'zod', 'backend', 'endpoint'],
    deliverables: [
      { en: 'Live /api/health, /api/tools, /api/roles endpoints', bn: 'লাইভ /api/health, /api/tools, /api/roles এন্ডপয়েন্ট' },
      { en: 'Zero secret exposure boundary check', bn: 'সিক্রেট সুরক্ষা বাউন্ডারি যাচাই' },
    ],
  },
  {
    id: 'performance-checklist',
    slug: 'web-vitals-checklist',
    category: 'web_dev',
    phase: 3,
    phaseWeekLabel: { en: 'Phase 3 · Week 5', bn: 'ধাপ ৩ · সপ্তাহ ৫' },
    status: 'active',
    viewId: 'web_vitals',
    name: { en: 'Launch & Web Vitals Audit', bn: 'লঞ্চ ও ওয়েব ভাইটালস অডিট' },
    shortDescription: {
      en: 'Pre-deployment engineering checklist covering accessibility, SEO, caching, and Core Web Vitals.',
      bn: 'ডিপ্লয়মেন্টের আগে অ্যাক্সেসিবিলিটি, এসইও, ক্যাশিং এবং পারফরম্যান্স চেকলিস্ট।',
    },
    detailedScope: {
      en: 'Structured release sign-off workflow persisting audit passes per workspace project once Supabase PostgreSQL is connected.',
      bn: 'Supabase PostgreSQL সংযুক্ত হলে প্রজেক্ট-ভিত্তিক রিলিজ সাইন-অফ সংরক্ষণের ব্যবস্থা।',
    },
    iconKey: 'gauge',
    requiredPermission: 'tools:web_dev',
    minimumRole: 'admin_trainer',
    keywords: ['performance', 'vitals', 'lighthouse', 'accessibility', 'launch', 'audit'],
    deliverables: [
      { en: 'Categorized engineering QA checklist', bn: 'বিভাগ-ভিত্তিক ইঞ্জিনিয়ারিং QA চেকলিস্ট' },
      { en: 'Printable sign-off summary', bn: 'প্রিন্ট-উপযোগী সাইন-অফ সারসংক্ষেপ' },
    ],
  },

  // Digital Marketing Tools (6)
  {
    id: 'utm-campaign-builder',
    slug: 'utm-campaign-builder',
    category: 'marketing',
    phase: 2,
    phaseWeekLabel: { en: 'Phase 2 · Week 3', bn: 'ধাপ ২ · সপ্তাহ ৩' },
    status: 'active',
    viewId: 'utm_builder',
    name: { en: 'Campaign UTM Builder', bn: 'ক্যাম্পেইন UTM বিল্ডার' },
    shortDescription: {
      en: 'Compose standardized tracking URLs for paid social, search, email, and partner campaigns.',
      bn: 'পেইড সোশ্যাল, সার্চ, ইমেইল ও পার্টনার ক্যাম্পেইনের জন্য স্ট্যান্ডার্ড ট্র্যাকিং URL তৈরি করুন।',
    },
    detailedScope: {
      en: 'Enforces lowercase slug hygiene, validates HTTPS base URLs, and saves campaign naming templates for teams.',
      bn: 'ছোট হাতের স্লাগ নিয়ম মেনে চলে, HTTPS URL যাচাই করে এবং ক্যাম্পেইন টেমপ্লেট সংরক্ষণ করে।',
    },
    iconKey: 'trending',
    requiredPermission: 'tools:marketing',
    minimumRole: 'team_member',
    keywords: ['utm', 'campaign', 'tracking', 'analytics', 'marketing', 'url', 'মার্কেটিং'],
    deliverables: [
      { en: 'Validated utm_source, medium, campaign generator', bn: 'যাচাইকৃত UTM প্যারামিটার জেনারেটর' },
      { en: 'CSV export for campaign sheets', bn: 'ক্যাম্পেইন শিটের জন্য CSV এক্সপোর্ট' },
    ],
  },
  {
    id: 'seo-keyword-planner',
    slug: 'seo-brief-keyword-planner',
    category: 'marketing',
    phase: 2,
    phaseWeekLabel: { en: 'Phase 2 · Week 3', bn: 'ধাপ ২ · সপ্তাহ ৩' },
    status: 'active',
    viewId: 'seo_brief',
    name: { en: 'SEO Brief & Keyword Planner', bn: 'এসইও ব্রিফ ও কিওয়ার্ড প্ল্যানার' },
    shortDescription: {
      en: 'Group target keywords by search intent, draft SEO titles/meta, build H1–H3 content outlines, and export client briefs.',
      bn: 'সার্চ ইন্টেন্ট অনুযায়ী কিওয়ার্ড সাজান, এসইও টাইটেল/মেটা লিখুন, H1–H3 আউটলাইন তৈরি করুন এবং ব্রিফ এক্সপোর্ট করুন।',
    },
    detailedScope: {
      en: 'Dedicated planning workbench with keyword clusters, intent mapping, topic outline builder, placement checklist, local persistence, export tools, and optional AI idea drafting (no fabricated search volume metrics).',
      bn: 'কিওয়ার্ড ক্লাস্টার, ইন্টেন্ট ম্যাপিং, আউটলাইন বিল্ডার, প্লেসমেন্ট চেকলিস্ট, লোকাল সংরক্ষণ ও এক্সপোর্টসহ পূর্ণাঙ্গ প্ল্যানিং ওয়ার্কবেঞ্চ।',
    },
    iconKey: 'search',
    requiredPermission: 'tools:marketing',
    minimumRole: 'team_member',
    keywords: ['seo', 'keyword', 'content', 'brief', 'outline', 'intent', 'cluster', 'এসইও', 'কিওয়ার্ড'],
    deliverables: [
      { en: 'Keyword intent clustering & topic outline builder', bn: 'কিওয়ার্ড ইন্টেন্ট ক্লাস্টারিং ও আউটলাইন বিল্ডার' },
      { en: 'Client content brief DOCX / CSV / JSON / TXT export', bn: 'DOCX / CSV / JSON / TXT কনটেন্ট ব্রিফ এক্সপোর্ট' },
    ],
  },
  {
    id: 'ad-copy-matrix',
    slug: 'ai-story-ad-copy-generator',
    category: 'marketing',
    phase: 2,
    phaseWeekLabel: { en: 'Phase 2 · Week 3–4', bn: 'ধাপ ২ · সপ্তাহ ৩–৪' },
    status: 'active',
    viewId: 'ai_copy',
    name: { en: 'AI Story & Ad Copy Generator', bn: 'এআই স্টোরি ও অ্যাড কপি জেনারেটর' },
    shortDescription: {
      en: 'Generate marketing hooks, Facebook ad copy, CTAs, Reels/Shorts scripts, and visual prompts via server-side AI.',
      bn: 'সার্ভার-সাইড এআই দিয়ে মার্কেটিং হুক, ফেসবুক অ্যাড কপি, CTA, রিলস/শর্টস স্ক্রিপ্ট ও ভিজ্যুয়াল প্রম্পট তৈরি করুন।',
    },
    detailedScope: {
      en: 'Protected server-side Gemini adapter requiring signed-in team_member+ access. Supports English and Bangla generation with strict validation and export.',
      bn: 'সাইন-ইন করা team_member+ ব্যবহারকারীদের জন্য সুরক্ষিত সার্ভার-সাইড এআই জেনারেটর। ইংরেজি ও বাংলা সমর্থনসহ।',
    },
    iconKey: 'sparkles',
    requiredPermission: 'tools:marketing',
    minimumRole: 'team_member',
    keywords: ['ai', 'story', 'ads', 'copy', 'hook', 'facebook', 'cta', 'reels', 'shorts', 'prompt', 'এআই', 'কপি'],
    deliverables: [
      { en: '5 AI modes: hooks, FB ads, CTAs, scripts, prompts', bn: '৫টি এআই মোড: হুক, ফেসবুক অ্যাড, CTA, স্ক্রিপ্ট ও প্রম্পট' },
      { en: 'Verified server-side auth & honest error states', bn: 'যাচাইকৃত সার্ভার অথ ও স্পষ্ট এরর মেসেজ' },
    ],
  },
  {
    id: 'export-report-center',
    slug: 'export-report-center',
    category: 'marketing',
    phase: 2,
    phaseWeekLabel: { en: 'Phase 2 · Week 4', bn: 'ধাপ ২ · সপ্তাহ ৪' },
    status: 'active',
    viewId: 'exports',
    name: { en: 'Export & Client Report Center', bn: 'এক্সপোর্ট ও ক্লায়েন্ট রিপোর্ট সেন্টার' },
    shortDescription: {
      en: 'Export workspace outputs to CSV, JSON, TXT, native DOCX documents, and client-ready audit reports.',
      bn: 'ওয়ার্কস্পেসের আউটপুট CSV, JSON, TXT, নেটিভ DOCX এবং ক্লায়েন্ট-রেডি অডিট রিপোর্টে এক্সপোর্ট করুন।',
    },
    detailedScope: {
      en: 'Unified Phase 2 export engine with formula-safe CSV cells, UTF-8 Bangla Excel compatibility, structured DOCX reports, and optional Supabase artifact library.',
      bn: 'ফর্মুলা-নিরাপদ CSV, বাংলা এক্সেল সমর্থিত UTF-8 BOM, স্ট্রাকচার্ড DOCX এবং ক্লাউড আর্টিফ্যাক্ট লাইব্রেরি।',
    },
    iconKey: 'download',
    requiredPermission: 'tools:marketing',
    minimumRole: 'team_member',
    keywords: ['export', 'csv', 'json', 'txt', 'docx', 'report', 'client', 'এক্সপোর্ট', 'রিপোর্ট'],
    deliverables: [
      { en: 'CSV, JSON, TXT & DOCX report generation', bn: 'CSV, JSON, TXT ও DOCX রিপোর্ট তৈরি' },
      { en: 'Saved workspace artifacts loader (Supabase)', bn: 'সংরক্ষিত ওয়ার্কস্পেস আর্টিফ্যাক্ট লোডার' },
    ],
  },
  {
    id: 'email-subject-lab',
    slug: 'email-sequence-planner',
    category: 'marketing',
    phase: 3,
    phaseWeekLabel: { en: 'Phase 3 · Week 5', bn: 'ধাপ ৩ · সপ্তাহ ৫' },
    status: 'active',
    viewId: 'email_sequence',
    name: { en: 'Email Sequence Planner', bn: 'ইমেইল সিকোয়েন্স প্ল্যানার' },
    shortDescription: {
      en: 'Map onboarding, newsletter, and follow-up cadences with subject line length checks.',
      bn: 'অনবোর্ডিং, নিউজলেটার ও ফলো-আপ ইমেইল সময়সূচি এবং সাবজেক্ট লাইন দৈর্ঘ্য যাচাই করুন।',
    },
    detailedScope: {
      en: 'Organizes send windows, audience segments, and plain-text preview checks prior to export.',
      bn: 'সেন্ড টাইম, অডিয়েন্স সেগমেন্ট এবং প্লেইন-টেক্সট প্রিভিউ যাচাই করার ব্যবস্থা।',
    },
    iconKey: 'mail',
    requiredPermission: 'tools:marketing',
    minimumRole: 'team_member',
    keywords: ['email', 'newsletter', 'sequence', 'subject', 'crm'],
    deliverables: [
      { en: 'Multi-step cadence schedule table', bn: 'বহু-ধাপ ইমেইল সময়সূচি টেবিল' },
      { en: 'Preview text & spam-word hygiene tips', bn: 'প্রিভিউ টেক্সট ও স্প্যাম-শব্দ সতর্কতা' },
    ],
  },
  {
    id: 'campaign-kpi-sheet',
    slug: 'marketing-roi-calculator',
    category: 'marketing',
    phase: 3,
    phaseWeekLabel: { en: 'Phase 3 · Week 5', bn: 'ধাপ ৩ · সপ্তাহ ৫' },
    status: 'active',
    viewId: 'roas_calc',
    name: { en: 'ROAS & Funnel Calculator', bn: 'ROAS ও ফানেল ক্যালকুলেটর' },
    shortDescription: {
      en: 'Compute real CTR, CPC, CPA, conversion rate, and break-even ROAS from your own inputs.',
      bn: 'আপনার নিজস্ব ডেটা থেকে CTR, CPC, CPA, কনভার্সন রেট ও ব্রেক-ইভেন ROAS হিসাব করুন।',
    },
    detailedScope: {
      en: 'Deterministic formula sheet using user-supplied ad spend and conversion numbers—zero fabricated benchmarks.',
      bn: 'ব্যবহারকারীর দেওয়া প্রকৃত বাজেট ও কনভার্সন সংখ্যা থেকে নির্ভরযোগ্য হিসাব।',
    },
    iconKey: 'barChart',
    requiredPermission: 'tools:marketing',
    minimumRole: 'admin_trainer',
    keywords: ['roas', 'roi', 'cpa', 'ctr', 'cpc', 'calculator', 'funnel'],
    deliverables: [
      { en: 'Interactive funnel math formulas', bn: 'ইন্টারেক্টিভ ফানেল ক্যালকুলেশন ফর্মুলা' },
      { en: 'Shareable calculation summary export', bn: 'শেয়ার-উপযোগী হিসাবের সারসংক্ষেপ' },
    ],
  },

  // Basic Computer & Training Tools (5)
  {
    id: 'shortcut-reference',
    slug: 'keyboard-shortcut-guide',
    category: 'training',
    phase: 1,
    phaseWeekLabel: { en: 'Phase 1 · Week 2', bn: 'ধাপ ১ · সপ্তাহ ২' },
    status: 'active',
    viewId: 'shortcut_handbook',
    name: { en: 'Keyboard Shortcut Handbook', bn: 'কীবোর্ড শর্টকাট হ্যান্ডবুক' },
    shortDescription: {
      en: 'Searchable bilingual handbook covering Windows, macOS, browser, office, and workspace shortcuts.',
      bn: 'উইন্ডোজ, ম্যাকওএস, ব্রাউজার, অফিস ও ওয়ার্কস্পেসের দ্বিভাষিক সার্চযোগ্য শর্টকাট তালিকা।',
    },
    detailedScope: {
      en: 'Interactive training-track handbook with category filters, instant search, copyable key combinations, and clear bilingual explanations.',
      bn: 'ক্যাটাগরি ফিল্টার, দ্রুত সার্চ, কপি সুবিধা এবং দ্বিভাষিক ব্যাখ্যাসহ ইন্টারঅ্যাক্টিভ শর্টকাট হ্যান্ডবুক।',
    },
    iconKey: 'keyboard',
    requiredPermission: 'tools:training',
    minimumRole: 'student_viewer',
    keywords: ['keyboard', 'shortcut', 'windows', 'mac', 'training', 'computer', 'শর্টকাট'],
    deliverables: [
      { en: 'OS & workspace shortcut reference table', bn: 'ওএস ও ওয়ার্কস্পেস শর্টকাট টেবিল' },
      { en: 'Global Command Palette (Ctrl/Cmd + K)', bn: 'গ্লোবাল কমান্ড প্যালেট (Ctrl/Cmd + K)' },
    ],
  },
  {
    id: 'typing-practice-lab',
    slug: 'bilingual-typing-lab',
    category: 'training',
    phase: 2,
    phaseWeekLabel: { en: 'Phase 2 · Week 4', bn: 'ধাপ ২ · সপ্তাহ ৪' },
    status: 'active',
    viewId: 'typing_lab',
    name: { en: 'Bilingual Typing Practice Lab', bn: 'দ্বিভাষিক টাইপিং অনুশীলন ল্যাব' },
    shortDescription: {
      en: 'Measure WPM speed and accuracy with graded English and Bangla practice passages.',
      bn: 'ইংরেজি ও বাংলা অনুশীলন অনুচ্ছেদের মাধ্যমে টাইপিং গতি (WPM) ও নির্ভুলতা মাপুন।',
    },
    detailedScope: {
      en: 'Tracks live keystroke accuracy, words per minute, and historical improvement logs once Supabase persistence is enabled.',
      bn: 'লাইভ নির্ভুলতা, প্রতি মিনিটে শব্দসংখ্যা এবং অগ্রগতির ইতিহাস সংরক্ষণ করবে।',
    },
    iconKey: 'fileText',
    requiredPermission: 'tools:training',
    minimumRole: 'student_viewer',
    keywords: ['typing', 'wpm', 'bangla', 'english', 'practice', 'student', 'টাইপিং'],
    deliverables: [
      { en: 'Timer-based EN/BN typing exercises', bn: 'সময়ভিত্তিক EN/BN টাইপিং অনুশীলন' },
      { en: 'Accuracy & error heatmap breakdown', bn: 'নির্ভুলতা ও ত্রুটি বিশ্লেষণ' },
    ],
  },
  {
    id: 'office-formula-guide',
    slug: 'spreadsheet-formula-guide',
    category: 'training',
    phase: 2,
    phaseWeekLabel: { en: 'Phase 2 · Week 4', bn: 'ধাপ ২ · সপ্তাহ ৪' },
    status: 'active',
    viewId: 'formula_studio',
    name: { en: 'Spreadsheet Formula Studio', bn: 'স্প্রেডশিট ফর্মুলা স্টুডিও' },
    shortDescription: {
      en: 'Interactive beginner guide for Excel and Google Sheets essentials like SUM, IF, and XLOOKUP.',
      bn: 'Excel ও Google Sheets-এর জরুরি ফর্মুলা (SUM, IF, XLOOKUP) শেখার ইন্টারঅ্যাক্টিভ গাইড।',
    },
    detailedScope: {
      en: 'Walks trainees through practical syntax, common error fixes (#REF!, #N/A, #VALUE!), and clean copyable examples.',
      bn: 'প্রয়োজনীয় সিনট্যাক্স, সাধারণ ত্রুটি সমাধান এবং কপি-রেডি উদাহরণসহ প্রশিক্ষণ গাইড।',
    },
    iconKey: 'presentation',
    requiredPermission: 'tools:training',
    minimumRole: 'student_viewer',
    keywords: ['excel', 'sheets', 'formula', 'spreadsheet', 'office', 'training'],
    deliverables: [
      { en: 'Formula syntax breakdown cards', bn: 'ফর্মুলা সিনট্যাক্স বিশ্লেষণ কার্ড' },
      { en: 'Troubleshooting guide for formula errors', bn: 'ত্রুটি সমাধান নির্দেশিকা' },
    ],
  },
  {
    id: 'digital-literacy-checklist',
    slug: 'computer-fundamentals-syllabus',
    category: 'training',
    phase: 3,
    phaseWeekLabel: { en: 'Phase 3 · Week 5', bn: 'ধাপ ৩ · সপ্তাহ ৫' },
    status: 'active',
    viewId: 'fundamentals_syllabus',
    name: { en: 'Computer Fundamentals Syllabus', bn: 'কম্পিউটার ফান্ডামেন্টালস সিলেবাস' },
    shortDescription: {
      en: 'Structured beginner curriculum for files, cloud storage, email etiquette, and online safety.',
      bn: 'ফাইল ম্যানেজমেন্ট, ক্লাউড স্টোরেজ, ইমেইল শিষ্টাচার এবং অনলাইন নিরাপত্তার সিলেবাস।',
    },
    detailedScope: {
      en: 'Allows Admin / Trainers to assign weekly lessons and verify student completion across cohorts.',
      bn: 'প্রশিক্ষকদের জন্য সাপ্তাহিক পাঠ নির্ধারণ এবং শিক্ষার্থীদের অগ্রগতি যাচাইয়ের সুবিধা।',
    },
    iconKey: 'bookOpen',
    requiredPermission: 'tools:training',
    minimumRole: 'student_viewer',
    keywords: ['syllabus', 'computer', 'safety', 'email', 'curriculum', 'lesson'],
    deliverables: [
      { en: 'Module-by-module learner progression tracker', bn: 'মডিউল-ভিত্তিক শিক্ষার্থী অগ্রগতি ট্র্যাকার' },
      { en: 'Trainer review sign-off workflow', bn: 'প্রশিক্ষক পর্যালোচনা ওয়ার্কফ্লো' },
    ],
  },
  {
    id: 'cohort-assessment-builder',
    slug: 'training-quiz-builder',
    category: 'training',
    phase: 3,
    phaseWeekLabel: { en: 'Phase 3 · Week 6', bn: 'ধাপ ৩ · সপ্তাহ ৬' },
    status: 'active',
    viewId: 'quiz_builder',
    name: { en: 'Trainer Quiz & Rubric Builder', bn: 'প্রশিক্ষক কুইজ ও রুব্রিক বিল্ডার' },
    shortDescription: {
      en: 'Author practical quizzes, grading rubrics, and printable completion checklists for cohorts.',
      bn: 'ব্যাচের জন্য প্র্যাকটিক্যাল কুইজ, গ্রেডিং রুব্রিক এবং প্রিন্ট-উপযোগী চেকলিস্ট তৈরি করুন।',
    },
    detailedScope: {
      en: 'Restricted to Admin / Trainer and Super Admin roles to preserve assessment integrity and rubric versioning.',
      bn: 'মূল্যায়নের নির্ভুলতা বজায় রাখতে শুধু অ্যাডমিন/প্রশিক্ষক ও সুপার অ্যাডমিনের জন্য সংরক্ষিত।',
    },
    iconKey: 'graduationCap',
    requiredPermission: 'courses:manage',
    minimumRole: 'admin_trainer',
    keywords: ['quiz', 'rubric', 'assessment', 'trainer', 'course', 'exam'],
    deliverables: [
      { en: 'Question bank schema with role gating', bn: 'রোল-ভিত্তিক প্রশ্নব্যাংক স্কিমা' },
      { en: 'Scoring rubric template export', bn: 'স্কোরিং রুব্রিক টেমপ্লেট এক্সপোর্ট' },
    ],
  },
];

export const TOOL_CATEGORIES_ORDER: readonly ToolCategory[] = [
  'web_dev',
  'marketing',
  'training',
] as const;
