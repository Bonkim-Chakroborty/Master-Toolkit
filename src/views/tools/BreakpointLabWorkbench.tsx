import { useMemo, useState } from 'react';
import { Check, Copy, Lock } from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { calculateCssClamp } from '../../utils/toolkitHelpers';
import { Button } from '../../components/ui/Button';

const TAILWIND_BREAKPOINTS = [
  { prefix: 'base', minWidth: '0px', container: '100%', columns: '4 cols (mobile)' },
  { prefix: 'sm', minWidth: '640px', container: '640px', columns: '6 cols (landscape phone)' },
  { prefix: 'md', minWidth: '768px', container: '768px', columns: '8 cols (tablet)' },
  { prefix: 'lg', minWidth: '1024px', container: '1024px', columns: '12 cols (laptop)' },
  { prefix: 'xl', minWidth: '1280px', container: '1280px', columns: '12 cols (desktop)' },
  { prefix: '2xl', minWidth: '1536px', container: '1536px', columns: '12 cols (wide)' },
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
  const [copied, setCopied] = useState(false);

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

  const handleCopy = async () => {
    if (!clampResult.ok) return;
    try {
      await navigator.clipboard.writeText(clampResult.declaration);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  if (!allowed) {
    return (
      <div className="space-y-6">
        <header className="pb-5 border-b border-[#E2E8F0]">
          <h1 className="text-2xl font-bold text-[#0F172A]">{t.nav.breakpointLab}</h1>
        </header>
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
          <Lock className="w-6 h-6 text-[#B45309] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F172A] mt-3">{t.phase2.common.restrictedTitle}</h2>
          <p className="text-sm text-[#475569] mt-2">{t.phase2.common.restrictedBody}</p>
          <p className="text-xs font-mono text-[#64748B] mt-3">Active role: {activeRole}</p>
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
            ? 'Tailwind v4 ব্রেকপয়েন্ট রেফারেন্স দেখুন এবং কপি-রেডি CSS clamp() ফ্লুইড টাইপ/স্পেসিং ফর্মুলা তৈরি করুন।'
            : 'Calculate copy-ready fluid CSS clamp() declarations and inspect Tailwind v4 responsive breakpoints.'}
        </p>
      </header>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>CSS Property</span>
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
            <span>Min value (px)</span>
            <input
              type="number"
              value={minPx}
              onChange={(e) => setMinPx(Number(e.target.value))}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>Max value (px)</span>
            <input
              type="number"
              value={maxPx}
              onChange={(e) => setMaxPx(Number(e.target.value))}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>Min viewport (px)</span>
            <input
              type="number"
              value={minViewportPx}
              onChange={(e) => setMinViewportPx(Number(e.target.value))}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>Max viewport (px)</span>
            <input
              type="number"
              value={maxViewportPx}
              onChange={(e) => setMaxViewportPx(Number(e.target.value))}
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>Root font size (px)</span>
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
            <Button variant="secondary" size="sm" onClick={() => void handleCopy()}>
              {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{copied ? t.phase2.common.copied : t.phase2.common.copy}</span>
            </Button>
          </div>
        ) : (
          <p className="text-sm text-[#B91C1C]" role="alert">
            {clampResult.error}
          </p>
        )}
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
              <th className="text-left font-semibold px-5 py-2.5">Prefix</th>
              <th className="text-left font-semibold px-4 py-2.5">Min-width</th>
              <th className="text-left font-semibold px-4 py-2.5">Container</th>
              <th className="text-left font-semibold px-4 py-2.5">Recommended Grid</th>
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
