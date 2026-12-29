import type { StructuredReport } from './exportEngine';

export interface RoasInputsSnapshot {
  spend: string;
  impressions: string;
  clicks: string;
  conversions: string;
  revenue: string;
  marginPercent: string;
}

export interface RoasMetricsSnapshot {
  roas: number | null;
  breakEvenRoas: number | null;
  grossProfit: number | null;
  ctrPercent: number | null;
  cpc: number | null;
  cvrPercent: number | null;
  cpa: number | null;
  aov: number | null;
  cpm: number | null;
}

export interface RoasStatCard {
  id: string;
  label: string;
  value: string;
  formula: string;
}

function fmt(val: number | null, suffix = '', prefix = ''): string {
  if (val === null || !Number.isFinite(val)) return '—';
  return `${prefix}${val.toLocaleString('en-US', { maximumFractionDigits: 2 })}${suffix}`;
}

export function buildRoasViewData(
  locale: 'en' | 'bn',
  inputs: RoasInputsSnapshot,
  metrics: RoasMetricsSnapshot
): {
  statCards: RoasStatCard[];
  summaryText: string;
  report: StructuredReport;
} {
  const isBn = locale === 'bn';

  const statCards: RoasStatCard[] = [
    {
      id: 'roas',
      label: isBn ? 'ROAS (বিজ্ঞাপন আয় অনুপাত)' : 'ROAS',
      value: fmt(metrics.roas, 'x'),
      formula: isBn ? 'মোট আয় ÷ বিজ্ঞাপন খরচ' : 'Revenue ÷ Ad Spend',
    },
    {
      id: 'break_even_roas',
      label: isBn ? 'ব্রেক-ইভেন ROAS' : 'Break-even ROAS',
      value: fmt(metrics.breakEvenRoas, 'x'),
      formula: isBn ? '১ ÷ (মার্জিন % ÷ ১০০)' : '1 ÷ (Margin % ÷ 100)',
    },
    {
      id: 'gross_profit',
      label: isBn ? 'গ্রস প্রফিট' : 'Gross Profit',
      value: fmt(metrics.grossProfit, '', '$'),
      formula: isBn ? '(মোট আয় × মার্জিন) − খরচ' : '(Revenue × Margin) − Spend',
    },
    {
      id: 'ctr',
      label: isBn ? 'CTR (ক্লিক-থ্রু রেট)' : 'CTR',
      value: fmt(metrics.ctrPercent, '%'),
      formula: isBn ? '(ক্লিক ÷ ইমপ্রেশন) × ১০০' : '(Clicks ÷ Impressions) × 100',
    },
    {
      id: 'cpc',
      label: isBn ? 'CPC (প্রতি ক্লিক খরচ)' : 'CPC',
      value: fmt(metrics.cpc, '', '$'),
      formula: isBn ? 'বিজ্ঞাপন খরচ ÷ ক্লিক' : 'Ad Spend ÷ Clicks',
    },
    {
      id: 'cvr',
      label: isBn ? 'CVR (কনভার্সন রেট)' : 'CVR',
      value: fmt(metrics.cvrPercent, '%'),
      formula: isBn ? '(কনভার্সন ÷ ক্লিক) × ১০০' : '(Conversions ÷ Clicks) × 100',
    },
    {
      id: 'cpa',
      label: isBn ? 'CPA (প্রতি কনভার্সন খরচ)' : 'CPA',
      value: fmt(metrics.cpa, '', '$'),
      formula: isBn ? 'বিজ্ঞাপন খরচ ÷ কনভার্সন' : 'Ad Spend ÷ Conversions',
    },
    {
      id: 'aov',
      label: isBn ? 'AOV (গড় অর্ডার মূল্য)' : 'AOV',
      value: fmt(metrics.aov, '', '$'),
      formula: isBn ? 'মোট আয় ÷ কনভার্সন' : 'Revenue ÷ Conversions',
    },
    {
      id: 'cpm',
      label: isBn ? 'CPM (হাজার ইমপ্রেশন খরচ)' : 'CPM',
      value: fmt(metrics.cpm, '', '$'),
      formula: isBn ? '(বিজ্ঞাপন খরচ × ১০০০) ÷ ইমপ্রেশন' : '(Ad Spend × 1000) ÷ Impressions',
    },
  ];

  const summaryText = isBn
    ? [
        'ROAS ও ফানেল হিসাবের সারসংক্ষেপ',
        `খরচ: $${inputs.spend} | আয়: $${inputs.revenue} | মার্জিন: ${inputs.marginPercent}%`,
        `ROAS: ${fmt(metrics.roas, 'x')} | ব্রেক-ইভেন: ${fmt(metrics.breakEvenRoas, 'x')} | গ্রস প্রফিট: ${fmt(metrics.grossProfit, '', '$')}`,
        `CTR: ${fmt(metrics.ctrPercent, '%')} | CPC: ${fmt(metrics.cpc, '', '$')} | CVR: ${fmt(metrics.cvrPercent, '%')} | CPA: ${fmt(metrics.cpa, '', '$')}`,
      ].join('\n')
    : [
        'ROAS & Funnel Calculation Summary',
        `Spend: $${inputs.spend} | Revenue: $${inputs.revenue} | Margin: ${inputs.marginPercent}%`,
        `ROAS: ${fmt(metrics.roas, 'x')} | Break-even: ${fmt(metrics.breakEvenRoas, 'x')} | Gross Profit: ${fmt(metrics.grossProfit, '', '$')}`,
        `CTR: ${fmt(metrics.ctrPercent, '%')} | CPC: ${fmt(metrics.cpc, '', '$')} | CVR: ${fmt(metrics.cvrPercent, '%')} | CPA: ${fmt(metrics.cpa, '', '$')}`,
      ].join('\n');

  const report: StructuredReport = {
    title: isBn ? 'ROAS ও ফানেল ক্যালকুলেশন রিপোর্ট' : 'ROAS & Funnel Calculation Report',
    executiveSummary: summaryText,
    locale,
    sections: [
      {
        heading: isBn ? 'ইনপুট মানসমূহ' : 'Inputs',
        table: {
          headers: isBn ? ['মেট্রিক', 'ইনপুট'] : ['Metric', 'Input'],
          rows: isBn
            ? [
                ['বিজ্ঞাপন খরচ ($)', inputs.spend],
                ['ইমপ্রেশন', inputs.impressions],
                ['ক্লিক', inputs.clicks],
                ['কনভার্সন', inputs.conversions],
                ['মোট আয় ($)', inputs.revenue],
                ['গ্রস মার্জিন (%)', inputs.marginPercent],
              ]
            : [
                ['Ad Spend ($)', inputs.spend],
                ['Impressions', inputs.impressions],
                ['Clicks', inputs.clicks],
                ['Conversions', inputs.conversions],
                ['Revenue ($)', inputs.revenue],
                ['Gross Margin (%)', inputs.marginPercent],
              ],
        },
      },
      {
        heading: isBn ? 'হিসাবকৃত ফলাফল' : 'Calculated Metrics',
        table: {
          headers: isBn ? ['KPI', 'মান', 'সূত্র'] : ['KPI', 'Value', 'Formula'],
          rows: statCards.map((c) => [c.label, c.value, c.formula]),
        },
      },
    ],
  };

  return { statCards, summaryText, report };
}
