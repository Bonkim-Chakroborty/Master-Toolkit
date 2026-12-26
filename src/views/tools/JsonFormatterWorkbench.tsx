import { useMemo, useState } from 'react';
import { Check, Copy, Download, Lock, Minimize2, Sparkles, Trash2 } from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { processJsonText } from '../../utils/toolkitHelpers';
import { downloadTxt } from '../../utils/exportEngine';
import { Button } from '../../components/ui/Button';

const SAMPLE_JSON = '{\n  "workspace": "Master Toolkit",\n  "features": ["seo", "woocommerce", "utm"],\n  "active": true\n}';

export function JsonFormatterWorkbench() {
  const { locale, t } = useI18n();
  const { activeRole, can } = useAuth();
  const allowed = can('tools:web_dev');

  const [input, setInput] = useState(SAMPLE_JSON);
  const [mode, setMode] = useState<'pretty' | 'minify'>('pretty');
  const [indent, setIndent] = useState(2);
  const [sortKeys, setSortKeys] = useState(false);
  const [copied, setCopied] = useState(false);

  const result = useMemo(
    () => processJsonText(input, { mode, indent, sortKeys }),
    [input, mode, indent, sortKeys]
  );

  const handleCopy = async () => {
    if (!result.ok || !result.output) return;
    try {
      await navigator.clipboard.writeText(result.output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  };

  if (!allowed) {
    return (
      <div className="space-y-6">
        <header className="pb-5 border-b border-[#E2E8F0]">
          <p className="text-xs font-medium text-[#1D4ED8] mb-1.5">Web Development</p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {t.nav.jsonFormatter}
          </h1>
        </header>
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
          <div className="w-11 h-11 rounded-lg bg-[#FEF3C7] text-[#B45309] flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-[#0F172A] mt-4">
            {t.phase2.common.restrictedTitle}
          </h2>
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
          {locale === 'bn' ? 'ওয়েব ডেভেলপমেন্ট · ক্লায়েন্ট-সাইড' : 'Web Development · Client-Side'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {locale === 'bn' ? 'JSON ফরম্যাটার ও ভ্যালিডেটর' : 'JSON Formatter & Validator'}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
          {locale === 'bn'
            ? 'কোনো সার্ভারে ডেটা না পাঠিয়েই ব্রাউজারে নিরাপদে JSON যাচাই, ফরম্যাট, মিনিফাই এবং কি-সর্ট করুন।'
            : 'Validate, pretty-print, minify, and sort JSON keys locally in your browser—payloads never leave your device.'}
        </p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-[#F1F5F9] rounded-lg border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setMode('pretty')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
                mode === 'pretty' ? 'bg-white text-[#0F172A]' : 'text-[#64748B]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{locale === 'bn' ? 'প্রিটি' : 'Pretty'}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('minify')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer inline-flex items-center gap-1.5 ${
                mode === 'minify' ? 'bg-white text-[#0F172A]' : 'text-[#64748B]'
              }`}
            >
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{locale === 'bn' ? 'মিনিফাই' : 'Minify'}</span>
            </button>
          </div>

          {mode === 'pretty' && (
            <select
              aria-label="Indentation"
              value={indent}
              onChange={(e) => setIndent(Number(e.target.value))}
              className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A]"
            >
              <option value={2}>2 spaces</option>
              <option value={4}>4 spaces</option>
            </select>
          )}

          <label className="inline-flex items-center gap-2 text-xs text-[#334155] px-2 cursor-pointer">
            <input
              type="checkbox"
              checked={sortKeys}
              onChange={(e) => setSortKeys(e.target.checked)}
              className="rounded border-[#CBD5E1]"
            />
            <span>{locale === 'bn' ? 'কি সর্ট করুন' : 'Sort keys A–Z'}</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setInput(SAMPLE_JSON)}>
            {locale === 'bn' ? 'নমুনা' : 'Load sample'}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setInput('')}>
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.phase2.common.clear}</span>
          </Button>
          <Button variant="secondary" size="sm" disabled={!result.ok} onClick={() => void handleCopy()}>
            {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{copied ? t.phase2.common.copied : t.phase2.common.copy}</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={!result.ok}
            onClick={() => downloadTxt('formatted.json', result.output)}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>JSON</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-[#F1F5F9] text-xs font-semibold text-[#475569]">
            {locale === 'bn' ? 'ইনপুট JSON' : 'Input JSON'}
          </div>
          <textarea
            aria-label={locale === 'bn' ? 'ইনপুট JSON' : 'Input JSON'}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={16}
            spellCheck={false}
            placeholder='{"key": "value"}'
            className="w-full p-4 font-mono text-xs text-[#0F172A] leading-relaxed focus:outline-none resize-y flex-1"
          />
        </section>

        <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-[#F1F5F9] flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#475569]">
              {locale === 'bn' ? 'ফরম্যাট করা আউটপুট' : 'Validated Output'}
            </span>
            {result.ok && result.stats ? (
              <span className="font-mono text-[11px] text-[#15803D] tabular-nums">
                {result.stats.keys} keys · depth {result.stats.maxDepth} · {result.stats.bytes} B
              </span>
            ) : (
              <span className="text-[11px] font-medium text-[#B91C1C]">
                {locale === 'bn' ? 'অবৈধ JSON' : 'Invalid JSON'}
              </span>
            )}
          </div>
          {result.ok ? (
            <pre className="p-4 bg-[#0F172A] text-[#E2E8F0] font-mono text-xs leading-relaxed overflow-auto flex-1 max-h-[420px]">
              {result.output}
            </pre>
          ) : (
            <div className="p-5 bg-[#FEF2F2] text-sm text-[#991B1B] space-y-1 flex-1" role="alert">
              <p className="font-semibold">{result.error?.message}</p>
              {result.error?.line !== null && (
                <p className="font-mono text-xs">
                  Line {result.error?.line}, Column {result.error?.column ?? 1}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
