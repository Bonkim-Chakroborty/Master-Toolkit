import { useMemo, useState } from 'react';
import { Check, Copy, Lock } from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { calculateCssClamp } from '../../utils/toolkitHelpers';
import { copyTextToClipboard } from '../../utils/clipboard';
import { Button } from '../../components/ui/Button';

const TAILWIND_BREAKPOINTS = [
  { prefix: 'base', minWidth: '0px', container: '100%', columns: '4 cols (mobile)' },
  { prefix: 'sm', minWidth: '640px', container: '640px', columns: '6 cols (landscape phone)' },
  { prefix: 'md', minWidth: '768px', container: '768px', columns: '8 cols (tablet)' },
  { prefix: 'lg', minWidth: '1024px', container: '1024px', columns: '12 cols (laptop)' },
  { prefix: 'xl', minWidth: '1280px', container: '1280px', columns: '12 cols (desktop)' },
  { prefix: '2xl', minWidth: '1536px', container: '1536px', columns: '12 cols (wide)' },
];

const CLAMP_PRESETS = [
  { id: 'body', labelEn: 'Body Text', labelBn: 'বডি টেক্সট', property: 'font-size', minPx: 15, maxPx: 18, minVp: 360, maxVp: 1280 },
  { id: 'h1', labelEn: 'Hero H1', labelBn: 'হিরো H1', property: 'font-size', minPx: 28, maxPx: 56, minVp: 375, maxVp: 1440 },
  { id: 'pad', labelEn: 'Section Padding', labelBn: 'সেকশন প্যাডিং', property: 'padding', minPx: 24, maxPx: 80, minVp: 375, maxVp: 1280 },
  { id: 'gap', labelEn: 'Grid Gap', labelBn: 'গ্রিড গ্যাপ', property: 'gap', minPx: 12, maxPx: 32, minVp: 360, maxVp: 1280 },
];

