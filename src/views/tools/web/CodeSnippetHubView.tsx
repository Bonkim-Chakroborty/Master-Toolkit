import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { useAuth } from '../../../lib/auth/AuthContext';
import { readScopedJsonStorage, writeScopedJsonStorage } from '../../../lib/workspace/activeWorkspace';
import { copyTextToClipboard } from '../../../utils/clipboard';
import { downloadJson } from '../../../utils/exportEngine';
import {
  BUILT_IN_SNIPPETS,
  filterAndSortSnippets,
  tokenizeCodeLine,
  validateSnippetImportJson,
  type CodeSnippet,
  type SnippetLanguage,
} from '../../../utils/webDevTools';

const STORAGE_KEY = 'master_toolkit_snippets_v1';
const FAVORITES_STORAGE_KEY = 'master_toolkit_snippet_favs_v1';
const LANGUAGES: SnippetLanguage[] = ['html', 'css', 'bootstrap', 'tailwind', 'javascript', 'php'];

function loadFavoriteOverrides(workspaceId: string | null): Record<string, boolean> {
  const parsed = readScopedJsonStorage<unknown>(FAVORITES_STORAGE_KEY, workspaceId, {});
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    ? (parsed as Record<string, boolean>)
    : {};
}

function loadCustomSnippets(workspaceId: string | null): CodeSnippet[] {
  const raw = readScopedJsonStorage<unknown>(STORAGE_KEY, workspaceId, null);
  if (!raw) return [];
  const parsed = validateSnippetImportJson(JSON.stringify(raw));
  return parsed.ok ? parsed.snippets : [];
}

