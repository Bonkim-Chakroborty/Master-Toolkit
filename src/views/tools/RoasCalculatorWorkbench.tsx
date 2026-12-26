import { useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { calculateFunnelMetrics } from '../../utils/toolkitHelpers';

function fmt(val: number | null, suffix = '', prefix = ''): string {
  if (val === null || !Number.isFinite(val)) return '—';
  return `${prefix}${val.toLocaleString(undefined, { maximumFractionDigits: 2 })}${suffix}`;
}

export function RoasCalculatorWorkbench() {
  const { locale, t } = useI18n();
  const { activeRole, can } = useAuth();
  const allowed = can('tools:marketing') && (activeRole === 'admin_trainer' || activeRole === 'super_admin');

  const [spend, setSpend] = useState('500');
  const [impressions, setImpressions] = useState('25000');
  const [clicks, setClicks] = useState('625');
  const [conversions, setConversions] = useState('25');
  const [revenue, setRevenue] = useState('2000');
  const [marginPercent, setMarginPercent] = useState('45');

  const metrics = useMemo(
    () =>
      calculateFunnelMetrics({
        spend: Number(spend) || 0,
        impressions: Number(impressions) || 0,
        clicks: Number(clicks) || 0,
        conversions: Number(conversions) || 0,
        revenue: Number(revenue) || 0,
        marginPercent: Number(marginPercent) || 0,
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
          <h2 className="text-base font-semibold text-[#0F172A] mt-3">{t.phase2.common.restrictedTitle}</h2>
          <p className="text-sm text-[#475569] mt-2">
            {locale === 'bn'
              ? 'এই ক্যালকুলেটরটি Admin / Trainer ও Super Admin ভূমিকার জন্য সংরক্ষিত।'
              : 'This calculator requires Admin / Trainer or Super Admin access.'}
          </p>
          <p className="text-xs font-mono text-[#64748B] mt-3">Active role: {activeRole}</p>
        </section>
      </div>
    );
  }

  const statCards = [
    { label: 'ROAS', value: fmt(metrics.roas, 'x') },
    { label: 'Break-even ROAS', value: fmt(metrics.breakEvenRoas, 'x') },
    { label: 'Gross Profit', value: fmt(metrics.grossProfit, '', '$') },
    { label: 'CTR', value: fmt(metrics.ctrPercent, '%') },
    { label: 'CPC', value: fmt(metrics.cpc, '', '$') },
    { label: 'CVR', value: fmt(metrics.cvrPercent, '%') },
    { label: 'CPA', value: fmt(metrics.cpa, '', '$') },
    { label: 'AOV', value: fmt(metrics.aov, '', '$') },
    { label: 'CPM', value: fmt(metrics.cpm, '', '$') },
  ];

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <p className="text-xs font-medium text-[#0F766E] mb-1.5">
          {locale === 'bn' ? 'ডিজিটাল মার্কেটিং · ফানেল ম্যাথ' : 'Digital Marketing · Funnel Math'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {locale === 'bn' ? 'ROAS ও ফানেল ক্যালকুলেটর' : 'ROAS & Funnel Calculator'}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
          {locale === 'bn'
            ? 'আপনার নিজস্ব ক্যাম্পেইন সংখ্যা দিয়ে নির্ভুলভাবে CTR, CPC, CPA, CVR, ROAS এবং ব্রেক-ইভেন ROAS হিসাব করুন।'
            : 'Deterministic funnel calculations from your own campaign numbers—zero fabricated benchmarks.'}
        </p>
      </header>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <label className="space-y-1.5 text-xs font-medium text-[#334155]">
          <span>Ad spend ($)</span>
          <input type="number" min="0" value={spend} onChange={(e) => setSpend(e.target.value)} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-[#334155]">
          <span>Impressions</span>
          <input type="number" min="0" value={impressions} onChange={(e) => setImpressions(e.target.value)} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-[#334155]">
          <span>Clicks</span>
          <input type="number" min="0" value={clicks} onChange={(e) => setClicks(e.target.value)} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-[#334155]">
          <span>Conversions (orders/leads)</span>
          <input type="number" min="0" value={conversions} onChange={(e) => setConversions(e.target.value)} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-[#334155]">
          <span>Attributed revenue ($)</span>
          <input type="number" min="0" value={revenue} onChange={(e) => setRevenue(e.target.value)} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-[#334155]">
          <span>Gross margin (%)</span>
          <input type="number" min="0" max="100" value={marginPercent} onChange={(e) => setMarginPercent(e.target.value)} className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm" />
        </label>
      </section>

      <section className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {statCards.map((card) => (
          <div key={card.label} className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <p className="text-xs text-[#64748B]">{card.label}</p>
            <p className="text-xl font-bold text-[#0F172A] tabular-nums mt-1">{card.value}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
