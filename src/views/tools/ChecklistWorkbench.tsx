import { useCallback, useEffect, useMemo, useState } from 'react';
import { Lock, RotateCcw } from 'lucide-react';
import { useAuth } from '../../lib/auth/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { meetsMinimumRole } from '../../config/roles';
import { saveWorkspaceArtifact, type WorkspaceArtifactRow } from '../../lib/supabase/artifacts';
import type { Json } from '../../lib/supabase/types';
import type { AuditChecklistItem } from '../../data/auditChecklists';
import type { LocalizedText } from '../../types/i18n';
import type { UserRole } from '../../types/auth';
import type { StructuredReport } from '../../utils/exportEngine';
import { readJsonStorage, removeStorageKey, writeJsonStorage } from '../../utils/storage';
import { Button } from '../../components/ui/Button';
import { ExportToolbar } from '../../components/export/ExportToolbar';

interface ChecklistWorkbenchProps {
  eyebrow: LocalizedText;
  title: LocalizedText;
  subtitle: LocalizedText;
  accentColor: string;
  items: readonly AuditChecklistItem[];
  filenameBase: string;
  minRole?: UserRole;
  storageKey?: string;
  showTrainerSignOff?: boolean;
  toolSlug?: string;
  loadedArtifact?: WorkspaceArtifactRow | null;
  onClearLoadedArtifact?: () => void;
}

interface StoredChecklistState {
  checked: Record<string, boolean>;
  notes: Record<string, string>;
  trainerName: string;
  signOffNote: string;
  signedOffDate: string;
}

const EMPTY_STATE: StoredChecklistState = {
  checked: {},
  notes: {},
  trainerName: '',
  signOffNote: '',
  signedOffDate: '',
};

function isChecklistState(value: unknown): value is StoredChecklistState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Partial<StoredChecklistState>;
  return (
    Boolean(obj.checked) &&
    typeof obj.checked === 'object' &&
    Boolean(obj.notes) &&
    typeof obj.notes === 'object'
  );
}