export function BreakpointLabWorkbench() {
  const { locale, t } = useI18n();
  const { activeRole, can } = useAuth();
  const allowed = can('tools:web_dev');

  const [property, setProperty] = useState('font-size');
  const [minPx, setMinPx] = useState(18);
  const [maxPx, setMaxPx] = useState(36);
  const [minViewportPx, setMinViewportPx] = useState(360);
  const [maxViewportPx, setMaxViewportPx] = useState(1280);
  const [rootFontPx, setRootFontPx] = useState(16);
  const [gridCols, setGridCols] = useState(12);
  const [gridGapPx, setGridGapPx] = useState(16);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'ok' | 'err'>('idle');

  const clampResult = useMemo(
    () =>
      calculateCssClamp({
        property,
        minPx,
        maxPx,
        minViewportPx,
        maxViewportPx,
        rootFontPx,
      }),
    [property, minPx, maxPx, minViewportPx, maxViewportPx, rootFontPx]
  );

  const handleCopy = async (text: string) => {
    const res = await copyTextToClipboard(text);
    setCopyStatus(res.ok ? 'ok' : 'err');
    window.setTimeout(() => setCopyStatus('idle'), 2000);
  };

  if (!allowed) {
    return (
      <div className="space-y-6">
        <header className="pb-5 border-b border-[#E2E8F0]">
          <h1 className="text-2xl font-bold text-[#0F172A]">{t.nav.breakpointLab}</h1>
        </header>
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
          <Lock className="w-6 h-6 text-[#B45309] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F172A] mt-3">
            {t.phase2.common.restrictedTitle}
          </h2>
          <p className="text-sm text-[#475569] mt-2">{t.phase2.common.restrictedBody}</p>
          <p className="text-xs font-mono text-[#64748B] mt-3">
            {t.phase2.exports.activeRoleLabel} {activeRole}
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <p className="text-xs font-medium text-[#1D4ED8] mb-1.5">
          {locale === 'bn' ? 'ওয়েব ডেভেলপমেন্ট · CSS ও লেআউট' : 'Web Development · CSS & Layout'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {locale === 'bn' ? 'রেসপন্সিভ গ্রিড ও ব্রেকপয়েন্ট ল্যাব' : 'Responsive Grid & Breakpoint Lab'}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
          {locale === 'bn'
            ? 'Tailwind v4 ব্রেকপয়েন্ট দেখুন, CSS গ্রিড কলাম প্রিভিউ করুন এবং নির্ভুল CSS clamp() ফর্মুলা তৈরি করুন।'
            : 'Calculate mathematically exact fluid CSS clamp() declarations, preview grid columns, and inspect Tailwind v4 breakpoints.'}
        </p>
      </header>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#64748B]">
            {locale === 'bn' ? 'প্রিসেট:' : 'Presets:'}
          </span>
          {CLAMP_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setProperty(preset.property);
                setMinPx(preset.minPx);
                setMaxPx(preset.maxPx);
                setMinViewportPx(preset.minVp);
                setMaxViewportPx(preset.maxVp);
              }}
              className="px-2.5 py-1 text-xs font-medium rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] text-[#334155] cursor-pointer"
            >
              {locale === 'bn' ? preset.labelBn : preset.labelEn}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'CSS প্রপার্টি' : 'CSS Property'}</span>
            <select
              value={property}
              onChange={(e) => setProperty(e.target.value)}
              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A]"
            >
              <option value="font-size">font-size</option>
              <option value="padding">padding</option>
              <option value="gap">gap</option>
              <option value="margin-block">margin-block</option>
            </select>
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'সর্বনিম্ন মান (px)' : 'Min value (px)'}</span>
            <input
              type="number"
              value={minPx}
              onChange={(e) => setMinPx(Number(e.target.value))}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'সর্বোচ্চ মান (px)' : 'Max value (px)'}</span>
            <input
              type="number"
              value={maxPx}
              onChange={(e) => setMaxPx(Number(e.target.value))}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'সর্বনিম্ন ভিউপোর্ট (px)' : 'Min viewport (px)'}</span>
            <input
              type="number"
              value={minViewportPx}
              onChange={(e) => setMinViewportPx(Number(e.target.value))}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'সর্বোচ্চ ভিউপোর্ট (px)' : 'Max viewport (px)'}</span>
            <input
              type="number"
              value={maxViewportPx}
              onChange={(e) => setMaxViewportPx(Number(e.target.value))}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'রুট ফন্ট সাইজ (px)' : 'Root font size (px)'}</span>
            <input
              type="number"
              min={8}
              max={32}
              value={rootFontPx}
              onChange={(e) => setRootFontPx(Number(e.target.value))}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
        </div>

        {clampResult.ok ? (
          <div className="rounded-lg bg-[#0F172A] text-[#E2E8F0] p-4 flex flex-wrap items-center justify-between gap-3">
            <code className="font-mono text-xs sm:text-sm break-all">
              {clampResult.declaration}
            </code>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleCopy(clampResult.declaration)}
            >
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
                    : t.phase2.common.copy}
              </span>
            </Button>
          </div>
        ) : (
          <p className="text-sm text-[#B91C1C]" role="alert">
            {clampResult.error}
          </p>
        )}
      </section>

      {/* Live Grid Column Preview */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            {locale === 'bn' ? 'রেসপন্সিভ গ্রিড কলাম প্রিভিউ' : 'Grid Column Preview'}
          </h2>
          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5">
              <span className="text-[#64748B]">{locale === 'bn' ? 'কলাম:' : 'Cols:'}</span>
              <select
                value={gridCols}
                onChange={(e) => setGridCols(Number(e.target.value))}
                className="h-8 px-2 rounded border border-[#CBD5E1] bg-white"
              >
                {[2, 3, 4, 6, 8, 12].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-[#64748B]">{locale === 'bn' ? 'গ্যাপ (px):' : 'Gap (px):'}</span>
              <input
                type="number"
                min={0}
                max={64}
                value={gridGapPx}
                onChange={(e) => setGridGapPx(Math.max(0, Math.min(64, Number(e.target.value) || 0)))}
                className="w-16 h-8 px-2 rounded border border-[#CBD5E1]"
              />
            </label>
          </div>
        </div>
        <div
          className="grid p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
          style={{
            gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
            gap: `${gridGapPx}px`,
          }}
        >
          {Array.from({ length: gridCols }, (_, i) => (
            <div
              key={i}
              className="h-10 rounded bg-[#DBEAFE] border border-[#93C5FD] flex items-center justify-center font-mono text-[11px] text-[#1D4ED8]"
            >
              {i + 1}
            </div>
          ))}
        </div>
        <code className="block text-xs font-mono text-[#475569]">
          display: grid; grid-template-columns: repeat({gridCols}, minmax(0, 1fr)); gap: {gridGapPx}px;
        </code>
      </section>

      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-[#F1F5F9]">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            {locale === 'bn' ? 'Tailwind v4 ব্রেকপয়েন্ট রেফারেন্স' : 'Tailwind v4 Breakpoint Reference'}
          </h2>
        </div>
        <table className="w-full min-w-[520px] text-sm border-collapse">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#475569]">
              <th className="text-left font-semibold px-5 py-2.5">{locale === 'bn' ? 'প্রিফিক্স' : 'Prefix'}</th>
              <th className="text-left font-semibold px-4 py-2.5">{locale === 'bn' ? 'ন্যূনতম প্রস্থ' : 'Min-width'}</th>
              <th className="text-left font-semibold px-4 py-2.5">{locale === 'bn' ? 'কন্টেইনার' : 'Container'}</th>
              <th className="text-left font-semibold px-4 py-2.5">{locale === 'bn' ? 'সুপারিশকৃত গ্রিড' : 'Recommended Grid'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {TAILWIND_BREAKPOINTS.map((bp) => (
              <tr key={bp.prefix}>
                <td className="px-5 py-2.5 font-mono text-xs font-semibold text-[#1D4ED8]">{bp.prefix}:</td>
                <td className="px-4 py-2.5 font-mono text-xs text-[#0F172A]">{bp.minWidth}</td>
                <td className="px-4 py-2.5 font-mono text-xs text-[#475569]">{bp.container}</td>
                <td className="px-4 py-2.5 text-xs text-[#334155]">{bp.columns}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
