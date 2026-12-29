import { useMemo, useState } from 'react';
import { Check, Copy, Download, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { copyTextToClipboard } from '../../../utils/clipboard';
import { downloadTxt } from '../../../utils/exportEngine';
import { generateFlexboxCode, type FlexConfig } from '../../../utils/webDevTools';

const PRESETS: Array<{ label: string; cfg: FlexConfig }> = [
  {
    label: 'Navbar Split',
    cfg: {
      direction: 'row',
      wrap: 'nowrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      alignContent: 'stretch',
      gap: 12,
      items: [
        { label: 'Brand', grow: 0, shrink: 0, basis: 'auto' },
        { label: 'Nav Links', grow: 1, shrink: 1, basis: 'auto' },
        { label: 'CTA', grow: 0, shrink: 0, basis: 'auto' },
      ],
    },
  },
  {
    label: 'Equal Cards',
    cfg: {
      direction: 'row',
      wrap: 'wrap',
      justifyContent: 'flex-start',
      alignItems: 'stretch',
      alignContent: 'flex-start',
      gap: 16,
      items: [
        { label: 'Card A', grow: 1, shrink: 1, basis: '180px' },
        { label: 'Card B', grow: 1, shrink: 1, basis: '180px' },
        { label: 'Card C', grow: 1, shrink: 1, basis: '180px' },
      ],
    },
  },
];

export function FlexboxGeneratorView() {
  const { locale } = useI18n();
  const isBn = locale === 'bn';
  const [cfg, setCfg] = useState<FlexConfig>(PRESETS[0].cfg);
  const [copied, setCopied] = useState(false);

  const output = useMemo(() => generateFlexboxCode(cfg), [cfg]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            {isBn ? 'ওয়েব ডেভেলপমেন্ট · লেআউট বিল্ডার' : 'Web Development · Layout Builder'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'ফ্লেক্সবক্স জেনারেটর' : 'Flexbox Generator'}
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            {isBn
              ? 'কন্টেইনার ও প্রতিটি আইটেমের flex grow/shrink/basis সেট করে HTML ও CSS জেনারেট করুন।'
              : 'Tune direction, wrap, alignment, gap, and per-item grow/shrink/basis with copy & download output.'}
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
              const r = await copyTextToClipboard(`${output.css}\n\n${output.html}`);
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
            onClick={() => downloadTxt('flexbox-layout.css', output.css)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSS
          </button>
          <button
            type="button"
            onClick={() => downloadTxt('flexbox-layout.html', output.html)}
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
          {(
            [
              ['direction', 'flex-direction', ['row', 'row-reverse', 'column', 'column-reverse']],
              ['wrap', 'flex-wrap', ['nowrap', 'wrap', 'wrap-reverse']],
              ['justifyContent', 'justify-content', ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly']],
              ['alignItems', 'align-items', ['stretch', 'flex-start', 'center', 'flex-end', 'baseline']],
              ['alignContent', 'align-content', ['stretch', 'flex-start', 'center', 'flex-end', 'space-between', 'space-around']],
            ] as const
          ).map(([key, label, options]) => (
            <label key={key} className="block text-xs font-medium space-y-1">
              <span>{label}</span>
              <select
                value={cfg[key]}
                onChange={(e) => setCfg({ ...cfg, [key]: e.target.value })}
                className="w-full h-9 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs"
              >
                {options.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </label>
          ))}
          <label className="block text-xs font-medium space-y-1">
            <span>Gap ({cfg.gap}px)</span>
            <input type="range" min={0} max={48} value={cfg.gap} onChange={(e) => setCfg({ ...cfg, gap: Number(e.target.value) })} className="w-full" />
          </label>
        </section>

        <section className="lg:col-span-8 space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">
                {isBn ? 'ইন্টারেক্টিভ প্রিভিউ' : 'Interactive Preview'}
              </span>
              <button
                type="button"
                onClick={() =>
                  setCfg({
                    ...cfg,
                    items: [...cfg.items, { label: `Item ${cfg.items.length + 1}`, grow: 0, shrink: 1, basis: 'auto' }],
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E2E8F0] text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3 h-3" /> {isBn ? 'আইটেম যোগ' : 'Add Item'}
              </button>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: cfg.direction,
                flexWrap: cfg.wrap,
                justifyContent: cfg.justifyContent,
                alignItems: cfg.alignItems,
                alignContent: cfg.alignContent,
                gap: `${cfg.gap}px`,
              }}
              className="min-h-[150px] p-3 rounded-lg bg-[#F8FAFC] border border-dashed border-[#CBD5E1]"
            >
              {cfg.items.map((item, idx) => (
                <div
                  key={idx}
                  style={{ flex: `${item.grow} ${item.shrink} ${item.basis}` }}
                  className="px-4 py-3 rounded-lg bg-[#EFF6FF] border border-[#93C5FD] text-[#1E40AF] text-xs font-semibold text-center"
                >
                  {item.label}
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-2">
              {cfg.items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                  <input
                    value={item.label}
                    onChange={(e) => setCfg({ ...cfg, items: cfg.items.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it)) })}
                    className="col-span-4 h-8 px-2 rounded border border-[#E2E8F0]"
                  />
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={item.grow}
                    title="flex-grow"
                    onChange={(e) => setCfg({ ...cfg, items: cfg.items.map((it, i) => (i === idx ? { ...it, grow: Number(e.target.value) || 0 } : it)) })}
                    className="col-span-2 h-8 px-2 rounded border border-[#E2E8F0]"
                  />
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={item.shrink}
                    title="flex-shrink"
                    onChange={(e) => setCfg({ ...cfg, items: cfg.items.map((it, i) => (i === idx ? { ...it, shrink: Number(e.target.value) || 0 } : it)) })}
                    className="col-span-2 h-8 px-2 rounded border border-[#E2E8F0]"
                  />
                  <input
                    value={item.basis}
                    title="flex-basis"
                    onChange={(e) => setCfg({ ...cfg, items: cfg.items.map((it, i) => (i === idx ? { ...it, basis: e.target.value } : it)) })}
                    className="col-span-3 h-8 px-2 font-mono rounded border border-[#E2E8F0]"
                  />
                  <button
                    type="button"
                    onClick={() => cfg.items.length > 1 && setCfg({ ...cfg, items: cfg.items.filter((_, i) => i !== idx) })}
                    className="col-span-1 h-8 rounded border border-red-200 text-red-600 inline-flex items-center justify-center cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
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
