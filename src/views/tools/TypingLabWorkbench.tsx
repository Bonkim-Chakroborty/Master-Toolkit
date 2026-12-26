import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { TYPING_PASSAGES } from '../../data/toolkitReferenceData';
import { calculateTypingMetrics } from '../../utils/toolkitHelpers';
import { Button } from '../../components/ui/Button';

export function TypingLabWorkbench() {
  const { locale, pick } = useI18n();
  const [passageId, setPassageId] = useState(
    locale === 'bn' ? 'bn-basic-1' : 'en-office-1'
  );
  const [typed, setTyped] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState<number>(Date.now());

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

  const elapsedSeconds = startedAt ? Math.max(0.5, (now - startedAt) / 1000) : 0;
  const metrics = useMemo(
    () => calculateTypingMetrics(passage.text, typed, elapsedSeconds),
    [passage.text, typed, elapsedSeconds]
  );

  const handleReset = (nextId?: string) => {
    if (nextId) setPassageId(nextId);
    setTyped('');
    setStartedAt(null);
    setNow(Date.now());
  };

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
            ? 'ইংরেজি ও বাংলা অনুচ্ছেদে টাইপিং গতি (WPM) ও নির্ভুলতা মাপুন। লেখা শুরু করলেই টাইমার চালু হবে।'
            : 'Measure live WPM speed and keystroke accuracy across English and Bangla practice passages.'}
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
          <p className="text-xs text-[#64748B]">Net WPM</p>
          <p className="text-2xl font-bold text-[#0F172A] tabular-nums mt-1">{metrics.netWpm}</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs text-[#64748B]">{locale === 'bn' ? 'নির্ভুলতা' : 'Accuracy'}</p>
          <p className="text-2xl font-bold text-[#15803D] tabular-nums mt-1">{metrics.accuracyPercent}%</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs text-[#64748B]">{locale === 'bn' ? 'ভুল অক্ষর' : 'Errors'}</p>
          <p className="text-2xl font-bold text-[#B91C1C] tabular-nums mt-1">{metrics.incorrectChars}</p>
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
              cls = typed[idx] === ch ? 'text-[#15803D] bg-[#DCFCE7]' : 'text-[#B91C1C] bg-[#FEE2E2]';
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
          placeholder={locale === 'bn' ? 'উপরের অনুচ্ছেদটি এখানে টাইপ করুন...' : 'Start typing the passage above...'}
          aria-label="Typing practice input"
          className="w-full rounded-lg border border-[#CBD5E1] p-3 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
        />

        {isComplete && (
          <p className="text-sm font-medium text-[#15803D]">
            {locale === 'bn'
              ? `অনুশীলন সম্পন্ন! গতি: ${metrics.netWpm} WPM, নির্ভুলতা: ${metrics.accuracyPercent}%।`
              : `Drill complete! Final score: ${metrics.netWpm} WPM at ${metrics.accuracyPercent}% accuracy.`}
          </p>
        )}
      </section>
    </div>
  );
}
