import { useMemo, useState } from 'react';
import { Check, Copy, Lock, Search, ShieldCheck, Unlock } from 'lucide-react';
import {
  API_ENDPOINT_REGISTRY,
  type ApiGroup,
  type ApiHttpMethod,
} from '../../config/apiRegistry';
import { useI18n } from '../../i18n/I18nContext';
import { copyTextToClipboard } from '../../utils/clipboard';
import { ExportToolbar } from '../../components/export/ExportToolbar';
import type { StructuredReport } from '../../utils/exportEngine';

const GROUPS: ReadonlyArray<{ id: 'all' | ApiGroup; labelEn: string; labelBn: string }> = [
  { id: 'all', labelEn: 'All', labelBn: 'সব' },
  { id: 'system', labelEn: 'System', labelBn: 'সিস্টেম' },
  { id: 'registry', labelEn: 'Registry', labelBn: 'রেজিস্ট্রি' },
  { id: 'auth', labelEn: 'Auth', labelBn: 'অথ' },
  { id: 'workspace', labelEn: 'Workspace', labelBn: 'ওয়ার্কস্পেস' },
  { id: 'ai', labelEn: 'AI', labelBn: 'এআই' },
  { id: 'assessments', labelEn: 'Assessments', labelBn: 'মূল্যায়ন' },
  { id: 'training', labelEn: 'Training', labelBn: 'ট্রেনিং' },
  { id: 'validators', labelEn: 'Validators', labelBn: 'ভ্যালিডেটর' },
  { id: 'migrations', labelEn: 'Migrations', labelBn: 'মাইগ্রেশন' },
];

const METHOD_COLOR: Record<ApiHttpMethod, string> = {
  GET: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  POST: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  PATCH: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  DELETE: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
};

