import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eraser,
  Monitor,
  Play,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { copyTextToClipboard } from '../../../utils/clipboard';
import { downloadTxt } from '../../../utils/exportEngine';

interface SavedProject {
  id: string;
  name: string;
  html: string;
  css: string;
  js: string;
  updatedAt: string;
}

const STORAGE_KEY = 'master_toolkit_live_preview_projects_v1';

const TEMPLATES: Array<{ id: string; label: string; html: string; css: string; js: string }> = [
  {
    id: 'counter',
    label: 'Interactive Counter Card',
    html: `<main class="card">\n  <h1>Live Counter</h1>\n  <p id="count">0</p>\n  <button id="btn">Increment</button>\n</main>`,
    css: `body { font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 90vh; margin: 0; background: #f8fafc; }\n.card { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 28px 40px; text-align: center; }\n#count { font-size: 40px; font-weight: 700; color: #1d4ed8; margin: 10px 0; }\nbutton { background: #0f172a; color: #fff; border: 0; border-radius: 8px; padding: 10px 18px; cursor: pointer; }`,
    js: `let n = 0;\ndocument.getElementById('btn').addEventListener('click', () => {\n  n += 1;\n  document.getElementById('count').textContent = String(n);\n});`,
  },
  {
    id: 'pricing',
    label: 'Responsive Pricing Grid',
    html: `<section class="grid">\n  <div class="tier"><h3>Starter</h3><p class="price">$19</p><span>Essential tools</span></div>\n  <div class="tier featured"><h3>Pro</h3><p class="price">$49</p><span>Full team suite</span></div>\n</section>`,
    css: `body { font-family: system-ui, sans-serif; margin: 0; padding: 24px; background: #f1f5f9; }\n.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; }\n.tier { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; }\n.featured { border-color: #1d4ed8; }\n.price { font-size: 28px; font-weight: 700; margin: 6px 0; color: #0f172a; }`,
    js: `console.log('Pricing template loaded');`,
  },
];

