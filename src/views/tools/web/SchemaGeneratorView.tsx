import { useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, Download, Info, RotateCcw } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { copyTextToClipboard } from '../../../utils/clipboard';
import { downloadJson, downloadTxt } from '../../../utils/exportEngine';
import { buildSchemaJsonLd, SCHEMA_TYPES, type SchemaType } from '../../../utils/webDevTools';

const FIELD_DEFS: Record<string, Array<{ key: string; label: string; placeholder?: string; multiline?: boolean }>> = {
  Organization: [
    { key: 'name', label: 'Organization Name' },
    { key: 'url', label: 'Website URL', placeholder: 'https://' },
    { key: 'logo', label: 'Logo URL' },
    { key: 'telephone', label: 'Telephone' },
    { key: 'address', label: 'Street Address' },
    { key: 'description', label: 'Description', multiline: true },
  ],
  LocalBusiness: [
    { key: 'name', label: 'Business Name' },
    { key: 'url', label: 'Website URL' },
    { key: 'telephone', label: 'Phone Number' },
    { key: 'address', label: 'Street Address' },
    { key: 'description', label: 'Description', multiline: true },
  ],
  Person: [
    { key: 'name', label: 'Full Name' },
    { key: 'jobTitle', label: 'Job Title' },
    { key: 'organization', label: 'Organization' },
    { key: 'url', label: 'Profile / Website URL' },
  ],
  WebSite: [
    { key: 'name', label: 'Website Name' },
    { key: 'url', label: 'Site URL' },
    { key: 'description', label: 'Description', multiline: true },
  ],
  WebPage: [
    { key: 'name', label: 'Page Title' },
    { key: 'url', label: 'Canonical URL' },
    { key: 'description', label: 'Meta Description', multiline: true },
  ],
  Article: [
    { key: 'headline', label: 'Headline' },
    { key: 'authorName', label: 'Author Name' },
    { key: 'datePublished', label: 'Date Published (YYYY-MM-DD)' },
    { key: 'dateModified', label: 'Date Modified (YYYY-MM-DD)' },
    { key: 'image', label: 'Featured Image URL' },
    { key: 'url', label: 'Article URL' },
  ],
  BlogPosting: [
    { key: 'headline', label: 'Post Headline' },
    { key: 'authorName', label: 'Author Name' },
    { key: 'datePublished', label: 'Date Published (YYYY-MM-DD)' },
    { key: 'dateModified', label: 'Date Modified (YYYY-MM-DD)' },
    { key: 'image', label: 'Featured Image URL' },
    { key: 'url', label: 'Post URL' },
  ],
  Product: [
    { key: 'name', label: 'Product Name' },
    { key: 'description', label: 'Description', multiline: true },
    { key: 'sku', label: 'SKU' },
    { key: 'price', label: 'Price' },
    { key: 'currency', label: 'Currency (e.g. BDT, USD)' },
    { key: 'image', label: 'Product Image URL' },
    { key: 'url', label: 'Product URL' },
  ],
  Service: [
    { key: 'name', label: 'Service Name' },
    { key: 'serviceType', label: 'Service Type' },
    { key: 'provider', label: 'Provider Name' },
    { key: 'areaServed', label: 'Area Served' },
    { key: 'description', label: 'Description', multiline: true },
  ],
  Event: [
    { key: 'name', label: 'Event Name' },
    { key: 'startDate', label: 'Start Date/Time (ISO 8601)' },
    { key: 'endDate', label: 'End Date/Time (ISO 8601)' },
    { key: 'location', label: 'Venue / Location' },
    { key: 'url', label: 'Event URL' },
    { key: 'description', label: 'Description', multiline: true },
  ],
  Course: [
    { key: 'name', label: 'Course Title' },
    { key: 'provider', label: 'Training Provider' },
    { key: 'url', label: 'Course URL' },
    { key: 'description', label: 'Description', multiline: true },
  ],
  FAQPage: [
    {
      key: 'faqItems',
      label: 'Questions & Answers (one per line: Question | Answer)',
      placeholder: 'How do I enroll? | Contact our admissions desk.',
      multiline: true,
    },
  ],
  BreadcrumbList: [
    {
      key: 'breadcrumbItems',
      label: 'Breadcrumb Items (one per line: Label | URL)',
      placeholder: 'Home | https://example.com/\nCourses | https://example.com/courses',
      multiline: true,
    },
  ],
  JobPosting: [
    { key: 'title', label: 'Job Title' },
    { key: 'hiringOrganization', label: 'Hiring Organization' },
    { key: 'location', label: 'Job Location' },
    { key: 'employmentType', label: 'Employment Type (e.g. FULL_TIME)' },
    { key: 'datePosted', label: 'Date Posted (YYYY-MM-DD)' },
    { key: 'validThrough', label: 'Valid Through (YYYY-MM-DD)' },
    { key: 'description', label: 'Job Description', multiline: true },
  ],
};