export function CodeSnippetHubView() {
  const { locale } = useI18n();
  const { activeWorkspaceId } = useAuth();
  const isBn = locale === 'bn';
  const fileRef = useRef<HTMLInputElement>(null);

  const [customSnippets, setCustomSnippets] = useState<CodeSnippet[]>(() =>
    loadCustomSnippets(activeWorkspaceId)
  );
  const [favoriteOverrides, setFavoriteOverrides] = useState<Record<string, boolean>>(() =>
    loadFavoriteOverrides(activeWorkspaceId)
  );
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState<'all' | SnippetLanguage>('all');
  const [category, setCategory] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'title' | 'recent' | 'favorites'>('favorites');
  const [selectedId, setSelectedId] = useState<string>(BUILT_IN_SNIPPETS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [editing, setEditing] = useState<Partial<CodeSnippet> | null>(null);
  const [tagsDraft, setTagsDraft] = useState('');

  useEffect(() => {
    setCustomSnippets(loadCustomSnippets(activeWorkspaceId));
    setFavoriteOverrides(loadFavoriteOverrides(activeWorkspaceId));
  }, [activeWorkspaceId]);

  const saveCustom = (next: CodeSnippet[]) => {
    setCustomSnippets(next);
    writeScopedJsonStorage(STORAGE_KEY, activeWorkspaceId, next);
  };

  const allSnippets = useMemo(() => {
    const builtIn = BUILT_IN_SNIPPETS.map((s) =>
      favoriteOverrides[s.id] !== undefined ? { ...s, favorite: favoriteOverrides[s.id] } : s
    );
    return [...customSnippets, ...builtIn];
  }, [customSnippets, favoriteOverrides]);

  const categories = useMemo(
    () => Array.from(new Set(allSnippets.map((s) => s.category))).sort(),
    [allSnippets]
  );

  const visibleSnippets = useMemo(
    () => filterAndSortSnippets(allSnippets, { query, language, category, favoritesOnly, sortBy }),
    [allSnippets, query, language, category, favoritesOnly, sortBy]
  );

  const activeSnippet =
    visibleSnippets.find((s) => s.id === selectedId) ??
    allSnippets.find((s) => s.id === selectedId) ??
    visibleSnippets[0] ??
    null;

  const handleCopy = async (s: CodeSnippet) => {
    const res = await copyTextToClipboard(s.code);
    if (res.ok) {
      setCopiedId(s.id);
      setTimeout(() => setCopiedId(null), 1600);
    }
  };

  const handleToggleFav = (s: CodeSnippet) => {
    if (s.isBuiltIn) {
      setFavoriteOverrides((prev) => {
        const next = { ...prev, [s.id]: !s.favorite };
        writeScopedJsonStorage(FAVORITES_STORAGE_KEY, activeWorkspaceId, next);
        return next;
      });
    } else {
      saveCustom(customSnippets.map((c) => (c.id === s.id ? { ...c, favorite: !c.favorite } : c)));
    }
  };

  const handleDelete = (id: string) => {
    saveCustom(customSnippets.filter((c) => c.id !== id));
    setStatusMsg(isBn ? 'কাস্টম স্নিপেট মুছে ফেলা হয়েছে।' : 'Custom snippet deleted.');
  };

  const handleSaveForm = () => {
    if (!editing?.title?.trim() || !editing.code?.trim() || !editing.language) {
      setStatusMsg(isBn ? 'শিরোনাম, ভাষা এবং কোড আবশ্যক।' : 'Title, language, and code are required.');
      return;
    }
    const existingIdx = editing.id ? customSnippets.findIndex((c) => c.id === editing.id) : -1;
    const record: CodeSnippet = {
      id: existingIdx >= 0 ? editing.id! : `custom-${Date.now()}`,
      title: editing.title.trim(),
      description: (editing.description ?? '').trim(),
      category: (editing.category ?? 'General').trim() || 'General',
      language: editing.language,
      code: editing.code,
      tags: tagsDraft
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10),
      favorite: Boolean(editing.favorite),
      isBuiltIn: false,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    const next =
      existingIdx >= 0
        ? customSnippets.map((c, idx) => (idx === existingIdx ? record : c))
        : [record, ...customSnippets];
    saveCustom(next);
    setSelectedId(record.id);
    setEditing(null);
    setTagsDraft('');
    setStatusMsg(isBn ? 'স্নিপেট সংরক্ষিত হয়েছে।' : 'Snippet saved locally.');
  };

  const handleImport = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const res = validateSnippetImportJson(text);
      if (!res.ok) {
        setStatusMsg(res.error ?? 'Import failed.');
        return;
      }
      const existingIds = new Set([
        ...customSnippets.map((c) => c.id),
        ...BUILT_IN_SNIPPETS.map((b) => b.id),
      ]);
      const deduped = res.snippets.map((s, idx) => {
        let nextId = s.id;
        if (existingIds.has(nextId)) {
          nextId = `imp-${Date.now()}-${idx}`;
        }
        existingIds.add(nextId);
        return { ...s, id: nextId };
      });
      saveCustom([...deduped, ...customSnippets]);
      setStatusMsg(
        isBn
          ? `${deduped.length}টি স্নিপেট ইমপোর্ট করা হয়েছে।`
          : `Imported ${deduped.length} snippet(s).`
      );
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const tokenClass = (kind: string) => {
    switch (kind) {
      case 'comment':
        return 'text-slate-400 italic';
      case 'string':
        return 'text-emerald-300';
      case 'keyword':
        return 'text-sky-300 font-semibold';
      case 'tag':
        return 'text-indigo-300';
      case 'number':
        return 'text-amber-300';
      default:
        return 'text-slate-100';
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
            {isBn ? 'ওয়েব ডেভেলপমেন্ট · কোড লাইব্রেরি' : 'Web Development · Code Library'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'কোড ও স্নিপেট হাব' : 'Code & Snippet Hub'}
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            {isBn
              ? 'HTML, CSS, Bootstrap, Tailwind, JavaScript এবং PHP স্নিপেট খুঁজুন, সংরক্ষণ করুন এবং JSON ইমপোর্ট/এক্সপোর্ট করুন।'
              : 'Search, manage, favorite, highlight, and import/export HTML, CSS, Bootstrap, Tailwind, JavaScript, and PHP snippets.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setTagsDraft('');
              setEditing({ language: 'html', category: 'General', tags: [], code: '' });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold hover:bg-[#1E40AF] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> {isBn ? 'নতুন স্নিপেট' : 'Add Snippet'}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> {isBn ? 'JSON ইমপোর্ট' : 'Import JSON'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => void handleImport(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            onClick={() => downloadJson('master-toolkit-snippets', allSnippets)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> {isBn ? 'JSON এক্সপোর্ট' : 'Export JSON'}
          </button>
        </div>
      </header>

      {statusMsg && (
        <div className="px-4 py-2.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-xs font-medium text-[#1E40AF]">
          {statusMsg}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3">
        <label className="relative md:col-span-2">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isBn ? 'শিরোনাম, ভাষা বা কিওয়ার্ড খুঁজুন...' : 'Search title, keyword, tag, or code...'}
            className="w-full h-9 pl-9 pr-3 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:border-[#1D4ED8]"
          />
        </label>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value as 'all' | SnippetLanguage)}
          className="h-9 px-2.5 text-sm rounded-lg border border-[#E2E8F0] bg-white"
        >
          <option value="all">{isBn ? 'সব ভাষা' : 'All languages'}</option>
          {LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {l.toUpperCase()}
            </option>
          ))}
        </select>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-9 px-2.5 text-sm rounded-lg border border-[#E2E8F0] bg-white"
        >
          <option value="all">{isBn ? 'সব ক্যাটাগরি' : 'All categories'}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'title' | 'recent' | 'favorites')}
            className="flex-1 h-9 px-2.5 text-sm rounded-lg border border-[#E2E8F0] bg-white"
          >
            <option value="favorites">{isBn ? 'ফেভারিট আগে' : 'Favorites first'}</option>
            <option value="recent">{isBn ? 'সাম্প্রতিক' : 'Most recent'}</option>
            <option value="title">{isBn ? 'নাম অনুযায়ী' : 'Title A–Z'}</option>
          </select>
          <button
            type="button"
            onClick={() => setFavoritesOnly((v) => !v)}
            aria-label="Toggle favorites filter"
            className={`h-9 w-9 rounded-lg border inline-flex items-center justify-center cursor-pointer ${
              favoritesOnly
                ? 'border-amber-300 bg-amber-50 text-amber-600'
                : 'border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC]'
            }`}
          >
            <Star className="w-4 h-4" fill={favoritesOnly ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      {/* Add/Edit Drawer */}
      {editing && (
        <section className="bg-white border border-[#BFDBFE] rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            {editing.id ? (isBn ? 'স্নিপেট সম্পাদনা' : 'Edit Snippet') : isBn ? 'নতুন কাস্টম স্নিপেট' : 'New Custom Snippet'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              value={editing.title ?? ''}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              placeholder={isBn ? 'শিরোনাম' : 'Title'}
              className="h-9 px-3 text-sm rounded-lg border border-[#E2E8F0]"
            />
            <select
              value={editing.language ?? 'html'}
              onChange={(e) => setEditing({ ...editing, language: e.target.value as SnippetLanguage })}
              className="h-9 px-3 text-sm rounded-lg border border-[#E2E8F0] bg-white"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l.toUpperCase()}
                </option>
              ))}
            </select>
            <input
              value={editing.category ?? ''}
              onChange={(e) => setEditing({ ...editing, category: e.target.value })}
              placeholder={isBn ? 'ক্যাটাগরি (যেমন: Layout)' : 'Category (e.g. Layout)'}
              className="h-9 px-3 text-sm rounded-lg border border-[#E2E8F0]"
            />
          </div>
          <input
            value={editing.description ?? ''}
            onChange={(e) => setEditing({ ...editing, description: e.target.value })}
            placeholder={isBn ? 'সংক্ষিপ্ত বিবরণ' : 'Short description'}
            className="w-full h-9 px-3 text-sm rounded-lg border border-[#E2E8F0]"
          />
          <input
            value={tagsDraft}
            onChange={(e) => setTagsDraft(e.target.value)}
            placeholder={isBn ? 'ট্যাগ (কমা দিয়ে আলাদা করুন, যেমন: responsive, nav, card)' : 'Tags (comma-separated, e.g. responsive, nav, card)'}
            className="w-full h-9 px-3 text-sm rounded-lg border border-[#E2E8F0]"
          />
          <textarea
            rows={7}
            value={editing.code ?? ''}
            onChange={(e) => setEditing({ ...editing, code: e.target.value })}
            placeholder={isBn ? 'এখানে কোড পেস্ট করুন...' : 'Paste snippet code here...'}
            className="w-full p-3 text-xs font-mono rounded-lg border border-[#E2E8F0]"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-medium cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleSaveForm}
              className="px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
            >
              {isBn ? 'সংরক্ষণ করুন' : 'Save Snippet'}
            </button>
          </div>
        </section>
      )}

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
          {visibleSnippets.map((s) => {
            const active = activeSnippet?.id === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedId(s.id)}
                className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer ${
                  active
                    ? 'bg-[#EFF6FF] border-[#93C5FD]'
                    : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#1D4ED8]">
                      {s.language} · {s.category}
                    </span>
                    <h3 className="text-sm font-semibold text-[#0F172A] truncate mt-0.5">{s.title}</h3>
                  </div>
                  {s.favorite && <Star className="w-3.5 h-3.5 text-amber-500 shrink-0" fill="currentColor" />}
                </div>
                <p className="text-xs text-[#64748B] line-clamp-2 mt-1">{s.description}</p>
              </button>
            );
          })}
          {!visibleSnippets.length && (
            <div className="bg-white border border-dashed border-[#CBD5E1] rounded-xl p-6 text-center text-sm text-[#64748B]">
              {isBn ? 'কোনো স্নিপেট পাওয়া যায়নি।' : 'No snippets match your filters.'}
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          {activeSnippet ? (
            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
              <div className="p-4 border-b border-[#E2E8F0] flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold uppercase text-[#1D4ED8]">
                    {activeSnippet.language} · {activeSnippet.category}
                    {activeSnippet.isBuiltIn ? (isBn ? ' · বিল্ট-ইন' : ' · Built-in') : isBn ? ' · কাস্টম' : ' · Custom'}
                  </span>
                  <h2 className="text-lg font-bold text-[#0F172A] mt-0.5">{activeSnippet.title}</h2>
                  <p className="text-xs text-[#475569] mt-1">{activeSnippet.description}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleFav(activeSnippet)}
                    className="h-8 w-8 rounded-lg border border-[#E2E8F0] inline-flex items-center justify-center text-amber-500 hover:bg-[#FFFBEB] cursor-pointer"
                    aria-label="Favorite snippet"
                  >
                    <Star className="w-4 h-4" fill={activeSnippet.favorite ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy(activeSnippet)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
                  >
                    {copiedId === activeSnippet.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === activeSnippet.id ? (isBn ? 'কপি হয়েছে' : 'Copied') : isBn ? 'কপি' : 'Copy'}
                  </button>
                  {!activeSnippet.isBuiltIn && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setTagsDraft(activeSnippet.tags.join(', '));
                          setEditing(activeSnippet);
                        }}
                        className="h-8 w-8 rounded-lg border border-[#E2E8F0] inline-flex items-center justify-center text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
                        aria-label="Edit snippet"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(activeSnippet.id)}
                        className="h-8 w-8 rounded-lg border border-red-200 inline-flex items-center justify-center text-red-600 hover:bg-red-50 cursor-pointer"
                        aria-label="Delete snippet"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              <pre className="p-4 bg-[#0F172A] overflow-x-auto text-xs leading-6 font-mono">
                {activeSnippet.code.split('\n').map((line, i) => (
                  <div key={i} className="flex">
                    <span className="w-8 select-none text-slate-500 text-right pr-3 shrink-0">{i + 1}</span>
                    <span>
                      {tokenizeCodeLine(line, activeSnippet.language).map((tok, j) => (
                        <span key={j} className={tokenClass(tok.kind)}>
                          {tok.text}
                        </span>
                      ))}
                    </span>
                  </div>
                ))}
              </pre>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
