import { useEffect, useMemo, useState } from 'react';
import { Download, Info, RotateCcw } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { checkMetaGraphApiStatus } from '../../../lib/supabase/trainingApi';
import { downloadCsv, downloadJson, downloadPdf, reportToCsvString } from '../../../utils/exportEngine';
import {
  buildAuditStructuredReport,
  calculateWeightedAuditScore,
  FACEBOOK_AUDIT_ITEMS,
  type CheckState,
} from '../../../utils/marketingTools';

export function FacebookPageAuditView() {
  const { locale } = useI18n();
  const isBn = locale === 'bn';

  const [pageUrl, setPageUrl] = useState('');
  const [apiStatus, setApiStatus] = useState<string>('Checking official Meta Graph API status...');
  const [states, setStates] = useState<Record<string, CheckState>>({});
  const [manualPostsPerWeek, setManualPostsPerWeek] = useState('');
  const [manualAvgReactions, setManualAvgReactions] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    void checkMetaGraphApiStatus().then((res) => {
      if (res.ok && res.data) {
        setApiStatus(res.data.message);
      } else {
        setApiStatus('Manual audit mode active. No private Facebook data is scraped or fabricated.');
      }
    });
  }, []);

  const score = useMemo(
    () => calculateWeightedAuditScore(FACEBOOK_AUDIT_ITEMS, states),
    [states]
  );

  const report = useMemo(
    () =>
      buildAuditStructuredReport({
        title: isBn ? 'ফেসবুক পেজ অডিট রিপোর্ট' : 'Facebook Page Audit Report',
        targetUrl: pageUrl,
        modeLabel: isBn ? 'ম্যানুয়াল অডিট মোড' : 'Manual Audit Mode',
        locale,
        items: FACEBOOK_AUDIT_ITEMS,
        states,
        notes: [
          manualPostsPerWeek ? `Manually reported posts/week: ${manualPostsPerWeek}` : '',
          manualAvgReactions ? `Manually reported avg reactions/post: ${manualAvgReactions}` : '',
          notes,
        ]
          .filter(Boolean)
          .join('\n'),
      }),
    [pageUrl, locale, isBn, states, manualPostsPerWeek, manualAvgReactions, notes]
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            {isBn ? 'ডিজিটাল মার্কেটিং · সোশ্যাল অডিট' : 'Digital Marketing · Social Audit'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'ফেসবুক পেজ অডিট টুল' : 'Facebook Page Audit Tool'}
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            {isBn
              ? 'স্বচ্ছ ওয়েটেড স্কোরিংসহ ম্যানুয়াল পেজ অডিট। কোনো কাল্পনিক ফলোয়ার বা রিচ দেখানো হয় না।'
              : 'Transparent weighted audit checklist with zero scraping and zero fabricated followers, reach, or engagement.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setPageUrl('');
              setStates({});
              setManualPostsPerWeek('');
              setManualAvgReactions('');
              setNotes('');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {isBn ? 'রিসেট' : 'Reset'}
          </button>
          <button
            type="button"
            onClick={() => downloadCsv('facebook-page-audit.csv', reportToCsvString(report))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => downloadJson('facebook-page-audit', { pageUrl, score, states, manualPostsPerWeek, manualAvgReactions, notes })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button
            type="button"
            onClick={() => void downloadPdf('facebook-page-audit', report)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </header>

      <div className="p-3.5 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] text-xs text-[#115E59] flex items-start gap-2">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{apiStatus}</span>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <input
          value={pageUrl}
          onChange={(e) => setPageUrl(e.target.value)}
          placeholder="https://www.facebook.com/yourpage"
          className="md:col-span-1 h-9 px-3 text-sm rounded-lg border border-[#E2E8F0]"
        />
        <input
          type="number"
          min={0}
          value={manualPostsPerWeek}
          onChange={(e) => setManualPostsPerWeek(e.target.value)}
          placeholder={isBn ? 'সপ্তাহে পোস্ট সংখ্যা (ম্যানুয়াল)' : 'Posts / week (manual optional)'}
          className="h-9 px-3 text-sm rounded-lg border border-[#E2E8F0]"
        />
        <input
          type="number"
          min={0}
          value={manualAvgReactions}
          onChange={(e) => setManualAvgReactions(e.target.value)}
          placeholder={isBn ? 'গড় রিঅ্যাকশন (ম্যানুয়াল)' : 'Avg reactions / post (manual optional)'}
          className="h-9 px-3 text-sm rounded-lg border border-[#E2E8F0]"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <p className="text-xs text-[#64748B]">{isBn ? 'ওয়েটেড স্কোর' : 'Weighted Score'}</p>
          <p className="text-2xl font-bold text-[#0F766E] mt-1">{score.scorePercent}%</p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <p className="text-xs text-[#64748B]">{isBn ? 'উত্তীর্ণ' : 'Passed'}</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{score.passCount}</p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <p className="text-xs text-[#64748B]">{isBn ? 'ব্যর্থ' : 'Failed'}</p>
          <p className="text-2xl font-bold text-red-600 mt-1">{score.failCount}</p>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <p className="text-xs text-[#64748B]">{isBn ? 'অগ্রগতি' : 'Completed'}</p>
          <p className="text-2xl font-bold text-[#0F172A] mt-1">{score.progressPercent}%</p>
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
        {FACEBOOK_AUDIT_ITEMS.map((item) => {
          const st = states[item.id];
          return (
            <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase text-[#0F766E]">
                  {item.category} · Weight {item.weight}
                </p>
                <p className="text-sm font-medium text-[#0F172A] mt-0.5">
                  {isBn ? item.label.bn : item.label.en}
                </p>
                {st === 'fail' && (
                  <p className="text-xs text-red-700 mt-1">
                    {isBn ? item.recommendation.bn : item.recommendation.en}
                  </p>
                )}
              </div>
              <div className="flex gap-1.5 shrink-0">
                {(['pass', 'fail', 'na'] as CheckState[]).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setStates((prev) => ({ ...prev, [item.id]: val }))}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold uppercase cursor-pointer ${
                      st === val
                        ? val === 'pass'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : val === 'fail'
                            ? 'bg-red-600 text-white border-red-600'
                            : 'bg-slate-600 text-white border-slate-600'
                        : 'bg-white text-[#475569] border-[#E2E8F0]'
                    }`}
                  >
                    {val === 'na' ? 'N/A' : val}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <textarea
        rows={3}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder={isBn ? 'অতিরিক্ত পর্যবেক্ষণ বা ম্যানুয়াল নোট...' : 'Additional observations or manual audit notes...'}
        className="w-full p-3.5 rounded-xl border border-[#E2E8F0] bg-white text-sm"
      />
    </div>
  );
}
