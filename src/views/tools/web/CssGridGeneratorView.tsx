import { useMemo, useState } from 'react';
import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { copyTextToClipboard } from '../../../utils/clipboard';
import { downloadTxt } from '../../../utils/exportEngine';
import { generateCssGridCode, type GridConfig } from '../../../utils/webDevTools';

const PRESETS: Array<{ label: string; cfg: GridConfig }> = [
  {
    label: '3-Col Cards',
    cfg: { columns: 3, rows: 2, colTemplate: 'repeat(3, 1fr)', rowTemplate: 'repeat(2, minmax(84px, auto))', gap: 16, justifyItems: 'stretch', alignItems: 'stretch', tabletColumns: 2, mobileColumns: 1 },
  },
  {
    label: 'Sidebar + Main',
    cfg: { columns: 2, rows: 1, colTemplate: '240px 1fr', rowTemplate: 'minmax(180px, auto)', gap: 20, justifyItems: 'stretch', alignItems: 'stretch', tabletColumns: 1, mobileColumns: 1 },
  },
  {
    label: '4-Col Dashboard',
    cfg: { columns: 4, rows: 2, colTemplate: 'repeat(4, 1fr)', rowTemplate: 'repeat(2, minmax(76px, auto))', gap: 12, justifyItems: 'stretch', alignItems: 'stretch', tabletColumns: 2, mobileColumns: 1 },
  },
];

