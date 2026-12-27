import type { LocalizedText } from '../types/i18n';
import type { AuditChecklistItem } from './auditChecklists';

export interface TypingPassage {
  id: string;
  locale: 'en' | 'bn';
  level: 'beginner' | 'intermediate';
  title: LocalizedText;
  text: string;
}

export const TYPING_PASSAGES: readonly TypingPassage[] = [
  {
    id: 'en-office-1',
    locale: 'en',
    level: 'beginner',
    title: { en: 'Clear Client Communication', bn: 'স্পষ্ট ক্লায়েন্ট যোগাযোগ' },
    text: 'Clear writing saves time for every team. Always verify file names, dates, and action items before sending a project update to your client.',
  },
  {
    id: 'en-web-2',
    locale: 'en',
    level: 'intermediate',
    title: { en: 'Web Launch Quality Check', bn: 'ওয়েব লঞ্চ মান যাচাই' },
    text: 'Before deploying a website to production, test mobile layouts, confirm HTTPS redirects, compress large images, and review form error handling across browsers.',
  },
  {
    id: 'bn-basic-1',
    locale: 'bn',
    level: 'beginner',
    title: { en: 'Bangla Fundamentals Drill', bn: 'বাংলা মৌলিক অনুশীলন' },
    text: 'নিয়মিত অনুশীলন করলে কম্পিউটারে দ্রুত ও নির্ভুলভাবে বাংলা টাইপ করা যায়। কাজ শেষ করার আগে প্রতিটি ফাইল সঠিক ফোল্ডারে সংরক্ষণ করুন।',
  },
  {
    id: 'bn-work-2',
    locale: 'bn',
    level: 'intermediate',
    title: { en: 'Digital Workplace Note', bn: 'ডিজিটাল কর্মক্ষেত্র নোট' },
    text: 'ইমেইল পাঠানোর সময় পরিষ্কার বিষয়বস্তু লিখুন এবং সংযুক্ত ফাইল ঠিক আছে কি না তা যাচাই করুন। শক্তিশালী পাসওয়ার্ড ব্যবহার করে অ্যাকাউন্ট সুরক্ষিত রাখুন।',
  },
];

export interface FormulaCard {
  id: string;
  name: string;
  category: 'basics' | 'logic' | 'text' | 'lookup' | 'counting' | 'date_time' | 'errors';
  syntax: string;
  example: string;
  description: LocalizedText;
  commonMistake: LocalizedText;
}

