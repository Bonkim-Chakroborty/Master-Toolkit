import { AlertTriangle, Database, Info } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';

export function ProposalNotice({
  syncState,
  message,
}: {
  syncState: 'idle' | 'synced' | 'local' | 'error';
  message?: string | null;
}) {
  const { locale } = useI18n();
  const isBn = locale === 'bn';

  if (syncState === 'synced') {
    return (
      <div className="px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-800 flex items-center gap-2">
        <Database className="w-4 h-4 shrink-0" />
        <span>{message || (isBn ? 'Supabase ওয়ার্কস্পেসের সাথে সিঙ্ক করা হয়েছে।' : 'Synced with Supabase workspace (Proposal 007).')}</span>
      </div>
    );
  }

  if (syncState === 'error') {
    return (
      <div className="px-3.5 py-2.5 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>{message || (isBn ? 'একটি ত্রুটি হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।' : 'Action failed. Please check your input and try again.')}</span>
      </div>
    );
  }

  return (
    <div className="px-3.5 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 text-xs text-indigo-900 flex items-start gap-2">
      <Info className="w-4 h-4 shrink-0 mt-0.5" />
      <span>
        {message ||
          (isBn
            ? 'ক্লাউড সিঙ্কের জন্য সাইন ইন এবং Proposal 007 (supabase/proposals/007_training_operations_proposal.sql) প্রয়োজন। আপাতত ব্রাউজার লোকাল ড্রাফট মোডে কাজ করছে।'
            : 'Cloud sync requires sign-in and SQL Proposal 007 (supabase/proposals/007_training_operations_proposal.sql). Operating honestly in local draft mode — no cloud records are fabricated.')}
      </span>
    </div>
  );
}
