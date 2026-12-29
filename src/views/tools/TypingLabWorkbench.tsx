import { useEffect, useMemo, useRef, useState } from 'react';
import { History, RotateCcw, Trash2 } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { TYPING_PASSAGES } from '../../data/toolkitReferenceData';
import { calculateTypingMetrics } from '../../utils/toolkitHelpers';
import { readJsonStorage, removeStorageKey, writeJsonStorage } from '../../utils/storage';
import { Button } from '../../components/ui/Button';
import { ConfirmInline } from '../../components/ui/ConfirmInline';

interface TypingHistoryEntry {
  id: string;
  passageId: string;
  passageTitle: string;
  locale: 'en' | 'bn';
  wpm: number;
  accuracy: number;
  errors: number;
  completedAt: string;
}

const HISTORY_KEY = 'master_toolkit_typing_history_v1';

export function TypingLabWorkbench() {
  const { locale, pick } = useI18n();
  const [passageId, setPassageId] = useState(
    locale === 'bn' ? 'bn-basic-1' : 'en-office-1'
  );
  const [typed, setTyped] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState<number>(Date.now());
  const [history, setHistory] = useState<TypingHistoryEntry[]>(() =>
    readJsonStorage<TypingHistoryEntry[]>(HISTORY_KEY, 1, [])
  );
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const recordedRef = useRef(false);

  const passage = useMemo(
    () => TYPING_PASSAGES.find((p) => p.id === passageId) ?? TYPING_PASSAGES[0],
    [passageId]
  );

  const isComplete = typed.length >= passage.text.length && passage.text.length > 0;

  useEffect(() => {
    if (!startedAt || isComplete) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [startedAt, isComplete]);

  useEffect(() => {
    writeJsonStorage(HISTORY_KEY, 1, history);
  }, [history]);

  const elapsedSeconds = startedAt ? Math.max(0.5, (now - startedAt) / 1000) : 0;
  const metrics = useMemo(
    () => calculateTypingMetrics(passage.text, typed, elapsedSeconds),
    [passage.text, typed, elapsedSeconds]
  );

  // Error heatmap: frequency of mistyped expected characters
  const errorHeatmap = useMemo(() => {
    const counts = new Map<string, number>();
    for (let i = 0; i < typed.length && i < passage.text.length; i += 1) {
      if (typed[i] !== passage.text[i]) {
        const expected = passage.text[i] === ' ' ? 'SPACE' : passage.text[i];
        counts.set(expected, (counts.get(expected) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
  }, [passage.text, typed]);

  useEffect(() => {
    if (isComplete && !recordedRef.current) {
      recordedRef.current = true;
      setHistory((prev) =>
        [
          {
            id: `typ-${Date.now()}`,
            passageId: passage.id,
            passageTitle: pick(passage.title),
            locale: passage.locale,
            wpm: metrics.netWpm,
            accuracy: metrics.accuracyPercent,
            errors: metrics.incorrectChars,
            completedAt: new Date().toLocaleString(),
          },
          ...prev,
        ].slice(0, 20)
      );
    }
  }, [isComplete, passage, pick, metrics.netWpm, metrics.accuracyPercent, metrics.incorrectChars]);

  const handleReset = (nextId?: string) => {
    if (nextId) setPassageId(nextId);
    setTyped('');
    setStartedAt(null);
    setNow(Date.now());
    recordedRef.current = false;
  };

  const handleClearHistory = () => {
    removeStorageKey(HISTORY_KEY);
    setHistory([]);
    setConfirmClearHistory(false);
  };

  const avgWpm =
    history.length > 0
      ? Math.round(history.reduce((sum, h) => sum + h.wpm, 0) / history.length)
      : 0;
  const bestWpm = history.length > 0 ? Math.max(...history.map((h) => h.wpm)) : 0;

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <p className="text-xs font-medium text-[#4338CA] mb-1.5">
          {locale === 'bn' ? 'বেসিক কম্পিউটার ও ট্রেনিং' : 'Basic Computer & Training'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {locale === 'bn' ? 'দ্বিভাষিক টাইপিং অনুশীলন ল্যাব' : 'Bilingual Typing Practice Lab'}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
          {locale === 'bn'
            ? 'ইংরেজি ও বাংলা অনুচ্ছেদে টাইপিং গতি (WPM), নির্ভুলতা, ভুল অক্ষরের হিটম্যাপ এবং অগ্রগতির ইতিহাস দেখুন।'
            : 'Measure WPM speed, keystroke accuracy, mistyped-character heatmap, and saved session improvement history.'}
        </p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {TYPING_PASSAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleReset(p.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                p.id === passage.id
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-[#CBD5E1]'
              }`}
            >
              {p.locale.toUpperCase()} · {pick(p.title)}
            </button>
          ))}
        </div>
        <Button variant="secondary" size="sm" onClick={() => handleReset()}>
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{locale === 'bn' ? 'আবার শুরু' : 'Reset'}</span>
        </Button>
      </div>

      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs text-[#64748B]">{locale === 'bn' ? 'নেট WPM' : 'Net WPM'}</p>
          <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1">{metrics.netWpm}</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs text-[#64748B]">{locale === 'bn' ? 'নির্ভুলতা' : 'Accuracy'}</p>
          <p className="text-2xl font-bold text-[#15803D] tabular-nums mt-1">
            {metrics.accuracyPercent}%
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs text-[#64748B]">{locale === 'bn' ? 'ভুল অক্ষর' : 'Errors'}</p>
          <p className="text-2xl font-bold text-[#B91C1C] tabular-nums mt-1">
            {metrics.incorrectChars}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs text-[#64748B]">{locale === 'bn' ? 'সময়' : 'Elapsed'}</p>
          <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1">
            {startedAt ? `${elapsedSeconds.toFixed(0)}s` : '0s'}
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-base leading-relaxed font-medium select-none">
          {passage.text.split('').map((ch, idx) => {
            let cls = 'text-[#64748B]';
            if (idx < typed.length) {
              cls =
                typed[idx] === ch
                  ? 'text-[#15803D] bg-[#DCFCE7]'
                  : 'text-[#B91C1C] bg-[#FEE2E2]';
            }
            return (
              <span key={idx} className={cls}>
                {ch}
              </span>
            );
          })}
        </div>

        <textarea
          rows={4}
          value={typed}
          onChange={(e) => {
            if (!startedAt && e.target.value.length > 0) {
              const t0 = Date.now();
              setStartedAt(t0);
              setNow(t0);
            }
            setTyped(e.target.value);
          }}
          placeholder={
            locale === 'bn'
              ? 'উপরের অনুচ্ছেদটি এখানে টাইপ করুন...'
              : 'Start typing the passage above...'
          }
          aria-label={locale === 'bn' ? 'টাইপিং অনুশীলন ইনপুট' : 'Typing practice input'}
          className="w-full rounded-lg border border-[#CBD5E1] p-3 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
        />

        {isComplete && (
          <p className="text-sm font-medium text-[#15803D]">
            {locale === 'bn'
              ? `অনুশীলন সম্পন্ন! গতি: ${metrics.netWpm} WPM, নির্ভুলতা: ${metrics.accuracyPercent}%। ফলাফল লোকাল ইতিহাসে সংরক্ষিত হয়েছে।`
              : `Drill complete! Final score: ${metrics.netWpm} WPM at ${metrics.accuracyPercent}% accuracy. Saved to local history.`}
          </p>
        )}

        {/* Error Heatmap */}
        {errorHeatmap.length > 0 && (
          <div className="pt-3 border-t border-[#F1F5F9] space-y-2">
            <h2 className="text-xs font-semibold text-[#475569]">
              {locale === 'bn' ? 'সবচেয়ে বেশি ভুল অক্ষর (হিটম্যাপ)' : 'Mistyped Character Heatmap'}
            </h2>
            <div className="flex flex-wrap gap-2">
              {errorHeatmap.map(([char, count]) => (
                <span
                  key={char}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-mono text-[#991B1B]"
                >
                  <strong className="font-bold">{char}</strong>
                  <span className="text-[#B91C1C]">×{count}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Persisted Session History */}
      {history.length > 0 && (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] inline-flex items-center gap-2">
                <History className="w-4 h-4 text-[#4338CA]" aria-hidden="true" />
                <span>
                  {locale === 'bn' ? 'সেশন ইতিহাস ও অগ্রগতি' : 'Session History & Improvement'}
                </span>
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                {locale === 'bn'
                  ? `গড় WPM: ${avgWpm} · সর্বোচ্চ WPM: ${bestWpm} · মোট সেশন: ${history.length}`
                  : `Avg WPM: ${avgWpm} · Best WPM: ${bestWpm} · Sessions: ${history.length}`}
              </p>
            </div>
            {confirmClearHistory ? (
              <ConfirmInline
                message={
                  locale === 'bn'
                    ? 'সব ইতিহাস মুছে ফেলবেন?'
                    : 'Clear all session history?'
                }
                confirmLabel={locale === 'bn' ? 'নিশ্চিত মুছুন' : 'Confirm'}
                cancelLabel={locale === 'bn' ? 'বাতিল' : 'Cancel'}
                onConfirm={handleClearHistory}
                onCancel={() => setConfirmClearHistory(false)}
              />
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setConfirmClearHistory(true)}>
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{locale === 'bn' ? 'ইতিহাস মুছুন' : 'Clear history'}</span>
              </Button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                  <th className="py-2 pr-4">{locale === 'bn' ? 'অনুচ্ছেদ' : 'Passage'}</th>
                  <th className="py-2 pr-4">WPM</th>
                  <th className="py-2 pr-4">{locale === 'bn' ? 'নির্ভুলতা' : 'Accuracy'}</th>
                  <th className="py-2 pr-4">{locale === 'bn' ? 'ভুল' : 'Errors'}</th>
                  <th className="py-2">{locale === 'bn' ? 'সময়' : 'Completed'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {history.slice(0, 10).map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2 pr-4 font-medium text-[#0F172A]">
                      {entry.locale.toUpperCase()} · {entry.passageTitle}
                    </td>
                    <td className="py-2 pr-4 font-mono tabular-nums text-[#4338CA]">
                      {entry.wpm}
                    </td>
                    <td className="py-2 pr-4 tabular-nums text-[#15803D]">{entry.accuracy}%</td>
                    <td className="py-2 pr-4 tabular-nums text-[#B91C1C]">{entry.errors}</td>
                    <td className="py-2 text-[#64748B]">{entry.completedAt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