export const SPREADSHEET_FORMULAS: readonly FormulaCard[] = [
  {
    id: 'sum',
    name: 'SUM',
    category: 'basics',
    syntax: '=SUM(number1, [number2], ...)',
    example: '=SUM(B2:B15)',
    description: {
      en: 'Adds all numeric values inside a cell range.',
      bn: 'নির্দিষ্ট রেঞ্জের সব সংখ্যার যোগফল বের করে।',
    },
    commonMistake: {
      en: 'Numbers stored as text are skipped—convert them to Number format first.',
      bn: 'টেক্সট হিসেবে সংরক্ষিত সংখ্যা বাদ পড়ে—আগে Number ফরম্যাটে নিন।',
    },
  },
  {
    id: 'average',
    name: 'AVERAGE',
    category: 'basics',
    syntax: '=AVERAGE(number1, [number2], ...)',
    example: '=AVERAGE(C2:C20)',
    description: {
      en: 'Calculates the arithmetic mean, ignoring empty cells.',
      bn: 'ফাঁকা সেল বাদ দিয়ে সংখ্যার গড় হিসাব করে।',
    },
    commonMistake: {
      en: 'Cells with 0 are included in the average; empty cells are not.',
      bn: '0 মানযুক্ত সেল গড়ে ধরা হয়, কিন্তু ফাঁকা সেল ধরা হয় না।',
    },
  },
  {
    id: 'sumif',
    name: 'SUMIF',
    category: 'basics',
    syntax: '=SUMIF(range, criteria, [sum_range])',
    example: '=SUMIF(A2:A20, "Dhaka", C2:C20)',
    description: {
      en: 'Adds values in a range that match a single condition.',
      bn: 'নির্দিষ্ট শর্ত পূরণকারী সারির সংখ্যাগুলো যোগ করে।',
    },
    commonMistake: {
      en: 'Make sure range and sum_range have identical row counts.',
      bn: 'range এবং sum_range-এর সারির সংখ্যা অবশ্যই সমান রাখুন।',
    },
  },
  {
    id: 'if',
    name: 'IF',
    category: 'logic',
    syntax: '=IF(logical_test, value_if_true, value_if_false)',
    example: '=IF(D2>=40, "Pass", "Review")',
    description: {
      en: 'Returns one value when a condition is true and another when false.',
      bn: 'শর্ত সত্য হলে একটি এবং মিথ্যা হলে অন্য ফলাফল দেয়।',
    },
    commonMistake: {
      en: 'Wrap text outputs in double quotes ("Pass") or you will get #NAME?.',
      bn: 'টেক্সট আউটপুট ডাবল কোটেশনের ভেতরে দিন, নাহলে #NAME? এরর আসবে।',
    },
  },
  {
    id: 'countif',
    name: 'COUNTIF',
    category: 'counting',
    syntax: '=COUNTIF(range, criteria)',
    example: '=COUNTIF(E2:E50, "Paid")',
    description: {
      en: 'Counts how many cells inside a range satisfy one condition.',
      bn: 'নির্দিষ্ট শর্ত পূরণকারী সেলের সংখ্যা গণনা করে।',
    },
    commonMistake: {
      en: 'For comparison operators like >100, wrap the criteria in quotes: ">100".',
      bn: '>100 এর মতো শর্ত অবশ্যই কোটেশনের মধ্যে লিখুন: ">100"।',
    },
  },
  {
    id: 'countifs',
    name: 'COUNTIFS',
    category: 'counting',
    syntax: '=COUNTIFS(criteria_range1, criteria1, [criteria_range2, criteria2], ...)',
    example: '=COUNTIFS(B2:B50, "Web", E2:E50, "Paid")',
    description: {
      en: 'Counts rows that satisfy multiple conditions simultaneously.',
      bn: 'একসাথে একাধিক শর্ত পূরণকারী সারির সংখ্যা গণনা করে।',
    },
    commonMistake: {
      en: 'Every criteria range must have the same number of rows and columns.',
      bn: 'প্রতিটি criteria range-এর আকার অবশ্যই সমান হতে হবে।',
    },
  },
  {
    id: 'counta',
    name: 'COUNTA',
    category: 'counting',
    syntax: '=COUNTA(value1, [value2], ...)',
    example: '=COUNTA(A2:A100)',
    description: {
      en: 'Counts all non-empty cells including text, numbers, and dates.',
      bn: 'টেক্সট, সংখ্যা ও তারিখসহ সব অ-খালি সেল গণনা করে।',
    },
    commonMistake: {
      en: 'Cells containing an empty string ("") returned by a formula still count as non-empty.',
      bn: 'ফর্মুলা থেকে আসা ফাঁকা স্ট্রিং ("") যুক্ত সেলও গণনা হতে পারে।',
    },
  },
  {
    id: 'xlookup',
    name: 'XLOOKUP',
    category: 'lookup',
    syntax: '=XLOOKUP(lookup_value, lookup_array, return_array, [if_not_found])',
    example: '=XLOOKUP(A2, Products!A:A, Products!C:C, "Not found")',
    description: {
      en: 'Modern replacement for VLOOKUP that looks left or right cleanly.',
      bn: 'VLOOKUP-এর আধুনিক বিকল্প যা ডান বা বাম উভয় দিকেই মান খুঁজে পায়।',
    },
    commonMistake: {
      en: 'Lookup and return ranges must have the exact same row height.',
      bn: 'Lookup এবং Return রেঞ্জের সারির সংখ্যা অবশ্যই সমান হতে হবে।',
    },
  },
  {
    id: 'index-match',
    name: 'INDEX / MATCH',
    category: 'lookup',
    syntax: '=INDEX(return_range, MATCH(lookup_value, lookup_range, 0))',
    example: '=INDEX(C2:C50, MATCH(A2, B2:B50, 0))',
    description: {
      en: 'Classic flexible lookup supported across older Excel versions and Google Sheets.',
      bn: 'পুরোনো Excel ও Google Sheets-এও নির্ভরযোগ্য নমনীয় লুকআপ পদ্ধতি।',
    },
    commonMistake: {
      en: 'Always pass 0 as the third argument to MATCH for an exact match.',
      bn: 'সঠিক মিলের জন্য MATCH-এ তৃতীয় আর্গুমেন্ট হিসেবে অবশ্যই 0 দিন।',
    },
  },
  {
    id: 'trim',
    name: 'TRIM',
    category: 'text',
    syntax: '=TRIM(text)',
    example: '=TRIM(A2)',
    description: {
      en: 'Removes leading, trailing, and duplicate spaces inside text cells.',
      bn: 'টেক্সটের শুরু, শেষ এবং মাঝের অতিরিক্ত স্পেস মুছে ফেলে।',
    },
    commonMistake: {
      en: 'Always run TRIM on imported names/SKUs before matching with XLOOKUP.',
      bn: 'XLOOKUP করার আগে ইমপোর্ট করা নাম বা SKU-তে TRIM চালান।',
    },
  },
  {
    id: 'textjoin',
    name: 'TEXTJOIN',
    category: 'text',
    syntax: '=TEXTJOIN(delimiter, ignore_empty, text1, [text2], ...)',
    example: '=TEXTJOIN(" ", TRUE, A2, B2)',
    description: {
      en: 'Joins multiple text cells with a separator while optionally skipping blanks.',
      bn: 'ফাঁকা সেল বাদ দিয়ে নির্দিষ্ট সেপারেটর সহ একাধিক টেক্সট জোড়া লাগায়।',
    },
    commonMistake: {
      en: 'Set ignore_empty to TRUE to avoid double commas or trailing spaces.',
      bn: 'অতিরিক্ত কমা বা স্পেস এড়াতে ignore_empty মান TRUE রাখুন।',
    },
  },
  {
    id: 'left-right',
    name: 'LEFT / RIGHT',
    category: 'text',
    syntax: '=LEFT(text, num_chars) / =RIGHT(text, num_chars)',
    example: '=LEFT(A2, 3)',
    description: {
      en: 'Extracts a fixed number of characters from the start or end of text.',
      bn: 'টেক্সটের শুরু বা শেষ থেকে নির্দিষ্ট সংখ্যক অক্ষর বের করে।',
    },
    commonMistake: {
      en: 'The result is always text—wrap in VALUE() if you need a number.',
      bn: 'ফলাফল সবসময় টেক্সট হয়—সংখ্যা হিসেবে চাইলে VALUE() ব্যবহার করুন।',
    },
  },
  {
    id: 'today',
    name: 'TODAY',
    category: 'date_time',
    syntax: '=TODAY()',
    example: '=B2-TODAY()',
    description: {
      en: 'Returns the current date dynamically whenever the sheet recalculates.',
      bn: 'শিট আপডেট হলে স্বয়ংক্রিয়ভাবে আজকের তারিখ দেখায়।',
    },
    commonMistake: {
      en: 'Do not use TODAY() for permanent invoice dates—paste values instead.',
      bn: 'স্থায়ী ইনভয়েস তারিখে TODAY() ব্যবহার না করে মান পেস্ট করুন।',
    },
  },
  {
    id: 'datedif',
    name: 'DATEDIF',
    category: 'date_time',
    syntax: '=DATEDIF(start_date, end_date, unit)',
    example: '=DATEDIF(A2, TODAY(), "D")',
    description: {
      en: 'Calculates days ("D"), months ("M"), or years ("Y") between two dates.',
      bn: 'দুটি তারিখের মধ্যবর্তী দিন ("D"), মাস ("M") বা বছর ("Y") বের করে।',
    },
    commonMistake: {
      en: 'If start_date is after end_date, Excel returns a #NUM! error.',
      bn: 'start_date যদি end_date-এর পরে হয় তবে #NUM! এরর দেখাবে।',
    },
  },
  {
    id: 'networkdays',
    name: 'NETWORKDAYS',
    category: 'date_time',
    syntax: '=NETWORKDAYS(start_date, end_date, [holidays])',
    example: '=NETWORKDAYS(A2, B2)',
    description: {
      en: 'Counts working days between two dates, excluding weekends and optional holidays.',
      bn: 'সাপ্তাহিক ছুটি ও ঐচ্ছিক সরকারি ছুটি বাদ দিয়ে কর্মদিবস গণনা করে।',
    },
    commonMistake: {
      en: 'Store holiday dates as real Date values, not text strings.',
      bn: 'ছুটির তারিখগুলো টেক্সট নয় বরং সঠিক Date ফরম্যাটে রাখুন।',
    },
  },
  {
    id: 'iferror',
    name: 'IFERROR',
    category: 'errors',
    syntax: '=IFERROR(value, value_if_error)',
    example: '=IFERROR(A2/B2, 0)',
    description: {
      en: 'Catches formula errors and returns a clean fallback value instead.',
      bn: 'ফর্মুলা এরর ধরার পর পরিষ্কার বিকল্প মান প্রদর্শন করে।',
    },
    commonMistake: {
      en: 'Avoid hiding real bugs permanently—return a clear label like "Check input" during QA.',
      bn: 'গুরুত্বপূর্ণ ভুল লুকিয়ে না রেখে যাচাইয়ের সময় "Check input" জাতীয় বার্তা দিন।',
    },
  },
  {
    id: 'ifna',
    name: 'IFNA',
    category: 'errors',
    syntax: '=IFNA(value, value_if_na)',
    example: '=IFNA(INDEX(C:C, MATCH(A2, B:B, 0)), "Missing")',
    description: {
      en: 'Handles only #N/A lookup misses without masking syntax or math errors.',
      bn: 'শুধুমাত্র #N/A লুকআপ না পাওয়ার এরর হ্যান্ডল করে, অন্য এরর লুকায় না।',
    },
    commonMistake: {
      en: 'Prefer IFNA over IFERROR around lookups so #REF! mistakes stay visible.',
      bn: 'লুকআপে IFERROR-এর চেয়ে IFNA ভালো, এতে #REF! এরর চোখে পড়ে।',
    },
  },
  {
    id: 'isblank',
    name: 'ISBLANK',
    category: 'errors',
    syntax: '=ISBLANK(value)',
    example: '=IF(ISBLANK(B2), "Pending", B2)',
    description: {
      en: 'Returns TRUE only when a cell is genuinely empty.',
      bn: 'সেলটি সত্যিই ফাঁকা হলে TRUE ফলাফল দেয়।',
    },
    commonMistake: {
      en: 'A cell with spaces or a formula returning "" gives FALSE in ISBLANK.',
      bn: 'স্পেস বা "" ফলাফলযুক্ত সেলে ISBLANK FALSE দেয়।',
    },
  },
];

