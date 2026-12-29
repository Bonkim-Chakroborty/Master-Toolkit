import { useEffect, useState } from 'react';
import { Download, ExternalLink, Plus, RefreshCw, Send } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { useAuth } from '../../../lib/auth/AuthContext';
import { callApi } from '../../../lib/supabase/trainingApi';
import { readScopedJsonStorage, writeScopedJsonStorage } from '../../../lib/workspace/activeWorkspace';
import { downloadCsv, rowsToCsvString } from '../../../utils/exportEngine';
import { isUuid, isValidHttpUrl } from '../../../utils/trainingTools';
import { ProposalNotice } from './ProposalNotice';

interface HomeworkItem {
  id: string;
  title: string;
  description: string;
  instructions: string;
  maxMarks: number;
  dueAt: string;
  status: 'draft' | 'open' | 'closed';
  source?: 'cloud' | 'local';
}

interface HomeworkSub {
  id: string;
  homeworkId: string;
  studentLabel: string;
  content: string;
  attachmentUrl: string;
  isLate: boolean;
  status: 'submitted' | 'reviewed' | 'needs_revision';
  marks: number | null;
  feedback: string;
  source?: 'cloud' | 'local';
}

const HW_KEY = 'mt_training_homework_v1';
const SUB_KEY = 'mt_training_hw_subs_v1';

