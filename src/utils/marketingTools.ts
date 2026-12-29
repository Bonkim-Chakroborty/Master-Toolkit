// Pure scoring & report helpers for Facebook Page Audit and Landing Page CRO Checklist.
// Never fabricates followers, reach, engagement, or conversion rates.

import type { StructuredReport } from './exportEngine';

export type CheckState = 'pass' | 'fail' | 'na';

export interface AuditChecklistItem {
  id: string;
  category: string;
  label: { en: string; bn: string };
  recommendation: { en: string; bn: string };
  weight: number;
}

export const FACEBOOK_AUDIT_ITEMS: AuditChecklistItem[] = [
  {
    id: 'fb-profile-pic',
    category: 'Branding & Visuals',
    label: { en: 'Clear, high-resolution profile image / logo', bn: 'স্পষ্ট ও উচ্চ রেজোলিউশনের প্রোফাইল ছবি বা লোগো' },
    recommendation: { en: 'Upload a square logo or portrait (at least 360x360 px) legible at thumbnail size.', bn: 'ছোট আকারেও স্পষ্ট বোঝা যায় এমন বর্গাকার লোগো বা ছবি আপলোড করুন।' },
    weight: 3,
  },
  {
    id: 'fb-cover',
    category: 'Branding & Visuals',
    label: { en: 'Updated cover image with readable value proposition', bn: 'মূল্য প্রস্তাবসহ আপডেট করা কভার ছবি' },
    recommendation: { en: 'Use an 820x312+ cover banner highlighting your core offer without mobile cropping.', bn: 'মোবাইলে কেটে না যায় এমন ৮২০x৩১২+ কভার ব্যানার ব্যবহার করুন।' },
    weight: 2,
  },
  {
    id: 'fb-name-handle',
    category: 'Page Identity',
    label: { en: 'Consistent Page name and custom @username', bn: 'সামঞ্জস্যপূর্ণ পেজ নাম ও কাস্টম @ইউজারনেম' },
    recommendation: { en: 'Claim a clean @username matching your brand domain for searchability.', bn: 'ব্র্যান্ড নামের সাথে মিল রেখে কাস্টম @ইউজারনেম নির্ধারণ করুন।' },
    weight: 3,
  },
  {
    id: 'fb-about',
    category: 'Page Identity',
    label: { en: 'Complete About section & concise description', bn: 'সম্পূর্ণ About তথ্য ও সংক্ষিপ্ত বিবরণ' },
    recommendation: { en: 'Explain who you help, what you offer, and your service area clearly in 1–2 lines.', bn: '১–২ লাইনে আপনি কাকে কী সেবা দেন তা স্পষ্টভাবে লিখুন।' },
    weight: 3,
  },
  {
    id: 'fb-cta',
    category: 'Conversion & Contact',
    label: { en: 'Actionable primary CTA button configured', bn: 'কার্যকর CTA বাটন সেট করা আছে' },
    recommendation: { en: 'Set the main button (Send Message, Book Now, or Visit Website) matching your funnel.', bn: 'ফানেল অনুযায়ী Send Message, Book Now বা Visit Website বাটন সেট করুন।' },
    weight: 3,
  },
  {
    id: 'fb-contact',
    category: 'Conversion & Contact',
    label: { en: 'Accurate phone, email, website & business hours', bn: 'সঠিক ফোন, ইমেইল, ওয়েবসাইট ও অফিস সময়' },
    recommendation: { en: 'Fill all applicable contact details and verify website links use HTTPS.', bn: 'সকল প্রযোজ্য যোগাযোগ তথ্য পূরণ করুন এবং HTTPS লিংক যাচাই করুন।' },
    weight: 3,
  },
  {
    id: 'fb-content-consistency',
    category: 'Content & Engagement',
    label: { en: 'Consistent visual style and topic focus', bn: 'সামঞ্জস্যপূর্ণ ভিজ্যুয়াল স্টাইল ও বিষয়বস্তু' },
    recommendation: { en: 'Maintain recurring content pillars aligned with audience problems and offers.', bn: 'দর্শকদের চাহিদা ও অফারের সাথে সামঞ্জস্য রেখে নিয়মিত কনটেন্ট পিলার বজায় রাখুন।' },
    weight: 2,
  },
  {
    id: 'fb-posting-cadence',
    category: 'Content & Engagement',
    label: { en: 'Regular posting schedule (verified manually)', bn: 'নিয়মিত পোস্টের সময়সূচি (ম্যানুয়ালি যাচাইকৃত)' },
    recommendation: { en: 'Publish predictably and pin a key announcement or introductory post.', bn: 'নির্ধারিত সময়ে পোস্ট করুন এবং গুরুত্বপূর্ণ পোস্ট পিন করে রাখুন।' },
    weight: 2,
  },
  {
    id: 'fb-response-readiness',
    category: 'Content & Engagement',
    label: { en: 'Saved replies & greeting configured for inbox', bn: 'ইনবক্সের জন্য স্বাগত বার্তা ও সেভড রিপ্লাই' },
    recommendation: { en: 'Configure instant replies and FAQs so inquiries receive timely follow-up.', bn: 'দ্রুত উত্তর দিতে ইনস্ট্যান্ট রিপ্লাই ও সাধারণ প্রশ্নোত্তর সেট করুন।' },
    weight: 2,
  },
];

