import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Eraser, Globe, RotateCcw, Upload } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { downloadCsv, downloadJson, downloadPdf, rowsToCsvString } from '../../../utils/exportEngine';
import { fetchPublicValidatorUrl } from '../../../lib/supabase/trainingApi';
import { validateSitemapXml } from '../../../utils/webDevTools';

const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://example.com/</loc>\n    <lastmod>2026-01-15</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>`;

export function SitemapValidatorView() {
  const { locale } = useI18n();
  const isBn = locale === 'bn';
  const fileRef = useRef<HTMLInputElement>(null);

  const [xml, setXml] = useState(SAMPLE_XML);
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const result = useMemo(() => validateSitemapXml(xml), [xml]);

  const handleFetch = async () => {
    if (!urlInput.trim()) return;
    setLoading(true);
    setNote(null);
    const res = await fetchPublicValidatorUrl(urlInput.trim(), 'sitemap');
    setLoading(false);
    if (!res.ok || !res.data) {
      setNote(res.error ?? 'Failed to fetch sitemap.');
      return;
    }
    setXml(res.data.body);
    setNote(`Fetched ${res.data.finalUrl} (HTTP ${res.data.status})`);
  };

  const handleExportPdf = async () => {
    await downloadPdf('sitemap-validation-report', {
      title: 'XML Sitemap Validation Report',
      subtitle: `Root type: ${result.type} · Entries: ${result.urlCount}`,
      locale,
      executiveSummary: `Valid: ${result.valid ? 'Yes' : 'No'} | Namespace: ${result.namespacePresent ? 'Present' : 'Missing'} | Duplicates: ${result.duplicateUrls.length} | Issues: ${result.issues.length}`,
      sections: [
        {
          heading: 'Validation Issues',
          table: {
            headers: ['Level', 'Line', 'Message'],
            rows: result.issues.length
              ? result.issues.map((i) => [i.level.toUpperCase(), String(i.line), i.message])
              : [['OK', '-', 'No issues detected']],
          },
        },
      ],
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            {isBn ? 'ওয়েব ডেভেলপমেন্ট · টেকনিক্যাল এসইও' : 'Web Development · Technical SEO'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'সাইটম্যাপ ভ্যালিডেটর' : 'Sitemap Validator'}
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            {isBn
              ? 'XML কাঠামো, নেমস্পেস, loc/lastmod/changefreq/priority, ডুপ্লিকেট URL এবং সাইটম্যাপ ইনডেক্স যাচাই করুন।'
              : 'Validate XML structure, namespace, loc, lastmod, changefreq, priority, duplicates, and nested sitemap indexes.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setXml(SAMPLE_XML);
              setNote(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {isBn ? 'স্যাম্পল রিসেট' : 'Reset'}
          </button>
          <button
            type="button"
            onClick={() => {
              setXml('');
              setNote(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" /> {isBn ? 'মুছে ফেলুন' : 'Clear'}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> {isBn ? 'XML আপলোড' : 'Upload XML'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".xml,text/xml,application/xml"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setXml(await f.text());
              if (fileRef.current) fileRef.current.value = '';
            }}
          />
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'sitemap-validation.csv',
                rowsToCsvString(
                  ['Level', 'Line', 'Message'],
                  result.issues.map((i) => [i.level, String(i.line), i.message])
                )
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => downloadJson('sitemap-validation', result)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button
            type="button"
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </header>

      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-col sm:flex-row gap-2">
        <input
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="https://example.com/sitemap.xml"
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
      {note && <div className="px-4 py-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs">{note}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <textarea
          rows={15}
          value={xml}
          onChange={(e) => setXml(e.target.value)}
          spellCheck={false}
          className="w-full p-4 rounded-xl border border-[#E2E8F0] bg-white font-mono text-xs leading-6"
        />

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#0F172A]">
              {isBn ? 'বিশ্লেষণ সারসংক্ষেপ' : 'Validation Summary'}
            </span>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded ${
                result.valid ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
              }`}
            >
              {result.valid ? (isBn ? 'সঠিক XML' : 'Valid XML') : isBn ? 'ত্রুটি পাওয়া গেছে' : 'Errors Found'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-sm font-bold text-[#0F172A]">{result.type}</p>
              <p className="text-[11px] text-[#64748B]">{isBn ? 'রুট টাইপ' : 'Root Type'}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-sm font-bold text-[#0F172A]">{result.urlCount}</p>
              <p className="text-[11px] text-[#64748B]">{isBn ? 'এন্ট্রি' : 'Entries'}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-sm font-bold text-[#0F172A]">{result.duplicateUrls.length}</p>
              <p className="text-[11px] text-[#64748B]">{isBn ? 'ডুপ্লিকেট' : 'Duplicates'}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-sm font-bold text-[#0F172A]">{result.namespacePresent ? (isBn ? 'হ্যাঁ' : 'Yes') : isBn ? 'না' : 'No'}</p>
              <p className="text-[11px] text-[#64748B]">{isBn ? 'নেমস্পেস' : 'Namespace'}</p>
            </div>
          </div>

          {result.nestedSitemaps.length > 0 && (
            <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs space-y-1">
              <p className="font-semibold text-[#1E40AF]">Nested Sitemaps ({result.nestedSitemaps.length})</p>
              {result.nestedSitemaps.map((sm) => (
                <p key={sm} className="font-mono text-[11px] text-[#1D4ED8] break-all">{sm}</p>
              ))}
            </div>
          )}

          <div className="space-y-2 max-h-[260px] overflow-y-auto">
            {result.issues.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-emerald-700 p-3 rounded-lg bg-emerald-50">
                <CheckCircle2 className="w-4 h-4 shrink-0" /> No XML structure or field errors found.
              </div>
            ) : (
              result.issues.map((issue, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-2 text-xs p-2.5 rounded-lg border ${
                    issue.level === 'error'
                      ? 'bg-red-50 border-red-200 text-red-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span><strong>Line {issue.line}:</strong> {issue.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