export function HomeworkTrackerView() {
  const { locale } = useI18n();
  const { activeRole, user, activeWorkspaceId } = useAuth();
  const isBn = locale === 'bn';
  const isTrainer = activeRole === 'super_admin' || activeRole === 'admin_trainer';

  const [homework, setHomework] = useState<HomeworkItem[]>(() =>
    readScopedJsonStorage<HomeworkItem[]>(HW_KEY, activeWorkspaceId, [])
  );
  const [subs, setSubs] = useState<HomeworkSub[]>(() =>
    readScopedJsonStorage<HomeworkSub[]>(SUB_KEY, activeWorkspaceId, [])
  );
  const [syncState, setSyncState] = useState<'idle' | 'synced' | 'local' | 'error'>('local');
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [maxMarks, setMaxMarks] = useState(10);
  const [dueAt, setDueAt] = useState('');

  const [selectedHwId, setSelectedHwId] = useState('');
  const [subText, setSubText] = useState('');
  const [subLink, setSubLink] = useState('');
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { marks: string; feedback: string }>>({});

  useEffect(() => {
    setHomework(readScopedJsonStorage<HomeworkItem[]>(HW_KEY, activeWorkspaceId, []));
    setSubs(readScopedJsonStorage<HomeworkSub[]>(SUB_KEY, activeWorkspaceId, []));
    setSelectedHwId('');
  }, [activeWorkspaceId]);

  const persist = (nextHw: HomeworkItem[], nextSub: HomeworkSub[]) => {
    setHomework(nextHw);
    setSubs(nextSub);
    writeScopedJsonStorage(HW_KEY, activeWorkspaceId, nextHw);
    writeScopedJsonStorage(SUB_KEY, activeWorkspaceId, nextSub);
  };

  const hwStatusLabel = (status: HomeworkItem['status'] | HomeworkSub['status']) => {
    if (!isBn) return status.replace('_', ' ');
    const map: Record<string, string> = {
      draft: 'ড্রাফট',
      open: 'খোলা',
      closed: 'বন্ধ',
      submitted: 'জমা হয়েছে',
      reviewed: 'পর্যালোচিত',
      needs_revision: 'সংশোধন প্রয়োজন',
    };
    return map[status] ?? status;
  };

  const refreshCloud = async () => {
    const res = await callApi<{
      homework: Array<Record<string, unknown>>;
      submissions: Array<Record<string, unknown>>;
    }>('/api/training/homework');
    if (res.ok && res.data) {
      const mappedHw: HomeworkItem[] = res.data.homework.map((h) => ({
        id: String(h.id),
        title: String(h.title ?? ''),
        description: String(h.description ?? ''),
        instructions: String(h.instructions ?? ''),
        maxMarks: Number(h.max_marks ?? 10),
        dueAt: String(h.due_at ?? ''),
        status: (h.status as HomeworkItem['status']) ?? 'open',
        source: 'cloud',
      }));
      const mappedSub: HomeworkSub[] = res.data.submissions.map((s) => ({
        id: String(s.id),
        homeworkId: String(s.homework_id ?? ''),
        studentLabel: String(s.student_user_id ?? 'Learner').slice(0, 8),
        content: String(s.content ?? ''),
        attachmentUrl: String(s.attachment_url ?? ''),
        isLate: Boolean(s.is_late),
        status: (s.status as HomeworkSub['status']) ?? 'submitted',
        marks: s.marks === null || s.marks === undefined ? null : Number(s.marks),
        feedback: String(s.feedback ?? ''),
        source: 'cloud',
      }));
      persist(mappedHw, mappedSub);
      if (!selectedHwId && mappedHw[0]?.id) setSelectedHwId(mappedHw[0].id);
      setSyncState('synced');
      setSyncMsg(null);
    } else {
      setSyncState('local');
      setSyncMsg(res.error ?? null);
    }
  };

  useEffect(() => {
    void refreshCloud();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async () => {
    if (!isTrainer) return;
    if (!title.trim()) {
      setSyncState('error');
      setSyncMsg(isBn ? 'অ্যাসাইনমেন্টের শিরোনাম লিখুন।' : 'Assignment title is required.');
      return;
    }
    const isoDueAt = dueAt ? new Date(dueAt).toISOString() : null;
    const cloud = await callApi<{ homework: Record<string, unknown> }>('/api/training/homework', {
      method: 'POST',
      body: { title: title.trim(), description: desc, instructions: desc, maxMarks, dueAt: isoDueAt, status: 'open' },
    });
    if (cloud.ok && cloud.data) {
      setSyncState('synced');
      setSyncMsg(null);
      const item: HomeworkItem = {
        id: String(cloud.data.homework.id),
        title: title.trim(),
        description: desc,
        instructions: desc,
        maxMarks,
        dueAt,
        status: 'open',
        source: 'cloud',
      };
      persist([item, ...homework], subs);
      setSelectedHwId(item.id);
    } else if (cloud.code === 'MIGRATION_REQUIRED' || cloud.code === 'AUTH_REQUIRED') {
      const item: HomeworkItem = {
        id: `hw-${Date.now()}`,
        title: title.trim(),
        description: desc,
        instructions: desc,
        maxMarks,
        dueAt,
        status: 'open',
        source: 'local',
      };
      setSyncState('local');
      setSyncMsg(cloud.error ?? 'Saved as local draft.');
      persist([item, ...homework], subs);
      setSelectedHwId(item.id);
    } else {
      setSyncState('error');
      setSyncMsg(cloud.error ?? 'Failed to publish homework.');
      return;
    }
    setTitle('');
    setDesc('');
  };

  const handleSubmit = async (isResubmit = false) => {
    if (!selectedHwId || !subText.trim()) {
      setSyncState('error');
      setSyncMsg(isBn ? 'অ্যাসাইনমেন্ট নির্বাচন করুন এবং উত্তর লিখুন।' : 'Select an assignment and write your submission.');
      return;
    }
    if (!isValidHttpUrl(subLink)) {
      setSyncState('error');
      setSyncMsg('Attachment URL must start with http:// or https://');
      return;
    }
    const hw = homework.find((h) => h.id === selectedHwId);
    if (hw?.status === 'closed' && !isResubmit) {
      setSyncState('error');
      setSyncMsg('This homework is closed and no longer accepts new submissions.');
      return;
    }
    const isLate = Boolean(hw?.dueAt && new Date() > new Date(hw.dueAt));

    if (isUuid(selectedHwId)) {
      const endpoint = isResubmit
        ? `/api/training/homework/${selectedHwId}/resubmit`
        : `/api/training/homework/${selectedHwId}/submit`;
      const cloud = await callApi<{ submission: Record<string, unknown> }>(endpoint, {
        method: isResubmit ? 'PATCH' : 'POST',
        body: { content: subText.trim(), attachmentUrl: subLink.trim() },
      });
      if (cloud.ok) {
        setSyncState('synced');
        setSyncMsg(isResubmit ? 'Homework resubmitted to Supabase.' : 'Homework submitted to Supabase.');
        setSubText('');
        setSubLink('');
        await refreshCloud();
        return;
      }
      if (cloud.code !== 'MIGRATION_REQUIRED' && cloud.code !== 'AUTH_REQUIRED') {
        setSyncState('error');
        setSyncMsg(cloud.error ?? 'Submission rejected.');
        return;
      }
    }

    const learnerLabel = user?.email ?? 'Current Learner';
    const existingLocalIdx = isResubmit
      ? subs.findIndex((s) => s.homeworkId === selectedHwId && s.source !== 'cloud' && s.studentLabel === learnerLabel)
      : -1;
    if (existingLocalIdx >= 0) {
      const updated = subs.map((s, idx) =>
        idx === existingLocalIdx
          ? { ...s, content: subText.trim(), attachmentUrl: subLink.trim(), status: 'submitted' as const, isLate }
          : s
      );
      persist(homework, updated);
    } else {
      const rec: HomeworkSub = {
        id: `sub-${Date.now()}`,
        homeworkId: selectedHwId,
        studentLabel: learnerLabel,
        content: subText.trim(),
        attachmentUrl: subLink.trim(),
        isLate,
        status: 'submitted',
        marks: null,
        feedback: '',
        source: 'local',
      };
      persist(homework, [rec, ...subs]);
    }
    setSubText('');
    setSubLink('');
    setSyncState('local');
    setSyncMsg(
      existingLocalIdx >= 0
        ? 'Local draft submission updated.'
        : 'Saved as local browser draft (Supabase sync pending Proposal 007).'
    );
  };

  const handleGrade = async (sub: HomeworkSub, status: 'reviewed' | 'needs_revision', marks: number | null, feedback: string) => {
    if (!isTrainer) return;
    if (isUuid(sub.id)) {
      const res = await callApi(`/api/training/homework/submissions/${sub.id}/grade`, {
        method: 'PATCH',
        body: { status, marks, feedback },
      });
      if (!res.ok) {
        setSyncState('error');
        setSyncMsg(res.error ?? 'Failed to save grade to Supabase.');
        return;
      }
      setSyncState('synced');
      setSyncMsg('Grade saved to Supabase.');
      await refreshCloud();
      return;
    }
    persist(
      homework,
      subs.map((s) => (s.id === sub.id ? { ...s, status, marks, feedback } : s))
    );
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4338CA]">
            {isBn ? 'বেসিক কম্পিউটার ও ট্রেনিং · হোমওয়ার্ক' : 'Basic Computer & Training · Homework'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'হোমওয়ার্ক সাবমিশন ট্র্যাকার' : 'Homework Submission Tracker'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void refreshCloud()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> {isBn ? 'সিঙ্ক' : 'Sync'}
          </button>
          <button
            type="button"
            onClick={() => downloadCsv('homework-progress.csv', rowsToCsvString(['Student', 'Late', 'Status', 'Marks', 'Feedback', 'Source'], subs.map((s) => [s.studentLabel, s.isLate ? 'Yes' : 'No', s.status, String(s.marks ?? ''), s.feedback, s.source ?? 'local'])))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> {isBn ? 'CSV রিপোর্ট' : 'CSV Report'}
          </button>
        </div>
      </header>

      <ProposalNotice syncState={syncState} message={syncMsg} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {isTrainer && (
          <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">{isBn ? 'নতুন অ্যাসাইনমেন্ট তৈরি করুন' : 'Create Assignment'}</h2>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={isBn ? 'অ্যাসাইনমেন্টের শিরোনাম' : 'Assignment Title'} className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={isBn ? 'নির্দেশনা ও শর্তাবলি...' : 'Instructions & requirements...'} className="w-full p-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
            <div className="grid grid-cols-2 gap-2.5">
              <input type="number" min={1} max={1000} value={maxMarks} onChange={(e) => setMaxMarks(Number(e.target.value) || 10)} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
              <input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            </div>
            <button type="button" onClick={() => void handleCreate()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> {isBn ? 'হোমওয়ার্ক প্রকাশ করুন' : 'Publish Homework'}
            </button>
          </section>
        )}

        <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">{isBn ? 'হোমওয়ার্ক জমা / পুনরায় জমা দিন' : 'Submit / Resubmit Homework'}</h2>
          <select value={selectedHwId} onChange={(e) => setSelectedHwId(e.target.value)} className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0] bg-white">
            <option value="">{isBn ? 'অ্যাসাইনমেন্ট নির্বাচন করুন...' : 'Select assignment...'}</option>
            {homework.map((h) => <option key={h.id} value={h.id}>{h.title} ({isBn ? `সর্বোচ্চ ${h.maxMarks}` : `Max ${h.maxMarks}`} · {hwStatusLabel(h.status)})</option>)}
          </select>
          <textarea rows={3} value={subText} onChange={(e) => setSubText(e.target.value)} placeholder={isBn ? 'আপনার সমাধান বা সারাংশ লিখুন...' : 'Write your solution or summary...'} className="w-full p-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
          <input value={subLink} onChange={(e) => setSubLink(e.target.value)} placeholder={isBn ? 'ঐচ্ছিক সংযুক্তি URL (https://...)' : 'Optional attachment URL (https://...)'} className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void handleSubmit(false)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer">
              <Send className="w-3.5 h-3.5" /> {isBn ? 'কাজ জমা দিন' : 'Submit Work'}
            </button>
            <button type="button" onClick={() => void handleSubmit(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold cursor-pointer">
              {isBn ? 'সংশোধিত কাজ পুনরায় জমা দিন' : 'Resubmit Revision'}
            </button>
          </div>
        </section>
      </div>

      <section className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
        {subs.map((s) => {
          const hwMax = homework.find((h) => h.id === s.homeworkId)?.maxMarks ?? 10;
          const draft = gradeDrafts[s.id] ?? {
            marks: s.marks !== null ? String(s.marks) : String(hwMax),
            feedback: s.feedback || '',
          };
          const parsedMarks = draft.marks.trim() === '' ? null : Number(draft.marks);
          const safeAttachment = s.attachmentUrl && isValidHttpUrl(s.attachmentUrl) ? s.attachmentUrl : '';
          return (
            <div key={s.id} className="p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0F172A]">
                  {s.studentLabel} {s.isLate && <span className="text-red-600">{isBn ? '(দেরিতে)' : '(Late)'}</span>}
                  <span className="ml-2 text-[10px] uppercase text-[#64748B]">[{s.source === 'cloud' ? (isBn ? 'ক্লাউড' : 'cloud') : isBn ? 'লোকাল' : 'local'}]</span>
                </span>
                <span className="text-xs font-semibold uppercase text-[#4338CA]">{hwStatusLabel(s.status)} {s.marks !== null ? `· ${s.marks}/${hwMax}` : ''}</span>
              </div>
              <p className="text-xs text-[#475569]">{s.content}</p>
              {safeAttachment && (
                <a
                  href={safeAttachment}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline break-all"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  {safeAttachment}
                </a>
              )}
              {s.feedback && <p className="text-[11px] text-[#334155]"><strong>{isBn ? 'ফিডব্যাক:' : 'Feedback:'}</strong> {s.feedback}</p>}
              {isTrainer && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="number"
                    min={0}
                    max={hwMax}
                    value={draft.marks}
                    onChange={(e) =>
                      setGradeDrafts((prev) => ({
                        ...prev,
                        [s.id]: { ...draft, marks: e.target.value },
                      }))
                    }
                    placeholder={isBn ? `নম্বর / ${hwMax}` : `Marks / ${hwMax}`}
                    className="w-24 h-8 px-2 rounded-lg border border-[#E2E8F0] text-xs"
                  />
                  <input
                    value={draft.feedback}
                    onChange={(e) =>
                      setGradeDrafts((prev) => ({
                        ...prev,
                        [s.id]: { ...draft, feedback: e.target.value },
                      }))
                    }
                    placeholder={isBn ? 'প্রশিক্ষকের ফিডব্যাক...' : 'Trainer feedback...'}
                    className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg border border-[#E2E8F0] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const validMarks =
                        parsedMarks === null || (Number.isFinite(parsedMarks) && parsedMarks >= 0 && parsedMarks <= hwMax)
                          ? parsedMarks
                          : hwMax;
                      void handleGrade(s, 'reviewed', validMarks, draft.feedback.trim() || 'Reviewed and accepted.');
                    }}
                    className="px-2.5 py-1.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-medium cursor-pointer"
                  >
                    {isBn ? 'মূল্যায়ন সংরক্ষণ' : 'Save Review'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleGrade(s, 'needs_revision', null, draft.feedback.trim() || 'Please revise and resubmit.')
                    }
                    className="px-2.5 py-1.5 rounded border border-amber-200 bg-amber-50 text-amber-800 text-xs font-medium cursor-pointer"
                  >
                    {isBn ? 'সংশোধন প্রয়োজন' : 'Needs Revision'}
                  </button>
                </div>
              )}
            </div>
          );
        })}
        {!subs.length && <p className="p-6 text-center text-xs text-[#64748B]">{isBn ? 'এখনো কোনো সাবমিশন জমা পড়েনি।' : 'No submissions recorded yet.'}</p>}
      </section>
    </div>
  );
}