export interface FormulaErrorGuide {
  code: string;
  meaning: LocalizedText;
  fix: LocalizedText;
}

export const SPREADSHEET_ERRORS: readonly FormulaErrorGuide[] = [
  {
    code: '#REF!',
    meaning: {
      en: 'Formula references a deleted cell, row, or sheet.',
      bn: 'ফর্মুলায় থাকা কোনো সেল, সারি বা শিট মুছে ফেলা হয়েছে।',
    },
    fix: {
      en: 'Re-select a valid range or undo the deletion immediately.',
      bn: 'সঠিক রেঞ্জ পুনরায় নির্বাচন করুন অথবা ডিলিট আনডু করুন।',
    },
  },
  {
    code: '#N/A',
    meaning: {
      en: 'Lookup value was not found in the target list.',
      bn: 'খোঁজা মানটি নির্দিষ্ট তালিকায় পাওয়া যায়নি।',
    },
    fix: {
      en: 'Check for trailing spaces with TRIM and wrap lookups with IFNA or XLOOKUP fallback.',
      bn: 'TRIM দিয়ে অতিরিক্ত স্পেস যাচাই করুন এবং IFNA বা fallback মান যোগ করুন।',
    },
  },
  {
    code: '#VALUE!',
    meaning: {
      en: 'Wrong data type used inside a math or formula operation.',
      bn: 'গাণিতিক ফর্মুলায় ভুল ধরনের ডেটা (যেমন টেক্সট) ব্যবহৃত হয়েছে।',
    },
    fix: {
      en: 'Verify referenced cells contain numbers instead of currency symbols typed as text.',
      bn: 'রেফার করা সেলে টেক্সট নয় বরং প্রকৃত সংখ্যা আছে কি না দেখুন।',
    },
  },
  {
    code: '#DIV/0!',
    meaning: {
      en: 'Attempting to divide by zero or an empty cell.',
      bn: 'শূন্য বা ফাঁকা সেল দিয়ে ভাগ করার চেষ্টা হয়েছে।',
    },
    fix: {
      en: 'Wrap the formula with =IFERROR(A2/B2, 0).',
      bn: '=IFERROR(A2/B2, 0) দিয়ে নিরাপদে হ্যান্ডল করুন।',
    },
  },
  {
    code: '#NAME?',
    meaning: {
      en: 'Unrecognized function name or unquoted text inside a formula.',
      bn: 'ভুল ফাংশন নাম অথবা কোটেশন ছাড়া টেক্সট লেখা হয়েছে।',
    },
    fix: {
      en: 'Check spelling and wrap literal strings in double quotes ("Text").',
      bn: 'বানান যাচাই করুন এবং টেক্সট মান ডাবল কোটেশনের ভেতরে দিন।',
    },
  },
  {
    code: '#NUM!',
    meaning: {
      en: 'Invalid numeric calculation, such as reversed dates in DATEDIF or negative SQRT.',
      bn: 'অবৈধ গাণিতিক হিসাব, যেমন DATEDIF-এ উল্টো তারিখ বা ঋণাত্মক বর্গমূল।',
    },
    fix: {
      en: 'Verify input bounds and ensure start dates precede end dates.',
      bn: 'ইনপুট সীমা যাচাই করুন এবং শুরুর তারিখ শেষের তারিখের আগে রাখুন।',
    },
  },
  {
    code: '#SPILL!',
    meaning: {
      en: 'A dynamic array formula cannot expand because cells below or right are occupied.',
      bn: 'ডাইনামিক অ্যারে ফর্মুলার ফলাফল দেখানোর জন্য পাশের বা নিচের সেল খালি নেই।',
    },
    fix: {
      en: 'Clear obstructing cells inside the spill range.',
      bn: 'স্পিল রেঞ্জের ভেতরের বাধাদানকারী সেলগুলো খালি করুন।',
    },
  },
  {
    code: '#####',
    meaning: {
      en: 'Column is too narrow to display a number or date.',
      bn: 'সংখ্যা বা তারিখ দেখানোর জন্য কলামের প্রস্থ যথেষ্ট নয়।',
    },
    fix: {
      en: 'Double-click the column border to auto-fit the width.',
      bn: 'কলাম বর্ডারে ডাবল ক্লিক করে স্বয়ংক্রিয়ভাবে প্রস্থ বাড়ান।',
    },
  },
];

