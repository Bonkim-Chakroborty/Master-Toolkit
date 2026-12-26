import { useState } from 'react';
import { Check, Copy, Search } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { SPREADSHEET_ERRORS, SPREADSHEET_FORMULAS } from '../../data/toolkitReferenceData';
import { Button } from '../../components/ui/Button';

export function FormulaStudioWorkbench() {
  const { locale, pick, t } = useI18n();
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = SPREADSHEET_FORMULAS.filter((f) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return `${f.name} ${f.category} ${f.syntax} ${f.description.en} ${f.description.bn}`
      .toLowerCase()
      .includes(q);
  });

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <p className="text-xs font-medium text-[#4338CA] mb-1.5">
          {locale === 'bn' ? 'বেসিক কম্পিউটার ও ট্রেনিং' : 'Basic Computer & Training'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {locale === 'bn' ? 'স্প্রেডশিট ফর্মুলা স্টুডিও' : 'Spreadsheet Formula Studio'}
        </h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
          {locale === 'bn'
            ? 'Excel ও Google Sheets-এর জরুরি ফর্মুলা সিনট্যাক্স, উদাহরণ ও সাধারণ এরর সমাধান।'
            : 'Interactive reference for essential Excel and Google Sheets formulas and error fixes.'}
        </p>
      </header>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={locale === 'bn' ? 'ফর্মুলা খুঁজুন (SUM, IF, XLOOKUP)...' : 'Search formulas (SUM, IF, XLOOKUP)...'}
          aria-label="Search spreadsheet formulas"
          className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 py-2 text-sm text-[#0F172A]"
        />
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((card) => (
          <article key={card.id} className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-base font-bold text-[#0F172A]">{card.name}</h2>
              <span className="px-2 py-0.5 rounded bg-[#F1F5F9] text-[11px] font-medium text-[#475569] uppercase">
                {card.category}
              </span>
            </div>
            <p className="text-sm text-[#334155] leading-relaxed">{pick(card.description)}</p>
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 font-mono text-xs text-[#0F172A] break-all">
              {card.syntax}
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg bg-[#0F172A] text-[#E2E8F0] px-3 py-2">
              <code className="font-mono text-xs break-all">{card.example}</code>
              <Button variant="secondary" size="sm" onClick={() => void handleCopy(card.id, card.example)}>
                {copiedId === card.id ? (
                  <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedId === card.id ? t.phase2.common.copied : t.phase2.common.copy}</span>
              </Button>
            </div>
            <p className="text-xs text-[#64748B]">
              <strong className="text-[#475569]">Tip:</strong> {pick(card.commonMistake)}
            </p>
          </article>
        ))}
      </section>

      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-[#F1F5F9]">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            {locale === 'bn' ? 'সাধারণ ফর্মুলা ত্রুটি সমাধান' : 'Common Formula Error Fixes'}
          </h2>
        </div>
        <table className="w-full min-w-[540px] text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <th className="text-left font-semibold px-5 py-2.5">Error</th>
              <th className="text-left font-semibold px-4 py-2.5">Meaning</th>
              <th className="text-left font-semibold px-4 py-2.5">How to fix</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {SPREADSHEET_ERRORS.map((err) => (
              <tr key={err.code}>
                <td className="px-5 py-3 font-mono font-bold text-[#B91C1C]">{err.code}</td>
                <td className="px-4 py-3 text-[#334155]">{pick(err.meaning)}</td>
                <td className="px-4 py-3 text-[#0F172A]">{pick(err.fix)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