export function CssGridGeneratorView() {
  const { locale } = useI18n();
  const isBn = locale === 'bn';
  const [cfg, setCfg] = useState<GridConfig>(PRESETS[0].cfg);
  const [copied, setCopied] = useState(false);

  const output = useMemo(() => generateCssGridCode(cfg), [cfg]);
  const combined = `/* CSS */\n${output.css}\n\n<!-- HTML -->\n${output.html}`;
  const items = Array.from({ length: Math.max(1, cfg.columns * cfg.rows) }, (_, i) => i + 1);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            {isBn ? 'ওয়েব ডেভেলপমেন্ট · লেআউট বিল্ডার' : 'Web Development · Layout Builder'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'CSS গ্রিড জেনারেটর' : 'CSS Grid Generator'}
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            {isBn
              ? 'কলাম, রো, টেমপ্লেট, গ্যাপ, অ্যালাইনমেন্ট এবং রেসপন্সিভ ব্রেকপয়েন্ট কনফিগার করে HTML ও CSS তৈরি করুন।'
              : 'Configure columns, rows, track sizing, gap, alignment, and responsive breakpoints with instant HTML/CSS export.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCfg(PRESETS[0].cfg)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {isBn ? 'রিসেট' : 'Reset'}
          </button>
          <button
            type="button"
            onClick={async () => {
              const r = await copyTextToClipboard(combined);
              if (r.ok) {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {isBn ? 'কোড কপি' : 'Copy Code'}
          </button>
          <button
            type="button"
            onClick={() => downloadTxt('css-grid-layout.css', output.css)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSS
          </button>
          <button
            type="button"
            onClick={() => downloadTxt('css-grid-layout.html', output.html)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> HTML
          </button>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => setCfg(p.cfg)}
            className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium hover:border-[#93C5FD] cursor-pointer"
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium space-y-1">
              <span>{isBn ? 'কলাম' : 'Columns'}</span>
              <input
                type="number"
                min={1}
                max={8}
                value={cfg.columns}
                onChange={(e) => {
                  const cols = Math.max(1, Math.min(8, Number(e.target.value) || 1));
                  setCfg({ ...cfg, columns: cols, colTemplate: `repeat(${cols}, 1fr)` });
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0]"
              />
            </label>
            <label className="text-xs font-medium space-y-1">
              <span>{isBn ? 'সারি' : 'Rows'}</span>
              <input
                type="number"
                min={1}
                max={6}
                value={cfg.rows}
                onChange={(e) => {
                  const rows = Math.max(1, Math.min(6, Number(e.target.value) || 1));
                  setCfg({ ...cfg, rows, rowTemplate: `repeat(${rows}, minmax(80px, auto))` });
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0]"
              />
            </label>
          </div>
          <label className="block text-xs font-medium space-y-1">
            <span>grid-template-columns</span>
            <input
              value={cfg.colTemplate}
              onChange={(e) => setCfg({ ...cfg, colTemplate: e.target.value })}
              className="w-full h-9 px-2.5 font-mono text-xs rounded-lg border border-[#E2E8F0]"
            />
          </label>
          <label className="block text-xs font-medium space-y-1">
            <span>grid-template-rows</span>
            <input
              value={cfg.rowTemplate}
              onChange={(e) => setCfg({ ...cfg, rowTemplate: e.target.value })}
              className="w-full h-9 px-2.5 font-mono text-xs rounded-lg border border-[#E2E8F0]"
            />
          </label>
          <label className="block text-xs font-medium space-y-1">
            <span>{isBn ? `গ্যাপ (${cfg.gap}px)` : `Gap (${cfg.gap}px)`}</span>
            <input
              type="range"
              min={0}
              max={48}
              value={cfg.gap}
              onChange={(e) => setCfg({ ...cfg, gap: Number(e.target.value) })}
              className="w-full"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium space-y-1">
              <span>justify-items</span>
              <select
                value={cfg.justifyItems}
                onChange={(e) => setCfg({ ...cfg, justifyItems: e.target.value as GridConfig['justifyItems'] })}
                className="w-full h-9 px-2 rounded-lg border border-[#E2E8F0] bg-white"
              >
                {['stretch', 'start', 'center', 'end'].map((v) => <option key={v}>{v}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium space-y-1">
              <span>align-items</span>
              <select
                value={cfg.alignItems}
                onChange={(e) => setCfg({ ...cfg, alignItems: e.target.value as GridConfig['alignItems'] })}
                className="w-full h-9 px-2 rounded-lg border border-[#E2E8F0] bg-white"
              >
                {['stretch', 'start', 'center', 'end'].map((v) => <option key={v}>{v}</option>)}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium space-y-1">
              <span>{isBn ? 'ট্যাবলেট কলাম (≤1024px)' : 'Tablet cols (≤1024px)'}</span>
              <input
                type="number"
                min={1}
                max={6}
                value={cfg.tabletColumns}
                onChange={(e) => setCfg({ ...cfg, tabletColumns: Math.max(1, Math.min(6, Number(e.target.value) || 1)) })}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0]"
              />
            </label>
            <label className="text-xs font-medium space-y-1">
              <span>{isBn ? 'মোবাইল কলাম (≤640px)' : 'Mobile cols (≤640px)'}</span>
              <input
                type="number"
                min={1}
                max={4}
                value={cfg.mobileColumns}
                onChange={(e) => setCfg({ ...cfg, mobileColumns: Math.max(1, Math.min(4, Number(e.target.value) || 1)) })}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0]"
              />
            </label>
          </div>
        </section>

        <section className="lg:col-span-8 space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
            <p className="text-xs font-semibold text-[#64748B] mb-3">{isBn ? 'লাইভ প্রিভিউ' : 'Live Visual Preview'}</p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: cfg.colTemplate,
                gridTemplateRows: cfg.rowTemplate,
                gap: `${cfg.gap}px`,
                justifyItems: cfg.justifyItems,
                alignItems: cfg.alignItems,
              }}
              className="p-3 rounded-lg bg-[#F8FAFC] border border-dashed border-[#CBD5E1]"
            >
              {items.map((n) => (
                <div
                  key={n}
                  className="min-h-[60px] rounded-lg bg-[#EFF6FF] border border-[#93C5FD] text-[#1E40AF] text-xs font-semibold flex items-center justify-center px-3 py-2"
                >
                  {isBn ? `আইটেম ${n}` : `Item ${n}`}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <pre className="p-4 rounded-xl bg-[#0F172A] text-sky-300 font-mono text-xs leading-5 overflow-x-auto">{output.css}</pre>
            <pre className="p-4 rounded-xl bg-[#0F172A] text-emerald-300 font-mono text-xs leading-5 overflow-x-auto">{output.html}</pre>
          </div>
        </section>
      </div>
    </div>
  );
}