export function SchemaGeneratorView() {
  const { locale } = useI18n();
  const isBn = locale === 'bn';

  const [schemaType, setSchemaType] = useState<SchemaType>('Organization');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  const schemaObj = useMemo(() => buildSchemaJsonLd(schemaType, fields), [schemaType, fields]);
  const jsonText = useMemo(() => JSON.stringify(schemaObj, null, 2), [schemaObj]);
  const safeJsonForScript = useMemo(() => jsonText.replace(/</g, '\\u003c'), [jsonText]);
  const scriptTag = `<script type="application/ld+json">\n${safeJsonForScript}\n</script>`;

  const syntaxValid = useMemo(() => {
    try {
      JSON.parse(jsonText);
      return true;
    } catch {
      return false;
    }
  }, [jsonText]);

  const defs = FIELD_DEFS[schemaType] ?? [];

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            {isBn ? 'ওয়েব ডেভেলপমেন্ট · স্ট্রাকচার্ড ডেটা' : 'Web Development · Structured Data'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'স্কিমা JSON-LD জেনারেটর' : 'Schema JSON-LD Generator'}
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            {isBn
              ? '১৪টি Schema.org টাইপের জন্য বৈধ JSON-LD তৈরি করুন। কোনো কাল্পনিক রেটিং বা রিভিউ যোগ করা হয় না।'
              : 'Generate JSON-LD across 14 Schema.org types using only your verified details (never fabricates ratings or reviews).'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFields({})}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {isBn ? 'রিসেট' : 'Reset'}
          </button>
          <button
            type="button"
            onClick={async () => {
              const r = await copyTextToClipboard(scriptTag);
              if (r.ok) {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {isBn ? 'স্ক্রিপ্ট কপি' : 'Copy <script>'}
          </button>
          <button
            type="button"
            onClick={() => downloadJson(`schema-${schemaType.toLowerCase()}`, schemaObj)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button
            type="button"
            onClick={() => downloadTxt(`schema-${schemaType.toLowerCase()}.html`, scriptTag)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> HTML
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#334155]">
              {isBn ? 'স্কিমা টাইপ (১৪টি সমর্থিত)' : 'Schema Type (14 Supported)'}
            </label>
            <select
              value={schemaType}
              onChange={(e) => setSchemaType(e.target.value as SchemaType)}
              className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] text-sm bg-white"
            >
              {SCHEMA_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {defs.map((f) => (
              <label key={f.key} className="block space-y-1">
                <span className="text-xs font-medium text-[#334155]">{f.label}</span>
                {f.multiline ? (
                  <textarea
                    rows={4}
                    value={fields[f.key] ?? ''}
                    placeholder={f.placeholder}
                    onChange={(e) => setFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    className="w-full p-2.5 text-sm rounded-lg border border-[#E2E8F0]"
                  />
                ) : (
                  <input
                    value={fields[f.key] ?? ''}
                    placeholder={f.placeholder}
                    onChange={(e) => setFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    className="w-full h-9 px-3 text-sm rounded-lg border border-[#E2E8F0]"
                  />
                )}
              </label>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
              <span className="text-xs font-semibold text-[#334155]">
                {isBn ? 'JSON-LD আউটপুট' : 'JSON-LD Output'}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {syntaxValid
                  ? isBn
                    ? 'সঠিক JSON সিনট্যাক্স'
                    : 'Valid JSON Syntax'
                  : isBn
                    ? 'অবৈধ JSON'
                    : 'Invalid JSON'}
              </span>
            </div>
            <pre className="p-4 bg-[#0F172A] text-emerald-300 font-mono text-xs leading-6 overflow-x-auto max-h-[380px]">
              {scriptTag}
            </pre>
          </div>

          <div className="p-4 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] text-xs text-[#1E40AF] space-y-1.5">
            <p className="font-semibold flex items-center gap-1.5">
              <Info className="w-4 h-4 shrink-0" />
              {isBn ? 'Google Rich Results নির্দেশিকা' : 'Google Rich Results Guidance'}
            </p>
            <p>
              {isBn
                ? 'এই টুল শুধুমাত্র JSON-LD সিনট্যাক্স যাচাই করে। এটি Google-এর প্রকৃত Rich Results যোগ্যতা পরীক্ষা নয়—পাবলিশের আগে Google Rich Results Test ব্যবহার করে লাইভ URL যাচাই করুন।'
                : 'Syntax validation confirms valid JSON-LD formatting only—it is distinct from Google Rich Results eligibility. Verify your live page in Google Rich Results Test before publishing.'}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
