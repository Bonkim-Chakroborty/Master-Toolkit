import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  History,
  Lock,
  Minimize2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { processJsonText } from '../../utils/toolkitHelpers';
import { copyTextToClipboard } from '../../utils/clipboard';
import { downloadTxt } from '../../utils/exportEngine';
import { readJsonStorage, removeStorageKey, writeJsonStorage } from '../../utils/storage';
import { Button } from '../../components/ui/Button';
import { ConfirmInline } from '../../components/ui/ConfirmInline';

const SAMPLE_JSON =
  '{\n  "workspace": "Master Toolkit",\n  "features": ["seo", "woocommerce", "utm"],\n  "active": true\n}';

const HISTORY_STORAGE_KEY = 'master_toolkit_json_history_v1';

interface JsonHistoryEntry {
  id: string;
  label: string;
  savedAt: string;
  content: string;
}

function JsonTreeNode({
  nodeKey,
  value,
  depth = 0,
}: {
  nodeKey?: string;
  value: unknown;
  depth?: number;
}) {
  const [expanded, setExpanded] = useState(depth < 2);
  const isArray = Array.isArray(value);
  const isObj = value !== null && typeof value === 'object';

  if (!isObj) {
    let valClass = 'text-[#0F766E]';
    let display = JSON.stringify(value);
    if (typeof value === 'number') valClass = 'text-[#1D4ED8]';
    else if (typeof value === 'boolean') valClass = 'text-[#7C3AED]';
    else if (value === null) {
      valClass = 'text-[#94A3B8]';
      display = 'null';
    }
    return (
      <div className="font-mono text-xs leading-6 pl-4">
        {nodeKey !== undefined && (
          <span className="text-[#334155] font-medium">&quot;{nodeKey}&quot;: </span>
        )}
        <span className={valClass}>{display}</span>
      </div>
    );
  }

  const entries = isArray
    ? (value as unknown[]).map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>);

  return (
    <div className="font-mono text-xs leading-6">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="inline-flex items-center gap-1 hover:bg-[#F1F5F9] rounded px-1 cursor-pointer text-left"
      >
        {expanded ? (
          <ChevronDown className="w-3 h-3 text-[#64748B]" aria-hidden="true" />
        ) : (
          <ChevronRight className="w-3 h-3 text-[#64748B]" aria-hidden="true" />
        )}
        {nodeKey !== undefined && (
          <span className="text-[#0F172A] font-medium">&quot;{nodeKey}&quot;: </span>
        )}
        <span className="text-[#64748B]">
          {isArray ? `[${entries.length}]` : `{${entries.length}}`}
        </span>
      </button>
      {expanded && entries.length > 0 && (
        <div className="ml-4 border-l border-[#E2E8F0] pl-2">
          {entries.map(([k, v]) => (
            <JsonTreeNode key={k} nodeKey={isArray ? undefined : k} value={v} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

export function JsonFormatterWorkbench() {
  const { locale, t } = useI18n();
  const { activeRole, can } = useAuth();
  const allowed = can('tools:web_dev');

  const [input, setInput] = useState(SAMPLE_JSON);
  const [mode, setMode] = useState<'pretty' | 'minify'>('pretty');
  const [viewMode, setViewMode] = useState<'code' | 'tree'>('code');
  const [indent, setIndent] = useState(2);
  const [sortKeys, setSortKeys] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'ok' | 'err'>('idle');
  const [history, setHistory] = useState<JsonHistoryEntry[]>(() =>
    readJsonStorage<JsonHistoryEntry[]>(HISTORY_STORAGE_KEY, 1, [])
  );
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);

  useEffect(() => {
    writeJsonStorage(HISTORY_STORAGE_KEY, 1, history);
  }, [history]);

  const result = useMemo(
    () => processJsonText(input, { mode, indent, sortKeys }),
    [input, mode, indent, sortKeys]
  );

  const parsedTreeValue = useMemo(() => {
    if (!result.ok || !result.output) return null;
    try {
      return JSON.parse(result.output) as unknown;
    } catch {
      return null;
    }
  }, [result.ok, result.output]);

  const handleCopy = async () => {
    if (!result.ok || !result.output) return;
    const res = await copyTextToClipboard(result.output);
    setCopyStatus(res.ok ? 'ok' : 'err');
    window.setTimeout(() => setCopyStatus('idle'), 2000);
  };

  const handleSaveToHistory = () => {
    if (!result.ok || !result.output) return;
    const snippet = input.trim().replace(/\s+/g, ' ').slice(0, 42);
    const entry: JsonHistoryEntry = {
      id: `json-${Date.now()}`,
      label: snippet || 'JSON snapshot',
      savedAt: new Date().toLocaleTimeString(),
      content: result.output,
    };
    setHistory((prev) => [entry, ...prev].slice(0, 12));
  };

  const handleClearHistory = () => {
    removeStorageKey(HISTORY_STORAGE_KEY);
    setHistory([]);
    setConfirmClearHistory(false);
  };

  if (!allowed) {
    return (
      <div className="space-y-6">
        <header className="pb-5 border-b border-[#E2E8F0]">
          <p className="text-xs font-medium text-[#1D4ED8] mb-1.5">
            {t.nav.webDev}
          </p>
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
          {locale === 'bn' ? 'ওয়েব ডেভেলপমেন্ট · ক্লায়েন্ট-সাইড' : 'Web Development · Client-Side'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {locale === 'bn' ? 'JSON ফরম্যাটার ও ভ্যালিডেটর' : 'JSON Formatter & Validator'}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
          {locale === 'bn'
            ? 'কোনো সার্ভারে ডেটা না পাঠিয়েই ব্রাউজারে নিরাপদে JSON যাচাই, ফরম্যাট, মিনিফাই, ট্রি ভিউ এবং লোকাল হিস্ট্রি সংরক্ষণ করুন।'
            : 'Validate, pretty-print, minify, sort keys, inspect a collapsible tree view, and keep local snapshots in your browser.'}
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

          <div className="inline-flex items-center p-1 bg-[#F1F5F9] rounded-lg border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setViewMode('code')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                viewMode === 'code' ? 'bg-white text-[#0F172A]' : 'text-[#64748B]'
              }`}
            >
              {locale === 'bn' ? 'কোড' : 'Code'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('tree')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                viewMode === 'tree' ? 'bg-white text-[#0F172A]' : 'text-[#64748B]'
              }`}
            >
              {locale === 'bn' ? 'ট্রি ভিউ' : 'Tree View'}
            </button>
          </div>

          {mode === 'pretty' && viewMode === 'code' && (
            <select
              aria-label={locale === 'bn' ? 'ইন্ডেন্টেশন' : 'Indentation'}
              value={indent}
              onChange={(e) => setIndent(Number(e.target.value))}
              className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A]"
            >
              <option value={2}>{locale === 'bn' ? '২ স্পেস' : '2 spaces'}</option>
              <option value={4}>{locale === 'bn' ? '৪ স্পেস' : '4 spaces'}</option>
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
          <Button
            variant="secondary"
            size="sm"
            disabled={!result.ok}
            onClick={handleSaveToHistory}
          >
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{locale === 'bn' ? 'হিস্ট্রিতে রাখুন' : 'Save snapshot'}</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!result.ok}
            onClick={() => void handleCopy()}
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
              {viewMode === 'tree'
                ? locale === 'bn'
                  ? 'কলাপসিবল ট্রি প্রিভিউ'
                  : 'Collapsible Tree Preview'
                : locale === 'bn'
                  ? 'ফরম্যাট করা আউটপুট'
                  : 'Validated Output'}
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
            viewMode === 'tree' ? (
              <div className="p-4 bg-[#FAFAFB] overflow-auto flex-1 max-h-[420px]">
                <JsonTreeNode value={parsedTreeValue} depth={0} />
              </div>
            ) : (
              <pre className="p-4 bg-[#0F172A] text-[#E2E8F0] font-mono text-xs leading-relaxed overflow-auto flex-1 max-h-[420px]">
                {result.output}
              </pre>
            )
          ) : (
            <div className="p-5 bg-[#FEF2F2] text-sm text-[#991B1B] space-y-1 flex-1" role="alert">
              <p className="font-semibold">{result.error?.message}</p>
              {result.error?.line !== null && (
                <p className="font-mono text-xs">
                  {locale === 'bn'
                    ? `লাইন ${result.error?.line}, কলাম ${result.error?.column ?? 1}`
                    : `Line ${result.error?.line}, Column ${result.error?.column ?? 1}`}
                </p>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Local History */}
      {history.length > 0 && (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2">
              <History className="w-4 h-4 text-[#475569]" aria-hidden="true" />
              <span>
                {locale === 'bn' ? 'লোকাল স্ন্যাপশট হিস্ট্রি' : 'Local Snapshot History'} (
                {history.length})
              </span>
            </h2>
            {confirmClearHistory ? (
              <ConfirmInline
                message={
                  locale === 'bn' ? 'সব JSON হিস্ট্রি মুছবেন?' : 'Clear all JSON history?'
                }
                confirmLabel={locale === 'bn' ? 'নিশ্চিত মুছুন' : 'Confirm'}
                cancelLabel={locale === 'bn' ? 'বাতিল' : 'Cancel'}
                onConfirm={handleClearHistory}
                onCancel={() => setConfirmClearHistory(false)}
              />
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setConfirmClearHistory(true)}>
                {locale === 'bn' ? 'সব মুছুন' : 'Clear history'}
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
              >
                <button
                  type="button"
                  onClick={() => setInput(item.content)}
                  className="min-w-0 text-left flex-1 cursor-pointer"
                >
                  <p className="font-mono text-xs text-[#0F172A] truncate">{item.label}</p>
                  <p className="text-[11px] text-[#64748B]">{item.savedAt}</p>
                </button>
                <button
                  type="button"
                  onClick={() => setHistory((prev) => prev.filter((h) => h.id !== item.id))}
                  aria-label={locale === 'bn' ? 'মুছুন' : 'Delete snapshot'}
                  className="p-1 text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