export function ApiRegistryView() {
  const { locale, pick } = useI18n();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<'all' | ApiGroup>('all');
  const [method, setMethod] = useState<'all' | ApiHttpMethod>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyErrorId, setCopyErrorId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return API_ENDPOINT_REGISTRY.filter((ep) => {
      if (group !== 'all' && ep.group !== group) return false;
      if (method !== 'all' && ep.method !== method) return false;
      if (!q) return true;
      return `${ep.method} ${ep.path} ${ep.group} ${ep.auth} ${ep.summary.en} ${ep.summary.bn}`
        .toLowerCase()
        .includes(q);
    });
  }, [query, group, method]);

  const handleCopyPath = async (id: string, path: string) => {
    const cleanPath = path.split('?')[0];
    const res = await copyTextToClipboard(cleanPath);
    if (res.ok) {
      setCopyErrorId(null);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } else {
      setCopyErrorId(id);
      window.setTimeout(() => setCopyErrorId((prev) => (prev === id ? null : prev)), 2500);
    }
  };

  const buildReport = (): StructuredReport => ({
    title: locale === 'bn' ? 'এপিআই কন্ট্রাক্ট রেজিস্ট্রি' : 'API Contract Registry',
    subtitle:
      locale === 'bn'
        ? 'Express ব্যাকএন্ড রুট, অথ গার্ড ও রেট লিমিট রেফারেন্স'
        : 'Express backend routes, auth guards, and rate-limit reference',
    locale,
    sections: [
      {
        heading: locale === 'bn' ? 'এন্ডপয়েন্ট তালিকা' : 'Endpoints',
        table: {
          headers: ['Method', 'Path', 'Group', 'Auth', 'Rate Limit', 'Summary'],
          rows: filtered.map((ep) => [
            ep.method,
            ep.path,
            ep.group,
            ep.auth,
            ep.rateLimit,
            pick(ep.summary),
          ]),
        },
      },
    ],
  });

  const authBadge = (auth: string) => {
    if (auth === 'public') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">
          <Unlock className="w-3 h-3" aria-hidden="true" />
          {locale === 'bn' ? 'পাবলিক' : 'Public'}
        </span>
      );
    }
    if (auth === 'super_admin') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
          super_admin
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
        <Lock className="w-3 h-3" aria-hidden="true" />
        {auth}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8] mb-1.5">
            {locale === 'bn'
              ? 'ওয়েব ডেভেলপমেন্ট · ব্যাকএন্ড রেফারেন্স'
              : 'Web Development · Backend Reference'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {locale === 'bn' ? 'এপিআই কন্ট্রাক্ট রেজিস্ট্রি' : 'API Contract Registry'}
          </h1>
          <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">
            {locale === 'bn'
              ? 'সার্ভার-সাইড Express রুট, JWT/RBAC নিরাপত্তা গার্ড, ভ্যালিডেশন স্কিমা এবং SQL প্রিভিউ এন্ডপয়েন্টগুলোর সম্পূর্ণ তালিকা।'
              : 'Live specification of every Express API endpoint, JWT/RBAC guard, request contract, and read-only SQL blueprint route.'}
          </p>
        </div>
        <ExportToolbar
          filenameBase="api-contract-registry"
          buildReport={buildReport}
          jsonPayload={() => ({ total: filtered.length, endpoints: filtered })}
        />
      </header>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-white border border-[#E2E8F0] rounded-xl p-4">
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
                ? 'পাথ, মেথড বা বিবরণ খুঁজুন...'
                : 'Search path, method, auth, or description...'
            }
            className="w-full h-9 pl-9 pr-3 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as 'all' | ApiHttpMethod)}
            aria-label={locale === 'bn' ? 'HTTP মেথড ফিল্টার' : 'Filter by HTTP method'}
            className="h-9 px-2.5 text-xs font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="all">{locale === 'bn' ? 'সব মেথড' : 'All methods'}</option>
            <option value="GET">GET</option>
            <option value="POST">POST</option>
            <option value="PATCH">PATCH</option>
            <option value="DELETE">DELETE</option>
          </select>

          <div className="flex flex-wrap gap-1.5">
            {GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroup(g.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  group === g.id
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                }`}
              >
                {locale === 'bn' ? g.labelBn : g.labelEn}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Note on serverless rate limiter */}
      <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] leading-relaxed">
        {locale === 'bn'
          ? 'নোট: রেট লিমিটিং বর্তমানে ইন-মেমোরি SlidingWindowRateLimiter ব্যবহার করে (কোনো পেইড Redis ছাড়া)। সার্ভারলেস মাল্টি-ইনস্ট্যান্স ডিপ্লয়মেন্টে প্রতিটি ইনস্ট্যান্স আলাদাভাবে লিমিট রাখে।'
          : 'Note: Rate limiting currently uses an in-memory SlidingWindowRateLimiter (zero paid external store). In multi-instance serverless deployments, each instance maintains its own window.'}
      </div>

      {/* Endpoint Cards */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="p-10 text-center bg-white border border-dashed border-[#CBD5E1] rounded-xl text-sm text-[#64748B]">
            {locale === 'bn'
              ? 'ফিল্টারের সাথে কোনো এন্ডপয়েন্ট মেলেনি।'
              : 'No API endpoints match your current filters.'}
          </div>
        ) : (
          filtered.map((ep) => (
            <article
              key={ep.id}
              className="bg-white border border-[#E2E8F0] rounded-xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <span
                    className={`px-2 py-0.5 text-[11px] font-bold font-mono rounded border shrink-0 ${
                      METHOD_COLOR[ep.method]
                    }`}
                  >
                    {ep.method}
                  </span>
                  <code className="text-sm font-mono font-semibold text-[#0F172A] break-all">
                    {ep.path}
                  </code>
                  {authBadge(ep.auth)}
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopyPath(ep.id, ep.path)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#334155] cursor-pointer shrink-0"
                >
                  {copiedId === ep.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                      <span className="text-[#15803D]">
                        {locale === 'bn' ? 'কপি হয়েছে' : 'Copied'}
                      </span>
                    </>
                  ) : copyErrorId === ep.id ? (
                    <span className="text-[#B91C1C]">
                      {locale === 'bn' ? 'কপি ব্যর্থ' : 'Copy failed'}
                    </span>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{locale === 'bn' ? 'পাথ কপি' : 'Copy path'}</span>
                    </>
                  )}
                </button>
              </div>

              <p className="text-sm text-[#334155] leading-relaxed">{pick(ep.summary)}</p>

              <dl className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#F1F5F9] text-xs">
                {ep.queryOrBody && (
                  <div>
                    <dt className="font-semibold text-[#64748B] mb-0.5">
                      {locale === 'bn' ? 'ইনপুট / কোয়েরি' : 'Request / Query'}
                    </dt>
                    <dd className="font-mono text-[#0F172A] break-words">
                      {pick(ep.queryOrBody)}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="font-semibold text-[#64748B] mb-0.5">
                    {locale === 'bn' ? 'রেসপন্স স্কিমা' : 'Response'}
                  </dt>
                  <dd className="font-mono text-[#0F172A] break-words">
                    {pick(ep.responseSummary)}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#64748B] mb-0.5">
                    {locale === 'bn' ? 'রেট লিমিট' : 'Rate Limit'}
                  </dt>
                  <dd className="text-[#475569]">{ep.rateLimit}</dd>
                </div>
              </dl>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
