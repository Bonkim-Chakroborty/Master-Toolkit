import { useMemo, useState } from 'react';
import { Check, Copy, Lock } from 'lucide-react';
import { TOOL_REGISTRY } from '../../config/toolRegistry';
import { canRoleAccessTool } from '../../utils/toolFilters';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { calculateFunnelMetrics } from '../../utils/toolkitHelpers';
import { copyTextToClipboard } from '../../utils/clipboard';
import { ExportToolbar } from '../../components/export/ExportToolbar';
import type { StructuredReport } from '../../utils/exportEngine';
import { Button } from '../../components/ui/Button';

function fmt(val: number | null, suffix = '', prefix = ''): string {
  if (val === null || !Number.isFinite(val)) return '—';
  return `${prefix}${val.toLocaleString(undefined, { maximumFractionDigits: 2 })}${suffix}`;
}

export function RoasCalculatorWorkbench() {
  const { locale, t } = useI18n();
  const { activeRole } = useAuth();
  const toolSpec = TOOL_REGISTRY.find((item) => item.id === 'campaign-kpi-sheet');
  const allowed = toolSpec ? canRoleAccessTool(activeRole, toolSpec) : false;

  const [spend, setSpend] = useState('500');
  const [impressions, setImpressions] = useState('25000');
  const [clicks, setClicks] = useState('625');
  const [conversions, setConversions] = useState('25');
  const [revenue, setRevenue] = useState('2000');
  const [marginPercent, setMarginPercent] = useState('45');
  const [copyStatus, setCopyStatus] = useState<'idle' | 'ok' | 'err'>('idle');

  const parsedMargin = Number(marginPercent);
  const marginWarning =
    marginPercent !== '' && (!Number.isFinite(parsedMargin) || parsedMargin <= 0 || parsedMargin > 100);

  const metrics = useMemo(
    () =>
      calculateFunnelMetrics({
        spend: Math.max(0, Number(spend) || 0),
        impressions: Math.max(0, Number(impressions) || 0),
        clicks: Math.max(0, Number(clicks) || 0),
        conversions: Math.max(0, Number(conversions) || 0),
        revenue: Math.max(0, Number(revenue) || 0),
        marginPercent: Math.max(0, Math.min(100, Number(marginPercent) || 0)),
      }),
    [spend, impressions, clicks, conversions, revenue, marginPercent]
  );

  if (!allowed) {
    return (
      <div className="space-y-6">
        <header className="pb-5 border-b border-[#E2E8F0]">
          <h1 className="text-2xl font-bold text-[#0F172A]">{t.nav.roasCalc}</h1>
        </header>
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
          <Lock className="w-6 h-6 text-[#B45309] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F172A] mt-3">
            {t.phase2.common.restrictedTitle}
          </h2>
          <p className="text-sm text-[#475569] mt-2">
            {locale === 'bn'
              ? 'এই ক্যালকুলেটরটি Admin / Trainer ও Super Admin ভূমিকার জন্য সংরক্ষিত।'
              : 'This calculator requires Admin / Trainer or Super Admin access.'}
          </p>
          <p className="text-xs font-mono text-[#64748B] mt-3">
            {t.phase2.exports.activeRoleLabel} {activeRole}
          </p>
        </section>
      </div>
    );
  }

  const statCards = [
    { label: 'ROAS', value: fmt(metrics.roas, 'x'), formula: 'Revenue ÷ Ad Spend' },
    { label: locale === 'bn' ? 'ব্রেক-ইভেন ROAS' : 'Break-even ROAS', value: fmt(metrics.breakEvenRoas, 'x'), formula: '1 ÷ (Margin % ÷ 100)' },
    { label: locale === 'bn' ? 'গ্রস প্রফিট' : 'Gross Profit', value: fmt(metrics.grossProfit, '', '$'), formula: '(Revenue × Margin) − Spend' },
    { label: 'CTR', value: fmt(metrics.ctrPercent, '%'), formula: '(Clicks ÷ Impressions) × 100' },
    { label: 'CPC', value: fmt(metrics.cpc, '', '$'), formula: 'Ad Spend ÷ Clicks' },
    { label: 'CVR', value: fmt(metrics.cvrPercent, '%'), formula: '(Conversions ÷ Clicks) × 100' },
    { label: 'CPA', value: fmt(metrics.cpa, '', '$'), formula: 'Ad Spend ÷ Conversions' },
    { label: 'AOV', value: fmt(metrics.aov, '', '$'), formula: 'Revenue ÷ Conversions' },
    { label: 'CPM', value: fmt(metrics.cpm, '', '$'), formula: '(Ad Spend × 1000) ÷ Impressions' },
  ];

  const summaryText = [
    locale === 'bn' ? 'ROAS ও ফানেল হিসাবের সারসংক্ষেপ' : 'ROAS & Funnel Calculation Summary',
    `Spend: $${spend} | Revenue: $${revenue} | Margin: ${marginPercent}%`,
    `ROAS: ${fmt(metrics.roas, 'x')} | Break-even: ${fmt(metrics.breakEvenRoas, 'x')} | Gross Profit: ${fmt(metrics.grossProfit, '', '$')}`,
    `CTR: ${fmt(metrics.ctrPercent, '%')} | CPC: ${fmt(metrics.cpc, '', '$')} | CVR: ${fmt(metrics.cvrPercent, '%')} | CPA: ${fmt(metrics.cpa, '', '$')}`,
  ].join('\n');

  const handleCopySummary = async () => {
    const res = await copyTextToClipboard(summaryText);
    setCopyStatus(res.ok ? 'ok' : 'err');
    window.setTimeout(() => setCopyStatus('idle'), 2000);
  };

  const buildReport = (): StructuredReport => ({
    title: locale === 'bn' ? 'ROAS ও ফানেল ক্যালকুলেশন রিপোর্ট' : 'ROAS & Funnel Calculation Report',
    executiveSummary: summaryText,
    locale,
    sections: [
      {
        heading: locale === 'bn' ? 'ইনপুট মানসমূহ' : 'Inputs',
        table: {
          headers: ['Metric', 'Input'],
          rows: [
            ['Ad Spend ($)', spend],
            ['Impressions', impressions],
            ['Clicks', clicks],
            ['Conversions', conversions],
            ['Revenue ($)', revenue],
            ['Gross Margin (%)', marginPercent],
          ],
        },
      },
      {
        heading: locale === 'bn' ? 'হিসাবকৃত ফলাফল' : 'Calculated Metrics',
        table: {
          headers: ['KPI', 'Value', 'Formula'],
          rows: statCards.map((c) => [c.label, c.value, c.formula]),
        },
      },
    ],
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div>
          <p className="text-xs font-medium text-[#0F766E] mb-1.5">
            {locale === 'bn' ? 'ডিজিটাল মার্কেটিং · ফানেল ম্যাথ' : 'Digital Marketing · Funnel Math'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {locale === 'bn' ? 'ROAS ও ফানেল ক্যালকুলেটর' : 'ROAS & Funnel Calculator'}
          </h1>
          <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
            {locale === 'bn'
              ? 'আপনার নিজস্ব ক্যাম্পেইন সংখ্যা দিয়ে নির্ভুলভাবে CTR, CPC, CPA, CVR, ROAS এবং ব্রেক-ইভেন ROAS হিসাব করুন।'
              : 'Deterministic funnel math from your own campaign inputs — includes formula transparency and exports.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => void handleCopySummary()}>
            {copyStatus === 'ok' ? (
              <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {copyStatus === 'ok'
                ? t.phase2.common.copied
                : copyStatus === 'err'
                  ? locale === 'bn'
                    ? 'কপি ব্যর্থ'
                    : 'Copy failed'
                  : locale === 'bn'
                    ? 'সারসংক্ষেপ কপি'
                    : 'Copy summary'}
            </span>
          </Button>
          <ExportToolbar
            filenameBase="roas-funnel-report"
            buildReport={buildReport}
            jsonPayload={() => ({
              inputs: { spend, impressions, clicks, conversions, revenue, marginPercent },
              metrics,
            })}
          />
        </div>
      </header>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'বিজ্ঞাপন খরচ ($)' : 'Ad spend ($)'}</span>
            <input type="number" min="0" value={spend} onChange={(e) => setSpend(e.target.value)} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'ইমপ্রেশন' : 'Impressions'}</span>
            <input type="number" min="0" value={impressions} onChange={(e) => setImpressions(e.target.value)} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'ক্লিক' : 'Clicks'}</span>
            <input type="number" min="0" value={clicks} onChange={(e) => setClicks(e.target.value)} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'কনভার্সন (অর্ডার/লিড)' : 'Conversions (orders/leads)'}</span>
            <input type="number" min="0" value={conversions} onChange={(e) => setConversions(e.target.value)} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'মোট আয় ($)' : 'Attributed revenue ($)'}</span>
            <input type="number" min="0" value={revenue} onChange={(e) => setRevenue(e.target.value)} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'গ্রস মার্জিন (%)' : 'Gross margin (%)'}</span>
            <input type="number" min="0" max="100" value={marginPercent} onChange={(e) => setMarginPercent(e.target.value)} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
          </label>
        </div>
        {marginWarning && (
          <p className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2">
            {locale === 'bn'
              ? 'সঠিক ব্রেক-ইভেন ROAS হিসাব করতে গ্রস মার্জিন ১% থেকে ১০০%-এর মধ্যে দিন।'
              : 'Enter a gross margin between 1% and 100% to compute break-even ROAS.'}
          </p>
        )}
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {statCards.map((card) => (
          <div key={card.label} className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <p className="text-xs font-medium text-[#64748B]">{card.label}</p>
            <p className="text-xl font-bold text-[#0F172A] tabular-nums mt-1">{card.value}</p>
            <p className="text-[11px] font-mono text-[#94A3B8] mt-1.5">{card.formula}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
