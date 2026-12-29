import { useEffect, useMemo, useState } from 'react';
import { Download, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { useAuth } from '../../../lib/auth/AuthContext';
import { readScopedJsonStorage, writeScopedJsonStorage } from '../../../lib/workspace/activeWorkspace';
import { downloadCsv, downloadJson, downloadPdf, reportToCsvString } from '../../../utils/exportEngine';
import {
  buildAuditStructuredReport,
  calculateWeightedAuditScore,
  LANDING_PAGE_CRO_ITEMS,
  type CheckState,
} from '../../../utils/marketingTools';

interface SavedCroAudit {
  id: string;
  url: string;
  states: Record<string, CheckState>;
  notes: string;
  scorePercent: number;
  savedAt: string;
}

const STORAGE_KEY = 'master_toolkit_cro_audits_v1';

export function LandingPageCroView() {
  const { locale } = useI18n();
  const { activeWorkspaceId } = useAuth();
  const isBn = locale === 'bn';

  const [url, setUrl] = useState('');
  const [states, setStates] = useState<Record<string, CheckState>>({});
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState<SavedCroAudit[]>(() =>
    readScopedJsonStorage<SavedCroAudit[]>(STORAGE_KEY, activeWorkspaceId, [])
  );

  useEffect(() => {
    setSaved(readScopedJsonStorage<SavedCroAudit[]>(STORAGE_KEY, activeWorkspaceId, []));
  }, [activeWorkspaceId]);

  const score = useMemo(() => calculateWeightedAuditScore(LANDING_PAGE_CRO_ITEMS, states), [states]);

  const report = useMemo(
    () =>
      buildAuditStructuredReport({
        title: isBn ? 'ল্যান্ডিং পেজ CRO চেকলিস্ট রিপোর্ট' : 'Landing Page CRO Audit Report',
        targetUrl: url,
        modeLabel: 'Manual CRO Audit',
        locale,
        items: LANDING_PAGE_CRO_ITEMS,
        states,
        notes,
      }),
    [url, locale, isBn, states, notes]
  );

  const persist = (next: SavedCroAudit[]) => {
    setSaved(next);
    writeScopedJsonStorage(STORAGE_KEY, activeWorkspaceId, next);
  };

  const handleSave = () => {
    const rec: SavedCroAudit = {
      id: `cro-${Date.now()}`,
      url: url.trim() || (isBn ? 'শিরোনামহীন ল্যান্ডিং পেজ' : 'Untitled Landing Page'),
      states,
      notes,
      scorePercent: score.scorePercent,
      savedAt: new Date().toISOString().slice(0, 10),
    };
    persist([rec, ...saved].slice(0, 20));
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            {isBn ? 'ডিজিটাল মার্কেটিং · কনভার্সন অপ্টিমাইজেশন' : 'Digital Marketing · Conversion QA'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'ল্যান্ডিং পেজ CRO চেকলিস্ট' : 'Landing Page CRO Checklist'}
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            {isBn
              ? '১৩টি বিভাগের ওয়েটেড স্কোরিং, সংরক্ষণ এবং PDF/JSON এক্সপোর্ট।'
              : '13-category conversion checklist with weighted scoring, saved audits, and PDF/JSON exports.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setUrl('');
              setStates({});
              setNotes('');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {isBn ? 'রিসেট' : 'Reset'}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> {isBn ? 'অডিট সংরক্ষণ' : 'Save Audit'}
          </button>
          <button
            type="button"
            onClick={() => downloadCsv('landing-page-cro-audit.csv', reportToCsvString(report))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => downloadJson('landing-page-cro-audit', { url, score, states, notes })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button
            type="button"
            onClick={() => void downloadPdf('landing-page-cro-audit', report)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </header>

      <input
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://example.com/landing-page"
        className="w-full h-10 px-3.5 rounded-xl border border-[#E2E8F0] bg-white text-sm"
      />

      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-[#334155]">
            {isBn ? 'সম্পন্ন অগ্রগতি' : 'Audit Progress'}: {score.answeredCount}/{score.totalCount} ({score.progressPercent}%)
          </span>
          <span className="text-[#0F766E]">
            {isBn ? 'ওয়েটেড স্কোর' : 'Weighted Score'}: {score.scorePercent}%
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full bg-[#0F766E] transition-all" style={{ width: `${score.progressPercent}%` }} />
        </div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
        {LANDING_PAGE_CRO_ITEMS.map((item) => {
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
        placeholder={isBn ? 'নোট ও পরবর্তী পদক্ষেপ...' : 'Audit notes & action items...'}
        className="w-full p-3.5 rounded-xl border border-[#E2E8F0] bg-white text-sm"
      />

      {saved.length > 0 && (
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            {isBn ? 'সংরক্ষিত অডিট (ব্রাউজার লোকাল)' : 'Saved Audits (Local Browser)'}
          </h2>
          <div className="space-y-2">
            {saved.map((rec) => (
              <div key={rec.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => {
                    setUrl(rec.url);
                    setStates(rec.states);
                    setNotes(rec.notes);
                  }}
                  className="text-left text-xs font-medium text-[#0F172A] hover:text-[#0F766E] cursor-pointer truncate"
                >
                  {rec.url} · <strong>{rec.scorePercent}%</strong> · <span className="text-[#94A3B8]">{rec.savedAt}</span>
                </button>
                <button
                  type="button"
                  onClick={() => persist(saved.filter((s) => s.id !== rec.id))}
                  className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                  aria-label="Delete saved audit"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