export const WEB_VITALS_CHECKLIST: readonly AuditChecklistItem[] = [
  {
    id: 'wv-lcp-img',
    group: 'page_audit',
    weight: 3,
    title: {
      en: 'Hero image compressed and preloaded (LCP < 2.5s)',
      bn: 'হিরো ইমেজ কম্প্রেস ও প্রিলোড করা (LCP < 2.5s)',
    },
    guidance: {
      en: 'Serve AVIF/WebP with explicit width and height attributes to prevent layout shifts.',
      bn: 'লেআউট শিফট এড়াতে AVIF/WebP ব্যবহার করুন এবং width/height নির্ধারণ করুন।',
    },
  },
  {
    id: 'wv-cls-reserve',
    group: 'page_audit',
    weight: 2,
    title: {
      en: 'Media embeds & fonts reserve space (CLS < 0.1)',
      bn: 'মিডিয়া ও ফন্টের জন্য জায়গা সংরক্ষিত (CLS < 0.1)',
    },
    guidance: {
      en: 'Use aspect-ratio containers for images/iframes and font-display: swap.',
      bn: 'ইমেজ/আইফ্রেমে aspect-ratio এবং ফন্টে swap ব্যবহার করুন।',
    },
  },
  {
    id: 'wv-inp-js',
    group: 'page_audit',
    weight: 2,
    title: {
      en: 'Unused JavaScript & third-party tags removed (INP < 200ms)',
      bn: 'অপ্রয়োজনীয় জাভাস্ক্রিপ্ট ও থার্ড-পার্টি ট্যাগ সরানো হয়েছে (INP < 200ms)',
    },
    guidance: {
      en: 'Defer non-critical scripts so clicks and inputs respond instantaneously.',
      bn: 'অপ্রয়োজনীয় স্ক্রিপ্ট defer করুন যেন ক্লিক দ্রুত কাজ করে।',
    },
  },
  {
    id: 'wv-a11y-contrast',
    group: 'page_audit',
    weight: 3,
    title: {
      en: 'WCAG AA contrast, labels, and keyboard focus verified',
      bn: 'WCAG AA কনট্রাস্ট, লেবেল ও কীবোর্ড ফোকাস যাচাইকৃত',
    },
    guidance: {
      en: 'Ensure every icon-only button has aria-label and all inputs have visible labels.',
      bn: 'আইকন বাটনে aria-label এবং প্রতিটি ইনপুটে লেবেল নিশ্চিত করুন।',
    },
  },
  {
    id: 'wv-cache-headers',
    group: 'technical',
    weight: 2,
    title: {
      en: 'Static asset caching & gzip/brotli compression active',
      bn: 'স্ট্যাটিক অ্যাসেট ক্যাশিং ও কম্প্রেশন সক্রিয়',
    },
    guidance: {
      en: 'Serve hashed JS/CSS bundles with long immutable Cache-Control headers.',
      bn: 'হ্যাশ করা JS/CSS বান্ডেলে দীর্ঘমেয়াদি Cache-Control ব্যবহার করুন।',
    },
  },
  {
    id: 'wv-https-sec',
    group: 'technical',
    weight: 3,
    title: {
      en: 'HTTPS enforced with X-Content-Type-Options & CSP review',
      bn: 'HTTPS বাধ্যতামূলক এবং সিকিউরিটি হেডার যাচাইকৃত',
    },
    guidance: {
      en: 'Verify zero mixed-content warnings and confirm API routes return no-store headers.',
      bn: 'মিক্সড-কনটেন্ট ওয়ার্নিং না থাকা এবং এপিআই রুটে no-store নিশ্চিত করুন।',
    },
  },
];

