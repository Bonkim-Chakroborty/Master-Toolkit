import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Eraser, Globe, Info, RotateCcw } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { downloadJson, downloadTxt } from '../../../utils/exportEngine';
import { fetchPublicValidatorUrl } from '../../../lib/supabase/trainingApi';
import { validateRobotsTxt } from '../../../utils/webDevTools';

const SAMPLE_ROBOTS = `User-agent: *\nDisallow: /admin/\nAllow: /admin/public/\nSitemap: https://example.com/sitemap.xml\n`;

export function RobotsValidatorView() {
  const { locale } = useI18n();
  const isBn = locale === 'bn';

  const [content, setContent] = useState(SAMPLE_ROBOTS);
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetchNote, setFetchNote] = useState<string | null>(null);

  const report = useMemo(() => validateRobotsTxt(content), [content]);

  const handleFetch = async () => {
    if (!urlInput.trim()) return;
    setLoading(true);
    setFetchNote(null);
    const res = await fetchPublicValidatorUrl(urlInput.trim(), 'robots');
    setLoading(false);
    if (!res.ok || !res.data) {
      setFetchNote(res.error ?? 'Failed to fetch robots.txt.');
      return;
    }
    setContent(res.data.body);
    setFetchNote(
      `${isBn ? 'ফেচ সম্পন্ন হয়েছে:' : 'Fetched'} ${res.data.finalUrl} (HTTP ${res.data.status})${res.data.truncated ? ' [truncated]' : ''}`
    );
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            {isBn ? 'ওয়েব ডেভেলপমেন্ট · টেকনিক্যাল এসইও' : 'Web Development · Technical SEO'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'Robots.txt ভ্যালিডেটর' : 'Robots.txt Validator'}
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            {isBn
              ? 'নির্দেশিকা, Allow/Disallow দ্বন্দ্ব ও সাইটম্যাপ URL যাচাই করুন এবং সংশোধিত ফাইল ডাউনলোড করুন।'
              : 'Validate directives, detect conflicting Allow/Disallow rules, and download a clean robots.txt.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setContent(SAMPLE_ROBOTS);
              setFetchNote(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {isBn ? 'স্যাম্পল রিসেট' : 'Reset'}
          </button>
          <button
            type="button"
            onClick={() => {
              setContent('');
              setFetchNote(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" /> {isBn ? 'মুছে ফেলুন' : 'Clear'}
          </button>
          <button
            type="button"
            onClick={() => downloadTxt('robots.txt', content)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> {isBn ? 'robots.txt ডাউনলোড' : 'Download robots.txt'}
          </button>
          <button
            type="button"
            onClick={() => downloadJson('robots-validation-report', report)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
        </div>
      </header>

      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-col sm:flex-row gap-2">
        <input
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="https://example.com/robots.txt"
          className="flex-1 h-9 px-3 text-sm rounded-lg border border-[#E2E8F0]"
        />
        <button
          type="button"
          onClick={() => void handleFetch()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
        >
          <Globe className="w-3.5 h-3.5" /> {loading ? (isBn ? 'লোড হচ্ছে...' : 'Fetching...') : isBn ? 'URL ফেচ করুন' : 'Fetch URL'}
        </button>
      </div>
      {fetchNote && (
        <div className="px-4 py-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#334155]">
          {fetchNote}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
          <label className="text-xs font-semibold text-[#334155]">
            {isBn ? 'robots.txt কনটেন্ট (সম্পাদনাযোগ্য)' : 'robots.txt Content (Editable)'}
          </label>
          <textarea
            rows={14}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            spellCheck={false}
            className="w-full p-3 font-mono text-xs leading-6 rounded-lg border border-[#E2E8F0]"
          />
          <p className="text-[11px] text-[#64748B]">
            {isBn
              ? 'দ্রষ্টব্য: এটি শুধুমাত্র প্রদত্ত robots.txt নিয়ম যাচাই করে; লাইভ সাইট ব্লক/অনুমোদিত কিনা তা অনুমান করে না।'
              : 'Note: This validates only the rules shown above and never assumes live crawler access without fetching the actual site rules.'}
          </p>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              {isBn ? 'ভ্যালিডেশন রিপোর্ট' : 'Validation Report'}
            </h2>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded ${
                report.valid ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
              }`}
            >
              {report.valid ? (isBn ? 'সিনট্যাক্স বৈধ' : 'Valid Syntax') : isBn ? 'ত্রুটি পাওয়া গেছে' : 'Errors Found'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-lg font-bold text-[#0F172A]">{report.directivesCount}</p>
              <p className="text-[11px] text-[#64748B]">{isBn ? 'নির্দেশিকা' : 'Directives'}</p>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-lg font-bold text-[#0F172A]">{report.userAgents.length}</p>
              <p className="text-[11px] text-[#64748B]">{isBn ? 'ইউজার-এজেন্ট' : 'User-agents'}</p>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-lg font-bold text-[#0F172A]">{report.sitemaps.length}</p>
              <p className="text-[11px] text-[#64748B]">{isBn ? 'সাইটম্যাপ' : 'Sitemaps'}</p>
            </div>
          </div>

          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {report.issues.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-emerald-700 p-3 rounded-lg bg-emerald-50">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {isBn ? 'কোনো সিনট্যাক্স ত্রুটি বা দ্বন্দ্ব পাওয়া যায়নি।' : 'No syntax errors or directive conflicts detected.'}
              </div>
            ) : (
              report.issues.map((issue, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-2 text-xs p-3 rounded-lg border ${
                    issue.level === 'error'
                      ? 'bg-red-50 border-red-200 text-red-800'
                      : issue.level === 'warning'
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-blue-50 border-blue-200 text-blue-800'
                  }`}
                >
                  {issue.level === 'info' ? (
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>
                    <strong>{isBn ? `লাইন ${issue.line}:` : `Line ${issue.line}:`}</strong> {issue.message}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
