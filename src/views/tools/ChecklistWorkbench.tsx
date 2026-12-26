import { useCallback, useMemo, useState } from 'react';
import { Lock, RotateCcw } from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import type { AuditChecklistItem } from '../../data/auditChecklists';
import type { LocalizedText } from '../../types/i18n';
import type { StructuredReport } from '../../utils/exportEngine';
import { Button } from '../../components/ui/Button';
import { ExportToolbar } from '../../components/export/ExportToolbar';

interface ChecklistWorkbenchProps {
  eyebrow: LocalizedText;
  title: LocalizedText;
  subtitle: LocalizedText;
  accentColor: string;
  items: readonly AuditChecklistItem[];
  filenameBase: string;
  minRole?: 'student_viewer' | 'team_member' | 'admin_trainer' | 'super_admin';
}

const ROLE_LEVEL: Record<string, number> = {
  student_viewer: 1,
  team_member: 2,
  admin_trainer: 3,
  super_admin: 4,
};

export function ChecklistWorkbench({
  eyebrow,
  title,
  subtitle,
  accentColor,
  items,
  filenameBase,
  minRole = 'student_viewer',
}: ChecklistWorkbenchProps) {
  const { locale, pick, t } = useI18n();
  const { activeRole } = useAuth();
  const allowed = (ROLE_LEVEL[activeRole] ?? 0) >= (ROLE_LEVEL[minRole] ?? 1);

  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const stats = useMemo(() => {
    const totalWeight = items.reduce((sum, i) => sum + i.weight, 0);
    const doneWeight = items.reduce((sum, i) => sum + (checked[i.id] ? i.weight : 0), 0);
    const doneCount = items.filter((i) => checked[i.id]).length;
    const score = totalWeight > 0 ? Math.round((doneWeight / totalWeight) * 100) : 0;
    return { doneCount, totalCount: items.length, score };
  }, [checked, items]);

  const buildReport = useCallback((): StructuredReport => {
    return {
      title: pick(title),
      generatedAt: new Date().toISOString().slice(0, 10),
      locale,
      executiveSummary: `Completed ${stats.doneCount} of ${stats.totalCount} items (${stats.score}%).`,
      sections: [
        {
          heading: 'Checklist Results',
          table: {
            headers: ['Item', 'Status', 'Notes'],
            rows: items.map((item) => [
              pick(item.title),
              checked[item.id] ? 'Done' : 'Pending',
              notes[item.id] ?? '',
            ]),
          },
        },
      ],
    };
  }, [checked, items, locale, notes, pick, stats.doneCount, stats.score, stats.totalCount, title]);

  if (!allowed) {
    return (
      <div className="space-y-6">
        <header className="pb-5 border-b border-[#E2E8F0]">
          <h1 className="text-2xl font-bold text-[#0F172A]">{pick(title)}</h1>
        </header>
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
          <Lock className="w-6 h-6 text-[#B45309] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F172A] mt-3">{t.phase2.common.restrictedTitle}</h2>
          <p className="text-sm text-[#475569] mt-2">
            {locale === 'bn'
              ? `এই মডিউলটি ব্যবহারের জন্য অন্তত ${minRole} ভূমিকা প্রয়োজন।`
              : `This module requires ${minRole} access or higher.`}
          </p>
          <p className="text-xs font-mono text-[#64748B] mt-3">Active role: {activeRole}</p>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="pb-5 border-b border-[#E2E8F0]">
        <p className="text-xs font-medium mb-1.5" style={{ color: accentColor }}>
          {pick(eyebrow)}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">{pick(title)}</h1>
        <p className="text-sm text-[#475569] mt-1.5 max-w-2xl">{pick(subtitle)}</p>
      </header>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <div>
            <p className="text-xs text-[#64748B]">{t.phase2.common.scoreLabel}</p>
            <p className="text-2xl font-bold text-[#0F172A] tabular-nums">{stats.score}%</p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">{t.phase2.common.completedLabel}</p>
            <p className="text-2xl font-bold text-[#0F172A] tabular-nums">
              {stats.doneCount} / {stats.totalCount}
            </p>
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setChecked({});
            setNotes({});
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.phase2.common.resetChecklist}</span>
        </Button>
      </section>

      <section className="space-y-3">
        {items.map((item) => {
          const isDone = Boolean(checked[item.id]);
          return (
            <div
              key={item.id}
              className={`rounded-xl border p-4 space-y-2.5 transition-colors ${
                isDone ? 'border-[#BBF7D0] bg-[#F0FDF4]' : 'border-[#E2E8F0] bg-white'
              }`}
            >
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isDone}
                  onChange={(e) =>
                    setChecked((prev) => ({ ...prev, [item.id]: e.target.checked }))
                  }
                  className="mt-1 rounded border-[#CBD5E1]"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A]">{pick(item.title)}</p>
                  <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
                    {pick(item.guidance)}
                  </p>
                </div>
              </label>
              <input
                type="text"
                value={notes[item.id] ?? ''}
                onChange={(e) =>
                  setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                }
                placeholder={locale === 'bn' ? 'ঐচ্ছিক নোট বা প্রমাণ লিংক...' : 'Optional notes or evidence link...'}
                aria-label={`Notes for ${pick(item.title)}`}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs text-[#0F172A]"
              />
            </div>
          );
        })}
      </section>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-4">
        <ExportToolbar filenameBase={filenameBase} buildReport={buildReport} />
      </section>
    </div>
  );
}