export function ChecklistWorkbench({
  eyebrow,
  title,
  subtitle,
  accentColor,
  items,
  filenameBase,
  minRole = 'student_viewer',
  storageKey,
  showTrainerSignOff = false,
  toolSlug,
  loadedArtifact,
  onClearLoadedArtifact,
}: ChecklistWorkbenchProps) {
  const { locale, pick, t } = useI18n();
  const { activeRole, user } = useAuth();
  const allowed = meetsMinimumRole(activeRole, minRole);

  const [state, setState] = useState<StoredChecklistState>(() => {
    if (!storageKey) return EMPTY_STATE;
    const loaded = readJsonStorage<StoredChecklistState>(
      storageKey,
      1,
      EMPTY_STATE,
      isChecklistState
    );
    return {
      checked: loaded.checked ?? {},
      notes: loaded.notes ?? {},
      trainerName: typeof loaded.trainerName === 'string' ? loaded.trainerName : '',
      signOffNote: typeof loaded.signOffNote === 'string' ? loaded.signOffNote : '',
      signedOffDate: typeof loaded.signedOffDate === 'string' ? loaded.signedOffDate : '',
    };
  });
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!loadedArtifact || loadedArtifact.artifact_type !== 'client_report') return;
    const payload = loadedArtifact.payload as Record<string, unknown> | null;
    if (!payload || typeof payload !== 'object' || payload.kind !== 'checklist') return;
    const matchesTarget =
      (toolSlug && loadedArtifact.tool_slug === toolSlug) ||
      payload.filenameBase === filenameBase;
    if (!matchesTarget || !Array.isArray(payload.items)) return;

    const nextChecked: Record<string, boolean> = {};
    const nextNotes: Record<string, string> = {};
    for (const rawItem of payload.items) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const entry = rawItem as Record<string, unknown>;
      if (typeof entry.id === 'string') {
        nextChecked[entry.id] = Boolean(entry.done);
        nextNotes[entry.id] = typeof entry.note === 'string' ? entry.note : '';
      }
    }
    const signOff =
      payload.trainerSignOff && typeof payload.trainerSignOff === 'object'
        ? (payload.trainerSignOff as Record<string, unknown>)
        : null;
    setState({
      checked: nextChecked,
      notes: nextNotes,
      trainerName: typeof signOff?.trainerName === 'string' ? signOff.trainerName : '',
      signOffNote: typeof signOff?.signOffNote === 'string' ? signOff.signOffNote : '',
      signedOffDate: typeof signOff?.signedOffDate === 'string' ? signOff.signedOffDate : '',
    });
    onClearLoadedArtifact?.();
  }, [filenameBase, loadedArtifact, onClearLoadedArtifact, toolSlug]);

  useEffect(() => {
    if (!storageKey) return;
    writeJsonStorage(storageKey, 1, state);
  }, [state, storageKey]);

  const stats = useMemo(() => {
    const totalWeight = items.reduce((sum, i) => sum + i.weight, 0);
    const doneWeight = items.reduce((sum, i) => sum + (state.checked[i.id] ? i.weight : 0), 0);
    const doneCount = items.filter((i) => state.checked[i.id]).length;
    const score = totalWeight > 0 ? Math.round((doneWeight / totalWeight) * 100) : 0;
    return { doneCount, totalCount: items.length, score };
  }, [state.checked, items]);

  const buildReport = useCallback((): StructuredReport => {
    const sections: StructuredReport['sections'] = [
      {
        heading: locale === 'bn' ? 'চেকলিস্ট ফলাফল' : 'Checklist Results',
        table: {
          headers:
            locale === 'bn' ? ['আইটেম', 'অবস্থা', 'নোট'] : ['Item', 'Status', 'Notes'],
          rows: items.map((item) => [
            pick(item.title),
            state.checked[item.id]
              ? locale === 'bn'
                ? 'সম্পন্ন'
                : 'Done'
              : locale === 'bn'
                ? 'বাকি'
                : 'Pending',
            state.notes[item.id] ?? '',
          ]),
        },
      },
    ];

    if (
      showTrainerSignOff &&
      (state.trainerName.trim() || state.signOffNote.trim() || state.signedOffDate)
    ) {
      sections.push({
        heading: locale === 'bn' ? 'প্রশিক্ষক সাইন-অফ (স্থানীয় নোট)' : 'Trainer Sign-Off (Local Note)',
        bullets: [
          `${locale === 'bn' ? 'প্রশিক্ষক' : 'Trainer'}: ${state.trainerName.trim() || '—'}`,
          `${locale === 'bn' ? 'তারিখ' : 'Date'}: ${state.signedOffDate || '—'}`,
          `${locale === 'bn' ? 'মন্তব্য' : 'Notes'}: ${state.signOffNote.trim() || '—'}`,
        ],
      });
    }

    return {
      title: pick(title),
      generatedAt: new Date().toISOString().slice(0, 10),
      locale,
      executiveSummary:
        locale === 'bn'
          ? `সম্পন্ন হয়েছে: ${stats.doneCount} / ${stats.totalCount} (${stats.score}%)।`
          : `Completed ${stats.doneCount} of ${stats.totalCount} items (${stats.score}%).`,
      sections,
    };
  }, [
    items,
    locale,
    pick,
    showTrainerSignOff,
    state.checked,
    state.notes,
    state.signOffNote,
    state.signedOffDate,
    state.trainerName,
    stats.doneCount,
    stats.score,
    stats.totalCount,
    title,
  ]);

  const handleSaveArtifact = useCallback(async () => {
    if (!user) return { ok: false, hint: t.phase2.common.saveSignInHint };
    const res = await saveWorkspaceArtifact({
      toolSlug: toolSlug || filenameBase,
      artifactType: 'client_report',
      title: `${pick(title)} (${stats.score}%)`,
      locale,
      payload: {
        kind: 'checklist',
        filenameBase,
        score: stats.score,
        doneCount: stats.doneCount,
        totalCount: stats.totalCount,
        items: items.map((item) => ({
          id: item.id,
          title: pick(item.title),
          done: Boolean(state.checked[item.id]),
          note: state.notes[item.id] ?? '',
        })),
        ...(showTrainerSignOff
          ? {
              trainerSignOff: {
                trainerName: state.trainerName.trim(),
                signOffNote: state.signOffNote.trim(),
                signedOffDate: state.signedOffDate,
              },
            }
          : {}),
      } as unknown as Json,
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
  }, [
    filenameBase,
    items,
    locale,
    pick,
    showTrainerSignOff,
    state,
    stats.doneCount,
    stats.score,
    stats.totalCount,
    t,
    title,
    toolSlug,
    user,
  ]);

  const handleReset = () => {
    setState(EMPTY_STATE);
    if (storageKey) {
      removeStorageKey(storageKey);
    }
    setConfirmReset(false);
  };

  if (!allowed) {
    return (
      <div className="space-y-6">
        <header className="pb-5 border-b border-[#E2E8F0]">
          <h1 className="text-2xl font-bold text-[#0F172A]">{pick(title)}</h1>
        </header>
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center max-w-xl">
          <Lock className="w-6 h-6 text-[#B45309] mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#0F172A] mt-3">
            {t.phase2.common.restrictedTitle}
          </h2>
          <p className="text-sm text-[#475569] mt-2">
            {locale === 'bn'
              ? `এই মডিউলটি ব্যবহারের জন্য অন্তত ${minRole} ভূমিকা প্রয়োজন।`
              : `This module requires ${minRole} access or higher.`}
          </p>
          <p className="text-xs font-mono text-[#64748B] mt-3">
            {locale === 'bn' ? 'সক্রিয় ভূমিকা' : 'Active role'}: {activeRole}
          </p>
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
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <Button variant="danger" size="sm" onClick={handleReset}>
              {locale === 'bn' ? 'হ্যাঁ, রিসেট করুন' : 'Confirm reset'}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
              {locale === 'bn' ? 'বাতিল' : 'Cancel'}
            </Button>
          </div>
        ) : (
          <Button variant="secondary" size="sm" onClick={() => setConfirmReset(true)}>
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.phase2.common.resetChecklist}</span>
          </Button>
        )}
      </section>

      <section className="space-y-3">
        {items.map((item) => {
          const isDone = Boolean(state.checked[item.id]);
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
                    setState((prev) => ({
                      ...prev,
                      checked: { ...prev.checked, [item.id]: e.target.checked },
                    }))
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
                value={state.notes[item.id] ?? ''}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    notes: { ...prev.notes, [item.id]: e.target.value },
                  }))
                }
                placeholder={
                  locale === 'bn'
                    ? 'ঐচ্ছিক নোট বা প্রমাণ লিংক...'
                    : 'Optional notes or evidence link...'
                }
                aria-label={`${locale === 'bn' ? 'নোট' : 'Notes for'} ${pick(item.title)}`}
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs text-[#0F172A]"
              />
            </div>
          );
        })}
      </section>

      {showTrainerSignOff && (
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              {locale === 'bn' ? 'প্রশিক্ষক সাইন-অফ নোট (স্থানীয়)' : 'Trainer Sign-Off Note (Local)'}
            </h2>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
              {locale === 'bn'
                ? 'এই নোটটি শুধুমাত্র আপনার ব্রাউজারে সংরক্ষিত থাকে ও এক্সপোর্টে যুক্ত হয়। সার্ভার-ভেরিফায়েড প্রশিক্ষক সাইন-অফ চালু করতে supabase/proposals/005_trainer_signoff_and_member_display_proposal.sql প্রস্তাবটি পর্যালোচনা করুন।'
                : 'Stored locally in your browser and included in exports. For server-verified trainer sign-offs, review SQL proposal 005_trainer_signoff_and_member_display_proposal.sql (not executed yet).'}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{locale === 'bn' ? 'প্রশিক্ষকের নাম' : 'Trainer name'}</span>
              <input
                type="text"
                value={state.trainerName}
                onChange={(e) => setState((prev) => ({ ...prev, trainerName: e.target.value }))}
                placeholder={locale === 'bn' ? 'যেমন: করিম আহমেদ' : 'e.g. Karim Ahmed'}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A]"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-[#334155]">
              <span>{locale === 'bn' ? 'সাইন-অফ তারিখ' : 'Sign-off date'}</span>
              <input
                type="date"
                value={state.signedOffDate}
                onChange={(e) => setState((prev) => ({ ...prev, signedOffDate: e.target.value }))}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A]"
              />
            </label>
          </div>
          <label className="block space-y-1 text-xs font-medium text-[#334155]">
            <span>{locale === 'bn' ? 'প্রশিক্ষকের মন্তব্য' : 'Trainer remarks'}</span>
            <textarea
              rows={2}
              value={state.signOffNote}
              onChange={(e) => setState((prev) => ({ ...prev, signOffNote: e.target.value }))}
              placeholder={
                locale === 'bn'
                  ? 'শিক্ষার্থীর প্র্যাকটিক্যাল দক্ষতা ও পরবর্তী অনুশীলন নোট...'
                  : 'Practical assessment remarks and next practice focus...'
              }
              className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] resize-y"
            />
          </label>
        </section>
      )}

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-4">
        <ExportToolbar
          filenameBase={filenameBase}
          buildReport={buildReport}
          onSave={handleSaveArtifact}
        />
      </section>
    </div>
  );
}
