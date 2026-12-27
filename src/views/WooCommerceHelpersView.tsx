import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  WOO_HOOKS_REFERENCE,
  WOO_MIGRATION_CHECKLIST,
  WOO_SHORTCODES_REFERENCE,
} from '../data/woocommerceData';
import { useAuth } from '../lib/auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import {
  saveWorkspaceArtifact,
  type WorkspaceArtifactRow,
} from '../lib/supabase/artifacts';
import {
  formatWooProductsToCsv,
  parseWooCsvText,
  validateWooProducts,
  type WooProductRow,
  type WooProductType,
} from '../utils/wooCsvFormatter';
import { copyTextToClipboard } from '../utils/clipboard';
import { readJsonStorage, removeStorageKey, writeJsonStorage } from '../utils/storage';
import {
  downloadCsv,
  slugifyFilename,
  type StructuredReport,
} from '../utils/exportEngine';
import { Button } from '../components/ui/Button';
import { ExportToolbar } from '../components/export/ExportToolbar';

type WooTab = 'csv' | 'hooks' | 'shortcodes' | 'migration';

function emptyProduct(idx: number): WooProductRow {
  return {
    id: `row-${Date.now()}-${idx}`,
    sku: '',
    name: '',
    type: 'simple',
    regularPrice: '',
    salePrice: '',
    categories: '',
    stock: '',
    published: '1',
    shortDescription: '',
  };
}

const DRAFT_STORAGE_KEY = 'master_toolkit_woocommerce_draft_v1';

interface WooDraftState {
  catalogName: string;
  rows: WooProductRow[];
  checkedMig: Record<string, boolean>;
}

function isWooDraft(value: unknown): value is WooDraftState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Partial<WooDraftState>;
  return typeof obj.catalogName === 'string' && Array.isArray(obj.rows) && obj.rows.length > 0;
}

interface WooCommerceHelpersViewProps {
  loadedArtifact?: WorkspaceArtifactRow | null;
  onClearLoadedArtifact?: () => void;
}