export const LANDING_PAGE_CRO_ITEMS: AuditChecklistItem[] = [
  {
    id: 'cro-headline',
    category: 'Headline & Value Proposition',
    label: { en: 'Above-the-fold headline clearly states outcome & audience', bn: 'উপরের অংশে শিরোনাম স্পষ্টভাবে ফলাফল ও অডিয়েন্স বোঝায়' },
    recommendation: { en: 'Rewrite headline to specify who it is for and the concrete benefit achieved.', bn: 'শিরোনামে কার জন্য ও কী উপকার পাওয়া যাবে তা স্পষ্ট করুন।' },
    weight: 4,
  },
  {
    id: 'cro-cta',
    category: 'CTA Visibility',
    label: { en: 'High-contrast primary CTA visible without scrolling', bn: 'স্ক্রল না করেই স্পষ্ট প্রাথমিক CTA বাটন দৃশ্যমান' },
    recommendation: { en: 'Make the main button visually distinct with action-oriented copy.', bn: 'স্পষ্ট অ্যাকশন শব্দ ও কনট্রাস্ট রঙ ব্যবহার করে প্রধান বাটন আলাদা করুন।' },
    weight: 4,
  },
  {
    id: 'cro-speed',
    category: 'Page Speed',
    label: { en: 'Images compressed and page loads briskly on mobile data', bn: 'ছবি অপ্টিমাইজড ও মোবাইল ডেটায় দ্রুত লোড হয়' },
    recommendation: { en: 'Use WebP/AVIF, lazy-load below-the-fold media, and trim unused scripts.', bn: 'WebP/AVIF ছবি, লেজি-লোডিং এবং অপ্রয়োজনীয় স্ক্রিপ্ট কমিয়ে দিন।' },
    weight: 3,
  },
  {
    id: 'cro-mobile',
    category: 'Mobile Responsiveness',
    label: { en: 'Zero horizontal overflow and comfortable tap targets', bn: 'আনুভূমিক ওভারফ্লো নেই ও ট্যাপ করার মতো বড় বাটন' },
    recommendation: { en: 'Keep interactive buttons at least 44x44 px and avoid cramped text.', bn: 'বাটন কমপক্ষে ৪৪x৪৪ পিক্সেল রাখুন ও ফন্ট সাইজ পড়ার উপযোগী করুন।' },
    weight: 3,
  },
  {
    id: 'cro-trust',
    category: 'Trust Signals',
    label: { en: 'Clear privacy note, security cues, or refund/policy links', bn: 'প্রাইভেসি নোট, নিরাপত্তা চিহ্ন বা নীতিমালার লিংক' },
    recommendation: { en: 'Place real policy links and honest guarantees near conversion points.', bn: 'ফর্ম বা বাটনের কাছে প্রকৃত নীতিমালা ও প্রাইভেসি লিংক যুক্ত করুন।' },
    weight: 3,
  },
  {
    id: 'cro-testimonials',
    category: 'Testimonials & Reviews',
    label: { en: 'Authentic testimonials with real attribution (if available)', bn: 'বাস্তব গ্রাহকের মতামত ও পরিচয় (যদি থাকে)' },
    recommendation: { en: 'Only include verified customer feedback—never fabricate reviews or ratings.', bn: 'শুধুমাত্র যাচাইকৃত গ্রাহকের মতামত যুক্ত করুন; কাল্পনিক রিভিউ নয়।' },
    weight: 2,
  },
  {
    id: 'cro-form',
    category: 'Form Optimization',
    label: { en: 'Form asks only essential fields with clear inline errors', bn: 'ফর্মে কেবল প্রয়োজনীয় ফিল্ড ও স্পষ্ট ত্রুটি বার্তা' },
    recommendation: { en: 'Remove optional friction fields and label inputs clearly for autofill.', bn: 'অপ্রয়োজনীয় ফিল্ড সরিয়ে পরিষ্কার লেবেল ও ভ্যালিডেশন দিন।' },
    weight: 3,
  },
  {
    id: 'cro-hierarchy',
    category: 'Content Hierarchy',
    label: { en: 'Scannable headings, short paragraphs, and clear flow', bn: 'সহজে পড়ার মতো শিরোনাম, ছোট প্যারাগ্রাফ ও ক্রম' },
    recommendation: { en: 'Use logical H1 → H2 → H3 structure with concise supporting bullets.', bn: 'সঠিক H1 → H2 → H3 ক্রম ও সংক্ষিপ্ত পয়েন্ট ব্যবহার করুন।' },
    weight: 2,
  },
  {
    id: 'cro-design',
    category: 'Visual Design',
    label: { en: 'Consistent palette, whitespace, and legible contrast', bn: 'সামঞ্জস্যপূর্ণ রঙ, পর্যাপ্ত ফাঁকা স্থান ও স্পষ্ট কনট্রাস্ট' },
    recommendation: { en: 'Avoid visual clutter and ensure body text contrast meets WCAG AA (4.5:1).', bn: 'অতিরিক্ত ভিড় কমিয়ে WCAG AA কনট্রাস্ট নিশ্চিত করুন।' },
    weight: 2,
  },
  {
    id: 'cro-nav',
    category: 'Navigation & Distractions',
    label: { en: 'Minimal exit links competing with the primary goal', bn: 'প্রধান লক্ষ্যের সাথে প্রতিযোগী বাড়তি লিংক কম' },
    recommendation: { en: 'Simplify header links on dedicated campaign landing pages.', bn: 'ক্যাম্পেইন ল্যান্ডিং পেজে অপ্রয়োজনীয় মেনু লিংক কমিয়ে দিন।' },
    weight: 2,
  },
  {
    id: 'cro-social-proof',
    category: 'Social Proof',
    label: { en: 'Verifiable client logos, certifications, or real metrics', bn: 'যাচাইযোগ্য ক্লায়েন্ট লোগো, সনদ বা প্রকৃত সংখ্যা' },
    recommendation: { en: 'Display only verifiable proof you have permission to share.', bn: 'অনুমোদিত ও প্রমাণযোগ্য তথ্যই কেবল প্রদর্শন করুন।' },
    weight: 2,
  },
  {
    id: 'cro-seo',
    category: 'SEO Basics',
    label: { en: 'Unique title tag, meta description, and single H1', bn: 'স্বতন্ত্র টাইটেল, মেটা ডেসক্রিপশন ও একটি H1' },
    recommendation: { en: 'Align meta tags and OpenGraph preview with the page headline.', bn: 'মেটা ট্যাগ ও ওপেন গ্রাফ প্রিভিউ শিরোনামের সাথে মিলিয়ে লিখুন।' },
    weight: 2,
  },
  {
    id: 'cro-a11y',
    category: 'Accessibility',
    label: { en: 'Alt text on images, keyboard focus rings, and labels', bn: 'ছবিতে Alt টেক্সট, কীবোর্ড ফোকাস ও ফর্ম লেবেল' },
    recommendation: { en: 'Ensure forms and buttons are navigable strictly with keyboard Tab/Enter.', bn: 'কীবোর্ডের মাধ্যমে ফর্ম ও বাটন ব্যবহারযোগ্য তা নিশ্চিত করুন।' },
    weight: 3,
  },
];

