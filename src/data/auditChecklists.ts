import type { LocalizedText } from '../types/i18n';

export type AuditChecklistGroup = 'page_audit' | 'cro' | 'technical';
export type AuditItemStatus = 'pending' | 'pass' | 'needs_fix' | 'na';

export interface AuditChecklistItem {
  id: string;
  group: AuditChecklistGroup;
  weight: number;
  title: LocalizedText;
  guidance: LocalizedText;
}

export const SEO_AUDIT_CHECKLIST: readonly AuditChecklistItem[] = [
  // Page Audit Checklist
  {
    id: 'page-h1-single',
    group: 'page_audit',
    weight: 10,
    title: {
      en: 'Single clear H1 matching search intent',
      bn: 'সার্চ ইনটেন্টের সাথে মিল রেখে একটি স্পষ্ট H1 শিরোনাম',
    },
    guidance: {
      en: 'Use exactly one H1 above the fold containing the primary topic keyword naturally.',
      bn: 'পেজের শুরুতে মূল কিওয়ার্ডসহ একটিমাত্র স্পষ্ট H1 ব্যবহার করুন।',
    },
  },
  {
    id: 'page-heading-hierarchy',
    group: 'page_audit',
    weight: 8,
    title: {
      en: 'Logical H2–H3 heading hierarchy',
      bn: 'সঠিক H2–H3 হেডিং কাঠামো',
    },
    guidance: {
      en: 'Avoid skipping heading levels so readers and crawlers can scan sections effortlessly.',
      bn: 'হেডিং ধাপ বাদ দেবেন না যাতে পাঠক ও সার্চ ইঞ্জিন সহজেই বিষয়বস্তু বুঝতে পারে।',
    },
  },
  {
    id: 'page-meta-unique',
    group: 'page_audit',
    weight: 10,
    title: {
      en: 'Unique Meta title (50–60 chars) and description (120–160 chars)',
      bn: 'অনন্য মেটা টাইটেল (৫০–৬০ অক্ষর) ও বিবরণ (১২০–১৬০ অক্ষর)',
    },
    guidance: {
      en: 'Ensure every key page communicates a distinct benefit and avoids truncation.',
      bn: 'প্রতিটি গুরুত্বপূর্ণ পেজে আলাদা ও আকর্ষণীয় মেটা টাইটেল এবং বিবরণ দিন।',
    },
  },
  {
    id: 'page-image-alt',
    group: 'page_audit',
    weight: 8,
    title: {
      en: 'Descriptive alt text on meaningful images',
      bn: 'গুরুত্বপূর্ণ সব ছবিতে অর্থবহ Alt টেক্সট',
    },
    guidance: {
      en: 'Describe image purpose concisely for accessibility and image search indexing.',
      bn: 'অ্যাক্সেসিবিলিটি ও ইমেজ সার্চের জন্য ছবির বিষয়বস্তু সংক্ষেপে বর্ণনা করুন।',
    },
  },
  {
    id: 'page-internal-links',
    group: 'page_audit',
    weight: 8,
    title: {
      en: 'Relevant internal links with descriptive anchor text',
      bn: 'অর্থবহ অ্যাঙ্কর টেক্সটসহ প্রাসঙ্গিক ইন্টারনাল লিংক',
    },
    guidance: {
      en: 'Link to related service, product, or guide pages instead of generic "click here" text.',
      bn: '"Click here" না লিখে প্রাসঙ্গিক সেবা বা গাইড পেজে অর্থবহ লিংক দিন।',
    },
  },
  {
    id: 'page-mobile-readability',
    group: 'page_audit',
    weight: 10,
    title: {
      en: 'Readable typography and spacing on mobile (390px)',
      bn: 'মোবাইল স্ক্রিনে (390px) স্পষ্ট ফন্ট ও স্পেসিং',
    },
    guidance: {
      en: 'Confirm zero horizontal scrolling, adequate body font size, and comfortable tap targets.',
      bn: 'হরিজন্টাল স্ক্রল না থাকা, স্পষ্ট ফন্ট সাইজ এবং বাটনে সহজ ট্যাপ সুবিধা যাচাই করুন।',
    },
  },

  // CRO Checklist
  {
    id: 'cro-value-prop',
    group: 'cro',
    weight: 10,
    title: {
      en: 'Above-the-fold value proposition & audience clarity',
      bn: 'পেজের প্রথম অংশেই স্পষ্ট মূল্য প্রস্তাব ও লক্ষ্য অডিয়েন্স',
    },
    guidance: {
      en: 'Visitors should understand what you offer, who it helps, and why it matters within 5 seconds.',
      bn: 'ভিজিটর যেন ৫ সেকেন্ডের মধ্যে বুঝতে পারে আপনি কী অফার করছেন ও এটি কার জন্য।',
    },
  },
  {
    id: 'cro-primary-cta',
    group: 'cro',
    weight: 10,
    title: {
      en: 'Single high-contrast primary call to action',
      bn: 'একটি স্পষ্ট ও দৃশ্যমান প্রধান CTA বাটন',
    },
    guidance: {
      en: 'Keep button copy action-oriented and visually distinct from secondary links.',
      bn: 'বাটনের টেক্সট সরাসরি অ্যাকশন-ভিত্তিক ও সহজে চোখে পড়ার মতো রাখুন।',
    },
  },
  {
    id: 'cro-trust-proof',
    group: 'cro',
    weight: 8,
    title: {
      en: 'Authentic proof points (testimonials, policies, or credentials)',
      bn: 'বিশ্বস্ত প্রমাণ (গ্রাহক মতামত, রিটার্ন নীতি বা সনদ)',
    },
    guidance: {
      en: 'Show real customer feedback, clear guarantees, or delivery timelines without fabricated claims.',
      bn: 'কোনো ভুয়া তথ্য ছাড়া প্রকৃত রিভিউ, গ্যারান্টি বা ডেলিভারি তথ্য প্রদর্শন করুন।',
    },
  },
  {
    id: 'cro-form-friction',
    group: 'cro',
    weight: 8,
    title: {
      en: 'Minimal form fields with inline validation errors',
      bn: 'ন্যূনতম ফর্ম ফিল্ড এবং স্পষ্ট ইনলাইন ভ্যালিডেশন',
    },
    guidance: {
      en: 'Request only essential details needed to fulfill the inquiry or checkout step.',
      bn: 'শুধুমাত্র প্রয়োজনীয় তথ্য চান এবং ভুল ইনপুটে স্পষ্ট বার্তা দেখান।',
    },
  },
  {
    id: 'cro-pricing-clarity',
    group: 'cro',
    weight: 8,
    title: {
      en: 'Transparent pricing, shipping, and FAQ objection handling',
      bn: 'স্বচ্ছ মূল্য, ডেলিভারি খরচ ও সাধারণ প্রশ্নের (FAQ) উত্তর',
    },
    guidance: {
      en: 'Surface fees, delivery times, and key terms before users reach the final payment step.',
      bn: 'চেকআউটের আগেই মূল্য, ডেলিভারি সময় ও শর্তাবলি পরিষ্কারভাবে দেখান।',
    },
  },

  // Technical SEO Checklist
  {
    id: 'tech-https',
    group: 'technical',
    weight: 10,
    title: {
      en: 'Enforced HTTPS with valid SSL certificate & no mixed content',
      bn: 'বৈধ SSL সার্টিফিকেটসহ HTTPS চালু এবং কোনো mixed content নেই',
    },
    guidance: {
      en: 'Redirect all HTTP traffic via 301 to HTTPS and serve assets securely.',
      bn: 'সব HTTP ট্রাফিক 301 রিডাইরেক্টে HTTPS-এ পাঠান।',
    },
  },
  {
    id: 'tech-canonical',
    group: 'technical',
    weight: 10,
    title: {
      en: 'Self-referencing canonical URL configured accurately',
      bn: 'সঠিক Canonical URL কনফিগার করা আছে',
    },
    guidance: {
      en: 'Prevent duplicate URL indexing across query parameters, trailing slashes, or www variants.',
      bn: 'ডুপ্লিকেট URL ইনডেক্সিং রোধ করতে সঠিক ক্যানোনিকাল ট্যাগ দিন।',
    },
  },
  {
    id: 'tech-robots-sitemap',
    group: 'technical',
    weight: 8,
    title: {
      en: 'Accessible robots.txt and clean XML sitemap submitted',
      bn: 'সচল robots.txt এবং সঠিক XML সাইটম্যাপ জমা দেওয়া',
    },
    guidance: {
      en: 'Ensure key pages are not accidentally blocked by Disallow or noindex directives.',
      bn: 'গুরুত্বপূর্ণ পেজগুলো যেন ভুল করে Disallow বা noindex না হয় তা নিশ্চিত করুন।',
    },
  },
  {
    id: 'tech-og-schema',
    group: 'technical',
    weight: 8,
    title: {
      en: 'OpenGraph tags and valid structured data (JSON-LD)',
      bn: 'OpenGraph ট্যাগ এবং বৈধ স্ট্রাকচার্ড ডেটা (JSON-LD)',
    },
    guidance: {
      en: 'Verify og:title, og:description, og:image, and matching Product/Article schema.',
      bn: 'og:title, og:description, og:image এবং প্রাসঙ্গিক স্কিমা যাচাই করুন।',
    },
  },
  {
    id: 'tech-core-web-vitals',
    group: 'technical',
    weight: 10,
    title: {
      en: 'Optimized images, lazy loading, and caching headers',
      bn: 'অপটিমাইজড ইমেজ, লেজি লোডিং ও ক্যাশিং হেডার',
    },
    guidance: {
      en: 'Compress hero media (WebP/AVIF), set width/height to stop layout shifts, and enable HTTP caching.',
      bn: 'WebP/AVIF ইমেজ ব্যবহার, width/height নির্ধারণ এবং ব্রাউজার ক্যাশিং সক্রিয় করুন।',
    },
  },
  {
    id: 'tech-redirects-404',
    group: 'technical',
    weight: 8,
    title: {
      en: 'No broken links, redirect chains, or soft 404 pages',
      bn: 'কোনো ব্রোকেন লিংক, রিডাইরেক্ট চেইন বা সফট 404 নেই',
    },
    guidance: {
      en: 'Confirm deleted URLs return 404/410 or single-hop 301 redirects to the closest match.',
      bn: 'মুছে ফেলা পেজগুলো সঠিক 404 অথবা একক 301 রিডাইরেক্ট দিচ্ছে কি না পরীক্ষা করুন।',
    },
  },
];
