import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Lock, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { buildUtmUrl } from '../../utils/toolkitHelpers';
import { copyTextToClipboard } from '../../utils/clipboard';
import { rowsToCsvString, type StructuredReport } from '../../utils/exportEngine';
import { readJsonStorage, removeStorageKey, writeJsonStorage } from '../../utils/storage';
import { ExportToolbar } from '../../components/export/ExportToolbar';
import { Button } from '../../components/ui/Button';
import { ConfirmInline } from '../../components/ui/ConfirmInline';

interface SavedUtmRow {
  id: string;
  campaign: string;
  source: string;
  medium: string;
  url: string;
}

const STORAGE_KEY = 'master_toolkit_utm_sheet_v1';

export function UtmBuilderWorkbench() {
  const { locale, t } = useI18n();
  const { activeRole, can } = useAuth();
  const allowed = can('tools:marketing');

  const [baseUrl, setBaseUrl] = useState('https://example.com/landing-page');
  const [source, setSource] = useState('facebook');
  const [medium, setMedium] = useState('paid_social');
  const [campaign, setCampaign] = useState('');
  const [term, setTerm] = useState('');
  const [content, setContent] = useState('');
  const [normalizeSlugs, setNormalizeSlugs] = useState(true);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'ok' | 'err'>('idle');
  const [rows, setRows] = useState<SavedUtmRow[]>(() =>
    readJsonStorage<SavedUtmRow[]>(STORAGE_KEY, 1, [])
  );
  const [confirmClearSheet, setConfirmClearSheet] = useState(false);

  useEffect(() => {
    writeJsonStorage(STORAGE_KEY, 1, rows);
  }, [rows]);

  const result = useMemo(
    () => buildUtmUrl({ baseUrl, source, medium, campaign, term, content, normalizeSlugs }),
    [baseUrl, source, medium, campaign, term, content, normalizeSlugs]
  );

  const handleCopy = async (text: string) => {
    const res = await copyTextToClipboard(text);
    setCopyStatus(res.ok ? 'ok' : 'err');
    window.setTimeout(() => setCopyStatus('idle'), 2000);
  };

  const handleAddRow = () => {
    if (!result.ok) return;
    setRows((prev) => [
      {
        id: `${Date.now()}`,
        campaign: campaign.trim(),
        source: source.trim(),
        medium: medium.trim(),
        url: result.url,
      },
      ...prev,
    ]);
  };

  const handleClearSheet = () => {
    removeStorageKey(STORAGE_KEY);
    setRows([]);
    setConfirmClearSheet(false);
  };

  const buildReport = (): StructuredReport => ({
    title: locale === 'bn' ? 'ক্যাম্পেইন UTM লিংক শিট' : 'Campaign UTM Link Sheet',
    locale,
    sections: [
      {
        heading: locale === 'bn' ? 'সংরক্ষিত লিংকসমূহ' : 'Saved Campaign Links',
        table: {
          headers: ['Campaign', 'Source', 'Medium', 'URL'],
          rows: rows.map((r) => [r.campaign, r.source, r.medium, r.url]),
        },
      },
    ],
  });

  if (!allowed) {
    return (
      <div className="space-y-6">
        <header className="pb-5 border-b border-[#E2E8F0]">
          <h1 className="text-2xl font-bold text-[#0F172A]">{t.nav.utmBuilder}</h1>
        </header>
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
          <Lock className="w-6 h-6 text-[#B45309] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F172A] mt-3">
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
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div>
          <p className="text-xs font-medium text-[#0F766E] mb-1.5">
            {locale === 'bn' ? 'ডিজিটাল মার্কেটিং · ট্র্যাকিং' : 'Digital Marketing · Tracking'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {locale === 'bn' ? 'ক্যাম্পেইন UTM বিল্ডার' : 'Campaign UTM Builder'}
          </h1>
          <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
            {locale === 'bn'
              ? 'স্ট্যান্ডার্ড lowercase স্লাগ নিয়ম মেনে যাচাইকৃত ট্র্যাকিং URL তৈরি করুন এবং CSV/JSON/TXT/DOCX-এ এক্সপোর্ট করুন।'
              : 'Compose standardized UTM tracking URLs with local persistence and multi-format exports.'}
          </p>
        </div>

        <ExportToolbar
          filenameBase="utm-campaign-links"
          buildReport={buildReport}
          jsonPayload={() => rows}
          csvOverride={() =>
            rowsToCsvString(
              ['Campaign', 'Source', 'Medium', 'URL'],
              rows.map((r) => [r.campaign, r.source, r.medium, r.url])
            )
          }
          disabled={rows.length === 0}
        />
      </header>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs font-medium text-[#334155] sm:col-span-2">
            <span>{locale === 'bn' ? 'গন্তব্য URL *' : 'Destination URL *'}</span>
            <input
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://example.com/offer"
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>utm_source *</span>
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="facebook, google, newsletter"
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>utm_medium *</span>
            <input
              type="text"
              value={medium}
              onChange={(e) => setMedium(e.target.value)}
              placeholder="paid_social, cpc, email"
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>utm_campaign *</span>
            <input
              type="text"
              value={campaign}
              onChange={(e) => setCampaign(e.target.value)}
              placeholder="spring_sale_2026"
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'utm_content (ঐচ্ছিক)' : 'utm_content (optional)'}</span>
            <input
              type="text"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="carousel_v1"
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'utm_term (ঐচ্ছিক)' : 'utm_term (optional)'}</span>
            <input
              type="text"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="seo audit bangladesh"
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-[#334155] self-end pb-2 cursor-pointer">
            <input
              type="checkbox"
              checked={normalizeSlugs}
              onChange={(e) => setNormalizeSlugs(e.target.checked)}
            />
            <span>
              {locale === 'bn'
                ? 'স্বয়ংক্রিয় lowercase স্লাগ'
                : 'Normalize slugs to lowercase_underscore'}
            </span>
          </label>
        </div>

        {result.warnings.map((w) => (
          <p
            key={w}
            className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2"
          >
            {w}
          </p>
        ))}

        {result.ok ? (
          <div className="rounded-lg bg-[#0F172A] text-[#E2E8F0] p-4 space-y-3">
            <code className="block font-mono text-xs break-all">{result.url}</code>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => void handleCopy(result.url)}>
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
              <Button variant="primary" size="sm" onClick={handleAddRow}>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{locale === 'bn' ? 'তালিকায় যোগ করুন' : 'Add to sheet'}</span>
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#64748B]">{result.error}</p>
        )}
      </section>

      {rows.length > 0 && (
        <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
          <div className="px-5 py-3 border-b border-[#F1F5F9] flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              {locale === 'bn' ? 'সংরক্ষিত ক্যাম্পেইন তালিকা' : 'Saved Campaign Link Sheet'} (
              {rows.length})
            </h2>
            {confirmClearSheet ? (
              <ConfirmInline
                message={
                  locale === 'bn' ? 'সব UTM লিংক মুছবেন?' : 'Clear all saved UTM rows?'
                }
                confirmLabel={locale === 'bn' ? 'নিশ্চিত মুছুন' : 'Confirm'}
                cancelLabel={locale === 'bn' ? 'বাতিল' : 'Cancel'}
                onConfirm={handleClearSheet}
                onCancel={() => setConfirmClearSheet(false)}
              />
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setConfirmClearSheet(true)}>
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{locale === 'bn' ? 'সব মুছুন' : 'Clear sheet'}</span>
              </Button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                  <th className="text-left font-semibold px-4 py-2.5">
                    {locale === 'bn' ? 'ক্যাম্পেইন' : 'Campaign'}
                  </th>
                  <th className="text-left font-semibold px-4 py-2.5">
                    {locale === 'bn' ? 'সোর্স / মিডিয়াম' : 'Source / Medium'}
                  </th>
                  <th className="text-left font-semibold px-4 py-2.5">URL</th>
                  <th className="px-4 py-2.5 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-medium text-[#0F172A]">{r.campaign}</td>
                    <td className="px-4 py-2.5 font-mono text-[#475569]">
                      {r.source} / {r.medium}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[#1D4ED8] break-all max-w-md">
                      {r.url}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        aria-label={locale === 'bn' ? 'সারি মুছুন' : 'Remove row'}
                        onClick={() => setRows((prev) => prev.filter((item) => item.id !== r.id))}
                        className="text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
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