export interface WeightedAuditScore {
  earnedWeight: number;
  applicableWeight: number;
  scorePercent: number;
  passCount: number;
  failCount: number;
  naCount: number;
  answeredCount: number;
  totalCount: number;
  progressPercent: number;
  failedItems: AuditChecklistItem[];
}

export function calculateWeightedAuditScore(
  items: AuditChecklistItem[],
  states: Record<string, CheckState | undefined>
): WeightedAuditScore {
  let earnedWeight = 0;
  let applicableWeight = 0;
  let passCount = 0;
  let failCount = 0;
  let naCount = 0;
  const failedItems: AuditChecklistItem[] = [];

  for (const item of items) {
    const state = states[item.id];
    if (state === 'pass') {
      passCount += 1;
      applicableWeight += item.weight;
      earnedWeight += item.weight;
    } else if (state === 'fail') {
      failCount += 1;
      applicableWeight += item.weight;
      failedItems.push(item);
    } else if (state === 'na') {
      naCount += 1;
    }
  }

  const answeredCount = passCount + failCount + naCount;
  const scorePercent = applicableWeight > 0 ? Math.round((earnedWeight / applicableWeight) * 100) : 0;
  const progressPercent = items.length > 0 ? Math.round((answeredCount / items.length) * 100) : 0;

  return {
    earnedWeight,
    applicableWeight,
    scorePercent,
    passCount,
    failCount,
    naCount,
    answeredCount,
    totalCount: items.length,
    progressPercent,
    failedItems,
  };
}

