import { useMemo, useState } from 'react';
import { Check, Copy, Keyboard, Search } from 'lucide-react';
import {
  KEYBOARD_SHORTCUTS,
  SHORTCUT_CATEGORIES,
  type ShortcutCategory,
} from '../../data/shortcutsData';
import { useI18n } from '../../i18n/I18nContext';
import { copyTextToClipboard } from '../../utils/clipboard';
import { ExportToolbar } from '../../components/export/ExportToolbar';
import type { StructuredReport } from '../../utils/exportEngine';

export function ShortcutHandbookView() {
  const { locale, pick } = useI18n();
  const [category, setCategory] = useState<'all' | ShortcutCategory>('all');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyErrorId, setCopyErrorId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return KEYBOARD_SHORTCUTS.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return `${item.keys} ${item.category} ${item.action.en} ${item.action.bn}`
        .toLowerCase()
        .includes(q);
    });
  }, [category, query]);

  const handleCopy = async (id: string, keys: string) => {
    const res = await copyTextToClipboard(keys);
    if (res.ok) {
      setCopyErrorId(null);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    } else {
      setCopyErrorId(id);
      window.setTimeout(() => setCopyErrorId((prev) => (prev === id ? null : prev)), 2500);
    }
  };

  const buildReport = (): StructuredReport => ({
    title: locale === 'bn' ? 'কীবোর্ড শর্টকাট হ্যান্ডবুক' : 'Keyboard Shortcut Handbook',
    locale,
    sections: [
      {
        heading: locale === 'bn' ? 'শর্টকাট তালিকা' : 'Shortcuts',
        table: {
          headers: ['Category', 'Shortcut', 'Action'],
          rows: filtered.map((s) => [s.category, s.keys, pick(s.action)]),
        },
      },
    ],
  });

  const renderKeycaps = (combo: string) =>
    combo.split('+').map((part, idx, arr) => {
      const trimmed = part.trim();
      return (
        <span key={`${trimmed}-${idx}`} className="inline-flex items-center gap-1">
          <kbd className="font-mono text-xs font-semibold text-[#0F172A] bg-[#F8FAFC] border border-[#CBD5E1] rounded px-2 py-0.5 shadow-[0_1px_0_#CBD5E1]">
            {trimmed}
          </kbd>
          {idx < arr.length - 1 && <span className="text-[#94A3B8] text-xs">+</span>}
        </span>
      );
    });

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div>
          <p className="text-xs font-medium text-[#4338CA] mb-1.5">
            {locale === 'bn'
              ? 'কম্পিউটার ও ট্রেনিং · রেফারেন্স'
              : 'Computer & Training · Reference'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {locale === 'bn' ? 'কীবোর্ড শর্টকাট হ্যান্ডবুক' : 'Keyboard Shortcut Handbook'}
          </h1>
          <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
            {locale === 'bn'
              ? 'উইন্ডোজ, ম্যাকওএস, ব্রাউজার, অফিস ও মাস্টার টুলকিটের প্রয়োজনীয় শর্টকাটগুলো দ্রুত খুঁজুন এবং কপি করুন।'
              : 'Search and copy essential keyboard shortcuts across Master Toolkit, Windows, macOS, browsers, and Office/Sheets.'}
          </p>
        </div>
        <ExportToolbar
          filenameBase="keyboard-shortcut-handbook"
          buildReport={buildReport}
          jsonPayload={() => filtered}
        />
      </header>

      {/* Filter Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locale === 'bn'
                ? 'কী কম্বিনেশন বা কাজের নাম লিখুন...'
                : 'Search shortcut keys or action...'
            }
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#4338CA]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
              category === 'all'
                ? 'bg-[#4338CA] text-white border-[#4338CA]'
                : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F8FAFC]'
            }`}
          >
            {locale === 'bn' ? 'সবগুলো' : 'All'} ({KEYBOARD_SHORTCUTS.length})
          </button>
          {SHORTCUT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                category === cat.id
                  ? 'bg-[#4338CA] text-white border-[#4338CA]'
                  : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F8FAFC]'
              }`}
            >
              {pick(cat.label)}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#64748B]">
            <Keyboard className="w-6 h-6 mx-auto mb-2 text-[#94A3B8]" aria-hidden="true" />
            {locale === 'bn'
              ? 'কোনো শর্টকাট পাওয়া যায়নি।'
              : 'No matching shortcuts found.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                  <th className="py-3 px-4">{locale === 'bn' ? 'বিভাগ' : 'Platform'}</th>
                  <th className="py-3 px-4">{locale === 'bn' ? 'কাজের বিবরণ' : 'Action'}</th>
                  <th className="py-3 px-4">{locale === 'bn' ? 'শর্টকাট কী' : 'Keys'}</th>
                  <th className="py-3 px-4 text-right">{locale === 'bn' ? 'কপি' : 'Copy'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-sm">
                {filtered.map((item) => {
                  const catMeta = SHORTCUT_CATEGORIES.find((c) => c.id === item.category);
                  return (
                    <tr key={item.id} className="hover:bg-[#FAFAFB]">
                      <td className="py-3 px-4 whitespace-nowrap text-xs font-medium text-[#475569]">
                        {catMeta ? pick(catMeta.label) : item.category}
                      </td>
                      <td className="py-3 px-4 text-[#0F172A]">{pick(item.action)}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center gap-1">
                          {renderKeycaps(item.keys)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.id, item.keys)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border border-[#E2E8F0] text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          {copiedId === item.id ? (
                            <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {copiedId === item.id
                              ? locale === 'bn'
                                ? 'কপি হয়েছে'
                                : 'Copied'
                              : copyErrorId === item.id
                                ? locale === 'bn'
                                  ? 'ব্যর্থ'
                                  : 'Failed'
                                : locale === 'bn'
                                  ? 'কপি'
                                  : 'Copy'}
                          </span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
