import type { LocalizedText } from '../types/i18n';

export interface RoadmapMilestone {
  id: string;
  title: LocalizedText;
  status: 'completed' | 'in_progress' | 'scheduled';
}

export interface RoadmapPhase {
  phaseNumber: 1 | 2 | 3;
  weekRange: LocalizedText;
  title: LocalizedText;
  summary: LocalizedText;
  status: 'active' | 'scheduled';
  milestones: RoadmapMilestone[];
}

export const APPROVED_ROADMAP: readonly RoadmapPhase[] = [
  {
    phaseNumber: 1,
    weekRange: { en: 'Week 1–2', bn: 'সপ্তাহ ১–২' },
    title: { en: 'Phase 1 — Foundation', bn: 'ধাপ ১ — ফাউন্ডেশন' },
    summary: {
      en: 'Application shell, bilingual UI system, RBAC permission matrix, modular tool registry, backend API boundary, and Supabase PostgreSQL schema blueprint.',
      bn: 'অ্যাপ্লিকেশন শেল, দ্বিভাষিক ইউআই, RBAC পারমিশন ম্যাট্রিক্স, মডুলার টুল রেজিস্ট্রি, ব্যাকএন্ড এপিআই এবং Supabase PostgreSQL স্কিমা।',
    },
    status: 'active',
    milestones: [
      {
        id: 'p1-shell',
        title: {
          en: 'Responsive SaaS dashboard shell, sidebar, and top navigation bar',
          bn: 'রেসপন্সিভ ড্যাশবোর্ড শেল, সাইডবার এবং টপ নেভিগেশন বার',
        },
        status: 'completed',
      },
      {
        id: 'p1-registry',
        title: {
          en: 'Modular tool registry with instant search, filtering, and pin persistence',
          bn: 'সার্চ, ফিল্টার ও পিন সংরক্ষণসহ মডুলার টুল রেজিস্ট্রি',
        },
        status: 'completed',
      },
      {
        id: 'p1-i18n',
        title: {
          en: 'Full English & Bangla (বাংলা) localization with persistent selection',
          bn: 'ইংরেজি ও বাংলা দ্বিভাষিক ইন্টারফেস এবং ভাষা সংরক্ষণ',
        },
        status: 'completed',
      },
      {
        id: 'p1-rbac',
        title: {
          en: '4-role RBAC permission matrix & interactive access preview',
          bn: '৪টি ভূমিকার RBAC পারমিশন ম্যাট্রিক্স ও অ্যাক্সেস প্রিভিউ',
        },
        status: 'completed',
      },
      {
        id: 'p1-supabase',
        title: {
          en: 'Supabase PostgreSQL migration SQL, RLS policies, and typed client adapter',
          bn: 'Supabase PostgreSQL মাইগ্রেশন SQL, RLS নীতি ও টাইপড ক্লায়েন্ট',
        },
        status: 'completed',
      },
      {
        id: 'p1-env',
        title: {
          en: 'Supabase PostgreSQL & Auth live verification (requires environment variables)',
          bn: 'Supabase PostgreSQL ও Auth লাইভ যাচাই (এনভায়রনমেন্ট ভেরিয়েবল প্রয়োজন)',
        },
        status: 'in_progress',
      },
    ],
  },
  {
    phaseNumber: 2,
    weekRange: { en: 'Week 3–4', bn: 'সপ্তাহ ৩–৪' },
    title: { en: 'Phase 2 — Core Tool Modules', bn: 'ধাপ ২ — মূল টুল মডিউল' },
    summary: {
      en: 'Deliver AI Story & Ad Copy Generator, Page Audit & SEO Helpers, WooCommerce Helpers, and the unified Export Engine.',
      bn: 'এআই স্টোরি ও অ্যাড কপি জেনারেটর, পেজ অডিট ও এসইও হেল্পার, WooCommerce হেল্পার এবং ইউনিফাইড এক্সপোর্ট ইঞ্জিন নির্মাণ।',
    },
    status: 'active',
    milestones: [
      {
        id: 'p2-ai',
        title: {
          en: 'AI Story & Ad Copy Generator (8 modes including SEO & email sequences via server-side Gemini)',
          bn: 'এআই স্টোরি ও অ্যাড কপি জেনারেটর (এসইও ও ইমেইল সিকোয়েন্সসহ ৮টি মোড)',
        },
        status: 'completed',
      },
      {
        id: 'p2-seo',
        title: {
          en: 'Page Audit, SEO Brief & Keyword Planner (Meta/OG preview, intent clustering, checklists)',
          bn: 'পেজ অডিট, এসইও ব্রিফ ও কিওয়ার্ড প্ল্যানার (মেটা/ওজি প্রিভিউ, ইন্টেন্ট ক্লাস্টার, চেকলিস্ট)',
        },
        status: 'completed',
      },
      {
        id: 'p2-woo',
        title: {
          en: 'WooCommerce Helpers (multiline CSV formatter, hooks, shortcodes, migration checklist)',
          bn: 'WooCommerce হেল্পার (মাল্টিলাইন CSV, হুক, শর্টকোড, মাইগ্রেশন চেকলিস্ট)',
        },
        status: 'completed',
      },
      {
        id: 'p2-export',
        title: {
          en: 'Export Engine (multi-column CSV, JSON, TXT, DOCX & artifact reopening)',
          bn: 'এক্সপোর্ট ইঞ্জিন (মাল্টি-কলাম CSV, JSON, TXT, DOCX ও আর্টিফ্যাক্ট পুনরায় খোলা)',
        },
        status: 'completed',
      },
    ],
  },
  {
    phaseNumber: 3,
    weekRange: { en: 'Week 5–6', bn: 'সপ্তাহ ৫–৬' },
    title: { en: 'Phase 3 — Training, Analytics & Production Launch', bn: 'ধাপ ৩ — ট্রেনিং, অ্যানালিটিক্স ও লঞ্চ' },
    summary: {
      en: 'All 17 interactive tool workbenches implemented. Remaining live steps require Supabase env vars, GEMINI_API_KEY, and production deployment.',
      bn: '১৭টি ইন্টারঅ্যাক্টিভ টুল ওয়ার্কবেঞ্চ সম্পন্ন। অবশিষ্ট লাইভ ধাপগুলোর জন্য Supabase, GEMINI_API_KEY ও প্রোডাকশন ডিপ্লয়মেন্ট প্রয়োজন।',
    },
    status: 'active',
    milestones: [
      {
        id: 'p3-tools',
        title: {
          en: 'Web Vitals Audit, Email Sequence Planner, ROAS Calculator, Syllabus & Quiz Builder',
          bn: 'ওয়েব ভাইটালস অডিট, ইমেইল প্ল্যানার, ROAS ক্যালকুলেটর, সিলেবাস ও কুইজ বিল্ডার',
        },
        status: 'completed',
      },
      {
        id: 'p3-audit',
        title: {
          en: 'Live Supabase Auth sessions, role provisioning SQL, and workspace audit trail verification',
          bn: 'লাইভ Supabase Auth সেশন, রোল প্রোভিশনিং SQL ও অডিট ট্রেইল যাচাই',
        },
        status: 'in_progress',
      },
      {
        id: 'p3-qa',
        title: {
          en: 'Production environment secrets, GitHub sync, and Vercel deployment verification',
          bn: 'প্রোডাকশন এনভায়রনমেন্ট সিক্রেট, GitHub সিঙ্ক ও Vercel ডিপ্লয়মেন্ট যাচাই',
        },
        status: 'scheduled',
      },
    ],
  },
];