export const FUNDAMENTALS_SYLLABUS_CHECKLIST: readonly AuditChecklistItem[] = [
  {
    id: 'cf-files',
    group: 'page_audit',
    weight: 2,
    title: {
      en: 'Module 1: Folders, file naming, PDF/ZIP & shortcuts',
      bn: 'মডিউল ১: ফোল্ডার, ফাইল নামকরণ, PDF/ZIP ও শর্টকাট',
    },
    guidance: {
      en: 'Organize documents cleanly by project/year and master Ctrl+C, Ctrl+V, Ctrl+Z, Alt+Tab.',
      bn: 'প্রজেক্ট ও বছর অনুযায়ী ফোল্ডার সাজান এবং মূল শর্টকাটগুলো অনুশীলন করুন।',
    },
  },
  {
    id: 'cf-cloud',
    group: 'page_audit',
    weight: 2,
    title: {
      en: 'Module 2: Google Drive / Cloud backup & sharing permissions',
      bn: 'মডিউল ২: ক্লাউড ব্যাকআপ ও শেয়ারিং অনুমতি',
    },
    guidance: {
      en: 'Distinguish Viewer, Commenter, and Editor access before sharing links publicly.',
      bn: 'লিংক শেয়ার করার আগে Viewer, Commenter ও Editor পার্থক্য যাচাই করুন।',
    },
  },
  {
    id: 'cf-email',
    group: 'page_audit',
    weight: 2,
    title: {
      en: 'Module 3: Professional email subject, CC/BCC & attachments',
      bn: 'মডিউল ৩: পেশাদার ইমেইল বিষয়, CC/BCC ও সংযুক্তি',
    },
    guidance: {
      en: 'Always write a concise subject line, greet clearly, and confirm attachments before sending.',
      bn: 'স্পষ্ট সাবজেক্ট, অভিবাদন এবং সংযুক্ত ফাইল যাচাই করে ইমেইল পাঠান।',
    },
  },
  {
    id: 'cf-office',
    group: 'page_audit',
    weight: 2,
    title: {
      en: 'Module 4: Docs formatting & Sheets basic formulas (SUM/IF)',
      bn: 'মডিউল ৪: ডকুমেন্ট ফরম্যাটিং ও স্প্রেডশিট ফর্মুলা (SUM/IF)',
    },
    guidance: {
      en: 'Use consistent Heading 1/2 styles in docs and verify SUM/AVERAGE totals in spreadsheets.',
      bn: 'ডকুমেন্টে Heading স্টাইল এবং স্প্রেডশিটে SUM/AVERAGE হিসাব যাচাই করুন।',
    },
  },
  {
    id: 'cf-safety',
    group: 'technical',
    weight: 3,
    title: {
      en: 'Module 5: Password managers, 2FA & phishing recognition',
      bn: 'মডিউল ৫: শক্তিশালী পাসওয়ার্ড, 2FA ও ফিশিং সচেতনতা',
    },
    guidance: {
      en: 'Never reuse passwords or click unexpected payment/login links in SMS or email.',
      bn: 'একই পাসওয়ার্ড বারবার ব্যবহার করবেন না এবং সন্দেহজনক লিংকে ক্লিক করবেন না।',
    },
  },
  {
    id: 'cf-browser',
    group: 'technical',
    weight: 2,
    title: {
      en: 'Module 6: Safe browsing, bookmarks, downloads & updates',
      bn: 'মডিউল ৬: নিরাপদ ব্রাউজিং, বুকমার্ক ও সিস্টেম আপডেট',
    },
    guidance: {
      en: 'Keep browsers updated, remove untrusted extensions, and verify download file extensions.',
      bn: 'ব্রাউজার আপডেট রাখুন এবং অবিশ্বস্ত এক্সটেনশন মুছে ফেলুন।',
    },
  },
];