function buildSandboxedDocument(html: string, css: string, js: string, nonce: string): string {
  // Neutralize closing script tags in user JS to avoid breaking out of the inline script tag
  const safeJs = js.replace(/<\/script>/gi, '<\\/script>');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: https:; font-src data: https:;" />
<style>${css}</style>
</head>
<body>
${html}
<script>
(function () {
  var CHANNEL = ${JSON.stringify(nonce)};
  window.addEventListener('error', function (e) {
    parent.postMessage({ channel: CHANNEL, kind: 'error', message: e.message || 'Runtime error' }, '*');
  });
  window.addEventListener('unhandledrejection', function (e) {
    parent.postMessage({ channel: CHANNEL, kind: 'error', message: String(e.reason || 'Unhandled promise rejection') }, '*');
  });
  try {
    ${safeJs}
  } catch (err) {
    parent.postMessage({ channel: CHANNEL, kind: 'error', message: err && err.message ? err.message : String(err) }, '*');
  }
})();
</script>
</body>
</html>`;
}

export function LiveCodePreviewView() {
  const { locale } = useI18n();
  const isBn = locale === 'bn';

  const [html, setHtml] = useState(TEMPLATES[0].html);
  const [css, setCss] = useState(TEMPLATES[0].css);
  const [js, setJs] = useState(TEMPLATES[0].js);
  const [activeTab, setActiveTab] = useState<'html' | 'css' | 'js'>('html');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [runCount, setRunCount] = useState(1);
  const [errors, setErrors] = useState<string[]>([]);
  const [projectName, setProjectName] = useState('My Sandbox Project');
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedProject[]) : [];
    } catch {
      return [];
    }
  });
  const [copied, setCopied] = useState(false);

  const channelNonce = useMemo(() => `mt-sandbox-${Math.random().toString(36).slice(2, 10)}`, []);
  const [srcDoc, setSrcDoc] = useState(() =>
    buildSandboxedDocument(TEMPLATES[0].html, TEMPLATES[0].css, TEMPLATES[0].js, channelNonce)
  );

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'object') return;
      const payload = event.data as { channel?: string; kind?: string; message?: string };
      if (payload.channel === channelNonce && payload.kind === 'error' && payload.message) {
        setErrors((prev) => [...prev.slice(-4), payload.message!]);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [channelNonce]);

  const handleRun = () => {
    setErrors([]);
    setSrcDoc(buildSandboxedDocument(html, css, js, channelNonce));
    setRunCount((c) => c + 1);
  };

  const handleReset = () => {
    setHtml(TEMPLATES[0].html);
    setCss(TEMPLATES[0].css);
    setJs(TEMPLATES[0].js);
    setErrors([]);
    setSrcDoc(buildSandboxedDocument(TEMPLATES[0].html, TEMPLATES[0].css, TEMPLATES[0].js, channelNonce));
    setRunCount((c) => c + 1);
  };

  const handleClear = () => {
    setHtml('');
    setCss('');
    setJs('');
    setErrors([]);
    setSrcDoc(buildSandboxedDocument('', '', '', channelNonce));
  };

  const combinedExport = `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n<style>\n${css}\n</style>\n</head>\n<body>\n${html}\n<script>\n${js}\n</script>\n</body>\n</html>`;

  const handleSave = () => {
    const next: SavedProject[] = [
      {
        id: `proj-${Date.now()}`,
        name: projectName.trim() || 'Untitled Project',
        html,
        css,
        js,
        updatedAt: new Date().toISOString().slice(0, 10),
      },
      ...savedProjects,
    ].slice(0, 20);
    setSavedProjects(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota
    }
  };

  const viewportWidth =
    viewport === 'mobile' ? '375px' : viewport === 'tablet' ? '768px' : '100%';

  return (
    <div className="space-y-5">
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            {isBn ? 'ওয়েব ডেভেলপমেন্ট · স্যান্ডবক্সড প্লেগ্রাউন্ড' : 'Web Development · Sandboxed Playground'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'লাইভ কোড প্রিভিউ' : 'Live Code Preview'}
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            {isBn
              ? 'ইউজার কোড সম্পূর্ণ বিচ্ছিন্ন sandboxed iframe (allow-scripts শুধুমাত্র, no same-origin)-এ চলে।'
              : 'Runs code strictly inside an isolated sandboxed iframe (allow-scripts only; zero access to parent app, tokens, or APIs).'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRun}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" /> {isBn ? 'রান করুন' : 'Run'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> {isBn ? 'রিসেট' : 'Reset'}
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" /> {isBn ? 'মুছে ফেলুন' : 'Clear'}
          </button>
          <button
            type="button"
            onClick={async () => {
              const r = await copyTextToClipboard(combinedExport);
              if (r.ok) {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {isBn ? 'কপি HTML' : 'Copy HTML'}
          </button>
          <button
            type="button"
            onClick={() => downloadTxt('playground-export.html', combinedExport)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> {isBn ? 'ডাউনলোড' : 'Download'}
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[#64748B]">{isBn ? 'টেমপ্লেট:' : 'Templates:'}</span>
        {TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => {
              setHtml(tpl.html);
              setCss(tpl.css);
              setJs(tpl.js);
              setErrors([]);
              setSrcDoc(buildSandboxedDocument(tpl.html, tpl.css, tpl.js, channelNonce));
              setRunCount((c) => c + 1);
            }}
            className="px-2.5 py-1 rounded-md border border-[#E2E8F0] bg-white text-xs font-medium text-[#334155] hover:border-[#93C5FD] cursor-pointer"
          >
            {tpl.label}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] text-xs w-44 bg-white"
            placeholder="Project name"
          />
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> {isBn ? 'সংরক্ষণ' : 'Save'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col">
          <div className="flex border-b border-[#E2E8F0] bg-[#F8FAFC]">
            {(['html', 'css', 'js'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2.5 text-xs font-semibold uppercase cursor-pointer ${
                  activeTab === tab
                    ? 'bg-white text-[#1D4ED8] border-b-2 border-[#1D4ED8]'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {tab === 'js' ? 'JavaScript' : tab}
              </button>
            ))}
          </div>
          <textarea
            value={activeTab === 'html' ? html : activeTab === 'css' ? css : js}
            onChange={(e) =>
              activeTab === 'html'
                ? setHtml(e.target.value)
                : activeTab === 'css'
                  ? setCss(e.target.value)
                  : setJs(e.target.value)
            }
            rows={18}
            spellCheck={false}
            className="w-full flex-1 p-4 font-mono text-xs leading-6 bg-[#0F172A] text-slate-100 focus:outline-none"
          />
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-2 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#334155]">
              {isBn ? 'বিচ্ছিন্ন স্যান্ডবক্স প্রিভিউ' : 'Sandboxed Preview'}
            </span>
            <div className="flex items-center gap-1">
              {[
                { id: 'desktop', icon: Monitor, label: 'Desktop' },
                { id: 'tablet', icon: Tablet, label: 'Tablet' },
                { id: 'mobile', icon: Smartphone, label: 'Mobile' },
              ].map((v) => {
                const Icon = v.icon;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setViewport(v.id as 'desktop' | 'tablet' | 'mobile')}
                    aria-label={v.label}
                    className={`h-7 w-7 rounded inline-flex items-center justify-center cursor-pointer ${
                      viewport === v.id
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'text-[#64748B] hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex-1 bg-slate-100 p-3 flex justify-center overflow-auto min-h-[360px]">
            <iframe
              key={runCount}
              title="Sandboxed Code Preview"
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
              srcDoc={srcDoc}
              style={{ width: viewportWidth, maxWidth: '100%' }}
              className="bg-white border border-[#CBD5E1] rounded-lg min-h-[340px]"
            />
          </div>
          {errors.length > 0 && (
            <div className="p-3 border-t border-red-200 bg-red-50 space-y-1">
              {errors.map((err, i) => (
                <p key={i} className="text-xs font-mono text-red-700 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {err}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      {savedProjects.length > 0 && (
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            {isBn ? 'সংরক্ষিত প্রজেক্ট (ব্রাউজার লোকাল)' : 'Saved Projects (Local Browser)'}
          </h2>
          <div className="flex flex-wrap gap-2">
            {savedProjects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setProjectName(p.name);
                  setHtml(p.html);
                  setCss(p.css);
                  setJs(p.js);
                  setErrors([]);
                  setSrcDoc(buildSandboxedDocument(p.html, p.css, p.js, channelNonce));
                  setRunCount((c) => c + 1);
                }}
                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-medium hover:border-[#93C5FD] cursor-pointer"
              >
                {p.name} · <span className="text-[#94A3B8]">{p.updatedAt}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