export function WooCommerceHelpersView({
  loadedArtifact,
  onClearLoadedArtifact,
}: WooCommerceHelpersViewProps = {}) {
  const { t, pick, locale } = useI18n();
  const { can, user } = useAuth();
  const allowed = can('tools:web_dev');

  const [initialDraft] = useState<WooDraftState>(() =>
    readJsonStorage<WooDraftState>(
      DRAFT_STORAGE_KEY,
      1,
      { catalogName: '', rows: [emptyProduct(1)], checkedMig: {} },
      isWooDraft
    )
  );
  const [tab, setTab] = useState<WooTab>('csv');
  const [catalogName, setCatalogName] = useState(initialDraft.catalogName);
  const [rows, setRows] = useState<WooProductRow[]>(
    initialDraft.rows.length > 0 ? initialDraft.rows : [emptyProduct(1)]
  );
  const [pasteText, setPasteText] = useState('');
  const [pasteFeedback, setPasteFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [hookQuery, setHookQuery] = useState('');
  const [hookKind, setHookKind] = useState<'all' | 'action' | 'filter'>('all');
  const [shortcodeQuery, setShortcodeQuery] = useState('');
  const [checkedMig, setCheckedMig] = useState<Record<string, boolean>>(
    initialDraft.checkedMig ?? {}
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [confirmResetCatalog, setConfirmResetCatalog] = useState(false);

  useEffect(() => {
    if (!loadedArtifact || loadedArtifact.artifact_type !== 'woo_catalog') return;
    const payload = loadedArtifact.payload as Record<string, unknown> | null;
    if (!payload || typeof payload !== 'object') return;
    if (typeof payload.catalogName === 'string') setCatalogName(payload.catalogName);
    if (Array.isArray(payload.rows) && payload.rows.length > 0) {
      setRows(payload.rows as WooProductRow[]);
    }
    if (payload.checkedMig && typeof payload.checkedMig === 'object') {
      setCheckedMig(payload.checkedMig as Record<string, boolean>);
    }
    setTab('csv');
    onClearLoadedArtifact?.();
  }, [loadedArtifact, onClearLoadedArtifact]);

  useEffect(() => {
    writeJsonStorage(DRAFT_STORAGE_KEY, 1, { catalogName, rows, checkedMig });
  }, [catalogName, checkedMig, rows]);

  const issues = useMemo(() => validateWooProducts(rows), [rows]);
  const formattedCsv = useMemo(() => formatWooProductsToCsv(rows), [rows]);

  const filteredHooks = useMemo(() => {
    const q = hookQuery.trim().toLowerCase();
    return WOO_HOOKS_REFERENCE.filter((h) => {
      if (hookKind !== 'all' && h.kind !== hookKind) return false;
      if (!q) return true;
      return `${h.name} ${h.area} ${h.description.en} ${h.description.bn}`
        .toLowerCase()
        .includes(q);
    });
  }, [hookQuery, hookKind]);

  const filteredShortcodes = useMemo(() => {
    const q = shortcodeQuery.trim().toLowerCase();
    return WOO_SHORTCODES_REFERENCE.filter((s) => {
      if (!q) return true;
      return `${s.tag} ${s.attributes} ${s.description.en} ${s.description.bn}`
        .toLowerCase()
        .includes(q);
    });
  }, [shortcodeQuery]);

  if (!allowed) {
    return (
      <div className="p-8 bg-white border border-[#E2E8F0] rounded-xl text-center max-w-xl mx-auto mt-6">
        <div className="w-10 h-10 rounded-lg bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center mx-auto mb-3">
          <Lock className="w-5 h-5" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-semibold text-[#0F172A]">
          {t.phase2.common.restrictedTitle}
        </h1>
        <p className="text-sm text-[#475569] mt-2 leading-relaxed">
          {t.phase2.common.restrictedBody}
        </p>
      </div>
    );
  }

  const updateRow = (id: string, patch: Partial<WooProductRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const handleParsePaste = () => {
    const parsed = parseWooCsvText(pasteText);
    if (parsed.length > 0) {
      setRows(parsed);
      setPasteText('');
      setPasteFeedback({
        tone: 'ok',
        text:
          locale === 'bn'
            ? `${parsed.length}টি প্রোডাক্ট সারি সফলভাবে ইমপোর্ট হয়েছে।`
            : `Imported ${parsed.length} product row${parsed.length === 1 ? '' : 's'}.`,
      });
    } else {
      setPasteFeedback({
        tone: 'err',
        text:
          locale === 'bn'
            ? 'সঠিক CSV হেডার (যেমন SKU, Name, Regular price) এবং অন্তত একটি ডেটা সারি দিন।'
            : 'Include a recognized CSV header row (e.g., SKU, Name, Regular price) and at least one product row.',
      });
    }
  };

  const handleCopy = async (id: string, text: string) => {
    setCopyError(null);
    const res = await copyTextToClipboard(text);
    if (res.ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } else {
      setCopyError(
        locale === 'bn'
          ? 'ক্লিপবোর্ডে কপি করা যায়নি। অনুগ্রহ করে ম্যানুয়ালি সিলেক্ট করে কপি করুন।'
          : 'Could not copy to clipboard. Please select and copy manually.'
      );
    }
  };

  const handleResetCatalog = () => {
    setCatalogName('');
    setRows([emptyProduct(1)]);
    setCheckedMig({});
    setPasteText('');
    setPasteFeedback(null);
    removeStorageKey(DRAFT_STORAGE_KEY);
    setConfirmResetCatalog(false);
  };

  const migDoneCount = WOO_MIGRATION_CHECKLIST.filter((i) => checkedMig[i.id]).length;

  const buildReport = (): StructuredReport => ({
    title: catalogName.trim()
      ? `${catalogName.trim()} — WooCommerce Catalog`
      : t.phase2.woocommerce.title,
    preparedBy: user?.fullName || user?.email || 'Master All-in-One Toolkit',
    generatedAt: new Date().toISOString().slice(0, 10),
    locale,
    sections: [
      {
        heading: t.phase2.woocommerce.tabs.csv,
        table: {
          headers: ['SKU', 'Name', 'Type', 'Regular', 'Sale', 'Stock', 'Categories'],
          rows: rows.map((r) => [
            r.sku,
            r.name,
            r.type,
            r.regularPrice,
            r.salePrice,
            r.stock,
            r.categories,
          ]),
        },
      },
      {
        heading: t.phase2.woocommerce.tabs.migration,
        bullets: WOO_MIGRATION_CHECKLIST.map(
          (item) => `[${checkedMig[item.id] ? 'PASS' : 'PENDING'}] ${pick(item.title)}`
        ),
      },
    ],
  });

  const handleSave = async () => {
    const res = await saveWorkspaceArtifact({
      toolSlug: 'woocommerce-helpers',
      artifactType: 'woo_catalog',
      title: catalogName.trim() || `WooCommerce Catalog (${rows.length} rows)`,
      locale,
      payload: {
        catalogName,
        rows: rows.map((r) => ({ ...r })),
        checkedMig,
      },
    });
    if (res.ok) return { ok: true };
    if (res.errorCode === 'migration_missing') {
      return { ok: false, hint: t.phase2.common.saveMigrationHint };
    }
    if (res.errorCode === 'no_workspace') {
      return { ok: false, hint: t.phase2.common.saveNoWorkspaceHint };
    }
    if (res.errorCode === 'unauthenticated') {
      return { ok: false, hint: t.phase2.common.saveSignInHint };
    }
    return { ok: false, hint: res.errorMessage };
  };

  const tabs: { id: WooTab; label: string }[] = [
    { id: 'csv', label: t.phase2.woocommerce.tabs.csv },
    { id: 'hooks', label: t.phase2.woocommerce.tabs.hooks },
    { id: 'shortcodes', label: t.phase2.woocommerce.tabs.shortcodes },
    {
      id: 'migration',
      label: `${t.phase2.woocommerce.tabs.migration} (${migDoneCount}/${WOO_MIGRATION_CHECKLIST.length})`,
    },
  ];

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#E2E8F0] space-y-4">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-[#1D4ED8] mb-1.5">
            {t.phase2.woocommerce.eyebrow}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {t.phase2.woocommerce.title}
          </h1>
          <p className="text-sm text-[#475569] mt-1.5 leading-relaxed">
            {t.phase2.woocommerce.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ExportToolbar
            filenameBase={catalogName.trim() ? `${catalogName}-woocommerce` : 'woocommerce-catalog'}
            buildReport={buildReport}
            csvOverride={() => formattedCsv}
            jsonPayload={() => ({ catalogName, rows, checkedMig })}
            onSave={handleSave}
          />
          {confirmResetCatalog ? (
            <div className="flex items-center gap-1.5">
              <Button variant="danger" size="sm" onClick={handleResetCatalog}>
                {locale === 'bn' ? 'রিসেট নিশ্চিত' : 'Confirm reset'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmResetCatalog(false)}>
                {locale === 'bn' ? 'বাতিল' : 'Cancel'}
              </Button>
            </div>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setConfirmResetCatalog(true)}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.phase2.common.clear}</span>
            </Button>
          )}
        </div>
      </header>
      {copyError && (
        <p role="alert" className="text-xs text-[#B91C1C]">
          {copyError}
        </p>
      )}

      {/* Tabs */}
      <div role="tablist" className="flex flex-wrap gap-1 border-b border-[#E2E8F0]">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'border-[#1D4ED8] text-[#1D4ED8]'
                  : 'border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Product CSV Formatter */}
      {tab === 'csv' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label htmlFor="woo-catalog-name" className="block text-xs font-medium text-[#334155] mb-1.5">
                {t.phase2.common.clientNameLabel}
              </label>
              <input
                id="woo-catalog-name"
                type="text"
                value={catalogName}
                onChange={(e) => setCatalogName(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label htmlFor="woo-paste" className="block text-xs font-medium text-[#334155] mb-1.5">
                {t.phase2.woocommerce.csvPasteLabel}
              </label>
              <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                <textarea
                  id="woo-paste"
                  rows={3}
                  value={pasteText}
                  onChange={(e) => {
                    setPasteText(e.target.value);
                    if (pasteFeedback) setPasteFeedback(null);
                  }}
                  placeholder={t.phase2.woocommerce.csvPastePlaceholder}
                  className="flex-1 min-h-[76px] px-3 py-2 text-xs font-mono leading-relaxed bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8] resize-y"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleParsePaste}
                  disabled={!pasteText.trim()}
                  className="shrink-0"
                >
                  {t.phase2.woocommerce.csvParseButton}
                </Button>
              </div>
              {pasteFeedback && (
                <p
                  role={pasteFeedback.tone === 'err' ? 'alert' : 'status'}
                  className={`mt-1.5 text-xs ${
                    pasteFeedback.tone === 'ok' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {pasteFeedback.text}
                </p>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left min-w-[820px]">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">{t.phase2.woocommerce.csvCols.sku}</th>
                    <th className="py-2.5 px-3 font-medium">{t.phase2.woocommerce.csvCols.name}</th>
                    <th className="py-2.5 px-3 font-medium">{t.phase2.woocommerce.csvCols.type}</th>
                    <th className="py-2.5 px-3 font-medium">{t.phase2.woocommerce.csvCols.regularPrice}</th>
                    <th className="py-2.5 px-3 font-medium">{t.phase2.woocommerce.csvCols.salePrice}</th>
                    <th className="py-2.5 px-3 font-medium">{t.phase2.woocommerce.csvCols.stock}</th>
                    <th className="py-2.5 px-3 font-medium">{t.phase2.woocommerce.csvCols.categories}</th>
                    <th className="py-2.5 px-3 font-medium">{t.phase2.woocommerce.csvCols.shortDescription}</th>
                    <th className="py-2.5 px-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.sku}
                          onChange={(e) => updateRow(row.id, { sku: e.target.value })}
                          placeholder="SKU-001"
                          className="w-24 h-8 px-2 border border-[#E2E8F0] rounded focus:outline-none focus:border-[#1D4ED8] font-mono"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.name}
                          onChange={(e) => updateRow(row.id, { name: e.target.value })}
                          placeholder={t.phase2.woocommerce.csvCols.name}
                          className="w-40 h-8 px-2 border border-[#E2E8F0] rounded focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          value={row.type}
                          onChange={(e) => updateRow(row.id, { type: e.target.value as WooProductType })}
                          className="h-8 px-2 border border-[#E2E8F0] rounded bg-white focus:outline-none focus:border-[#1D4ED8]"
                        >
                          <option value="simple">simple</option>
                          <option value="variable">variable</option>
                          <option value="virtual">virtual</option>
                          <option value="downloadable">downloadable</option>
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.regularPrice}
                          onChange={(e) => updateRow(row.id, { regularPrice: e.target.value })}
                          placeholder="0"
                          className="w-20 h-8 px-2 border border-[#E2E8F0] rounded tabular-nums focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.salePrice}
                          onChange={(e) => updateRow(row.id, { salePrice: e.target.value })}
                          placeholder="—"
                          className="w-20 h-8 px-2 border border-[#E2E8F0] rounded tabular-nums focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.stock}
                          onChange={(e) => updateRow(row.id, { stock: e.target.value })}
                          placeholder="0"
                          className="w-16 h-8 px-2 border border-[#E2E8F0] rounded tabular-nums focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.categories}
                          onChange={(e) => updateRow(row.id, { categories: e.target.value })}
                          placeholder="Cat A > Sub"
                          className="w-32 h-8 px-2 border border-[#E2E8F0] rounded focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.shortDescription}
                          onChange={(e) => updateRow(row.id, { shortDescription: e.target.value })}
                          className="w-44 h-8 px-2 border border-[#E2E8F0] rounded focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => removeRow(row.id)}
                          disabled={rows.length === 1}
                          aria-label={t.phase2.common.remove}
                          className="p-1.5 text-[#94A3B8] hover:text-[#B91C1C] disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t border-[#E2E8F0] bg-[#FAFAFB] flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setRows((prev) => [...prev, emptyProduct(prev.length + 1)])}
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.phase2.woocommerce.csvAddProduct}</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  downloadCsv(
                    slugifyFilename(catalogName || 'woocommerce-products'),
                    formattedCsv
                  )
                }
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.phase2.woocommerce.csvDownloadButton}</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5">
              <h2 className="text-sm font-semibold text-[#0F172A] mb-2.5">
                {t.phase2.woocommerce.csvIssuesHeading}
              </h2>
              {issues.length === 0 ? (
                <p className="text-xs text-[#15803D] inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>{t.phase2.woocommerce.csvNoIssues}</span>
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs text-[#B91C1C]">
                  {issues.map((issue, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Row {issue.rowIndex} ({issue.field}): {issue.message}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bg-white border border-[#E2E8F0] rounded-xl p-5">
              <h2 className="text-sm font-semibold text-[#0F172A] mb-2.5">
                {t.phase2.woocommerce.csvOutputHeading}
              </h2>
              <pre className="p-3 bg-[#0F172A] text-[#E2E8F0] rounded-lg text-[11px] font-mono overflow-x-auto max-h-44">
                <code>{formattedCsv}</code>
              </pre>
            </section>
          </div>
        </div>
      )}

      {/* Hooks Reference */}
      {tab === 'hooks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={hookQuery}
                onChange={(e) => setHookQuery(e.target.value)}
                placeholder={t.phase2.common.searchPlaceholder}
                className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div className="inline-flex p-0.5 bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg">
              {(['all', 'action', 'filter'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setHookKind(k)}
                  className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    hookKind === k ? 'bg-white text-[#0F172A]' : 'text-[#64748B]'
                  }`}
                >
                  {k === 'all'
                    ? t.phase2.woocommerce.hooksFilterAll
                    : k === 'action'
                      ? t.phase2.woocommerce.hooksFilterAction
                      : t.phase2.woocommerce.hooksFilterFilter}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#F1F5F9]">
            {filteredHooks.map((hook) => (
              <div key={hook.id} className="p-5 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-[#64748B]">
                      {hook.kind} · {hook.area}
                    </p>
                    <h3 className="text-sm font-mono font-semibold text-[#0F172A] mt-0.5">
                      {hook.name}
                    </h3>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleCopy(hook.id, hook.snippet)}
                  >
                    {copiedId === hook.id ? (
                      <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedId === hook.id ? t.phase2.common.copied : t.phase2.common.copy}</span>
                  </Button>
                </div>
                <p className="text-xs text-[#475569]">{pick(hook.description)}</p>
                <pre className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-xs font-mono text-[#0F172A] overflow-x-auto">
                  <code>{hook.snippet}</code>
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Shortcodes Reference */}
      {tab === 'shortcodes' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={shortcodeQuery}
              onChange={(e) => setShortcodeQuery(e.target.value)}
              placeholder={t.phase2.common.searchPlaceholder}
              className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredShortcodes.map((sc) => (
              <div key={sc.id} className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-mono font-semibold text-[#1D4ED8]">{sc.tag}</h3>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleCopy(sc.id, sc.example)}
                  >
                    {copiedId === sc.id ? (
                      <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedId === sc.id ? t.phase2.common.copied : t.phase2.common.copy}</span>
                  </Button>
                </div>
                <p className="text-xs text-[#475569] leading-relaxed">{pick(sc.description)}</p>
                <p className="text-[11px] text-[#64748B]">
                  <span className="font-medium text-[#334155]">
                    {t.phase2.woocommerce.shortcodeAttributesLabel}:
                  </span>{' '}
                  {sc.attributes}
                </p>
                <pre className="p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-[11px] font-mono text-[#0F172A] overflow-x-auto">
                  <code>{sc.example}</code>
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Migration Checklist */}
      {tab === 'migration' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl px-5 py-3.5 flex items-center justify-between gap-4">
            <p className="text-sm font-medium text-[#0F172A]">
              {t.phase2.woocommerce.migrationSummaryTitle}:{' '}
              <span className="tabular-nums text-[#1D4ED8]">
                {migDoneCount} / {WOO_MIGRATION_CHECKLIST.length}
              </span>
            </p>
            <Button variant="ghost" size="sm" onClick={() => setCheckedMig({})}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.phase2.common.resetChecklist}</span>
            </Button>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#F1F5F9]">
            {WOO_MIGRATION_CHECKLIST.map((item) => {
              const checked = Boolean(checkedMig[item.id]);
              return (
                <label
                  key={item.id}
                  className="p-5 flex items-start gap-3.5 cursor-pointer hover:bg-[#FAFAFB]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setCheckedMig((p) => ({ ...p, [item.id]: e.target.checked }))
                    }
                    className="mt-1 rounded border-[#CBD5E1]"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wide text-[#64748B]">
                      {item.phase}
                    </p>
                    <p
                      className={`text-sm font-semibold mt-0.5 ${
                        checked ? 'line-through text-[#64748B]' : 'text-[#0F172A]'
                      }`}
                    >
                      {pick(item.title)}
                    </p>
                    <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                      {pick(item.detail)}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
