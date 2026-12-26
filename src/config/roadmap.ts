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
          en: 'Live Supabase PostgreSQL & Auth connected, verified, and RLS-hardened',
          bn: 'লাইভ Supabase PostgreSQL ও Auth সংযুক্ত, যাচাইকৃত ও RLS-সুরক্ষিত',
        },
        status: 'completed',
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
          en: 'AI Story & Ad Copy Generator (hooks, FB ads, CTAs, Reels scripts, visual prompts)',
          bn: 'এআই স্টোরি ও অ্যাড কপি জেনারেটর (হুক, ফেসবুক অ্যাড, CTA, স্ক্রিপ্ট, ভিজ্যুয়াল প্রম্পট)',
        },
        status: 'in_progress',
      },
      {
        id: 'p2-seo',
        title: {
          en: 'Page Audit & SEO Helpers (Meta/OG preview, CRO & Technical SEO checklists)',
          bn: 'পেজ অডিট ও এসইও হেল্পার (মেটা/ওজি প্রিভিউ, CRO ও টেকনিক্যাল এসইও চেকলিস্ট)',
        },
        status: 'in_progress',
      },
      {
        id: 'p2-woo',
        title: {
          en: 'WooCommerce Helpers (Product CSV formatter, hooks, shortcodes, migration checklist)',
          bn: 'WooCommerce হেল্পার (প্রোডাক্ট CSV, হুক, শর্টকোড, মাইগ্রেশন চেকলিস্ট)',
        },
        status: 'in_progress',
      },
      {
        id: 'p2-export',
        title: {
          en: 'Export Engine (CSV, JSON, TXT, DOCX & Client Audit Reports)',
          bn: 'এক্সপোর্ট ইঞ্জিন (CSV, JSON, TXT, DOCX ও ক্লায়েন্ট অডিট রিপোর্ট)',
        },
        status: 'in_progress',
      },
    ],
  },
  {
    phaseNumber: 3,
    weekRange: { en: 'Week 5–6', bn: 'সপ্তাহ ৫–৬' },
    title: { en: 'Phase 3 — Training, Analytics & Production Launch', bn: 'ধাপ ৩ — ট্রেনিং, অ্যানালিটিক্স ও লঞ্চ' },
    summary: {
      en: 'Complete remaining modules, connect saved team records & audit logs, run end-to-end security review, and deploy production build.',
      bn: 'অবশিষ্ট মডিউল সম্পন্ন করা, টিম রেকর্ড ও অডিট লগ সংযোগ, নিরাপত্তা পর্যালোচনা এবং প্রোডাকশন ডিপ্লয়মেন্ট।',
    },
    status: 'scheduled',
    milestones: [
      {
        id: 'p3-tools',
        title: {
          en: 'Web Vitals Audit, Email Sequence Planner, ROAS Calculator & Quiz Builder',
          bn: 'ওয়েব ভাইটালস অডিট, ইমেইল প্ল্যানার, ROAS ক্যালকুলেটর ও কুইজ বিল্ডার',
        },
        status: 'scheduled',
      },
      {
        id: 'p3-audit',
        title: {
          en: 'Live Supabase Auth sessions, role invitations, and workspace audit trail',
          bn: 'লাইভ Supabase Auth সেশন, সদস্য আমন্ত্রণ ও অডিট ট্রেইল',
        },
        status: 'scheduled',
      },
      {
        id: 'p3-qa',
        title: {
          en: 'Accessibility verification, RLS audit, and production rollout',
          bn: 'অ্যাক্সেসিবিলিটি যাচাই, RLS অডিট ও প্রোডাকশন রিলিজ',
        },
        status: 'scheduled',
      },
    ],
  },
];