export function buildAuditStructuredReport(params: {
  title: string;
  targetUrl: string;
  modeLabel: string;
  locale: 'en' | 'bn';
  items: AuditChecklistItem[];
  states: Record<string, CheckState | undefined>;
  notes?: string;
}): StructuredReport {
  const score = calculateWeightedAuditScore(params.items, params.states);
  return {
    title: params.title,
    subtitle: `${params.targetUrl || 'Manual Audit'} · ${params.modeLabel}`,
    locale: params.locale,
    executiveSummary: `Weighted score: ${score.scorePercent}% (${score.earnedWeight}/${score.applicableWeight} applicable points). Passed: ${score.passCount}, Failed: ${score.failCount}, N/A: ${score.naCount}.`,
    sections: [
      {
        heading: params.locale === 'bn' ? 'অডিট চেকলিস্ট ফলাফল' : 'Audit Checklist Results',
        table: {
          headers: ['Category', 'Check', 'Weight', 'Status'],
          rows: params.items.map((item) => [
            item.category,
            params.locale === 'bn' ? item.label.bn : item.label.en,
            String(item.weight),
            (params.states[item.id] ?? 'pending').toUpperCase(),
          ]),
        },
      },
      {
        heading: params.locale === 'bn' ? 'অগ্রাধিকারমূলক সুপারিশ' : 'Priority Recommendations',
        bullets:
          score.failedItems.length > 0
            ? score.failedItems.map((i) => (params.locale === 'bn' ? i.recommendation.bn : i.recommendation.en))
            : [params.locale === 'bn' ? 'কোনো ব্যর্থ আইটেম পাওয়া যায়নি।' : 'No failed items recorded.'],
      },
      ...(params.notes?.trim()
        ? [
            {
              heading: params.locale === 'bn' ? 'নোট ও পর্যবেক্ষণ' : 'Notes & Observations',
              body: params.notes.trim(),
            },
          ]
        : []),
    ],
  };
}
