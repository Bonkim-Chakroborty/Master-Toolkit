import { useState } from 'react';
import { Download, Plus, Send } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { useAuth } from '../../../lib/auth/AuthContext';
import { callApi } from '../../../lib/supabase/trainingApi';
import { downloadCsv, rowsToCsvString } from '../../../utils/exportEngine';
import { ProposalNotice } from './ProposalNotice';

interface HomeworkItem {
  id: string;
  title: string;
  description: string;
  instructions: string;
  maxMarks: number;
  dueAt: string;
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
}

const HW_KEY = 'mt_training_homework_v1';
const SUB_KEY = 'mt_training_hw_subs_v1';

export function HomeworkTrackerView() {
  const { locale } = useI18n();
  const { activeRole, user } = useAuth();
  const isBn = locale === 'bn';
  const isTrainer = activeRole === 'super_admin' || activeRole === 'admin_trainer';

  const [homework, setHomework] = useState<HomeworkItem[]>(() => {
    try { return JSON.parse(localStorage.getItem(HW_KEY) || '[]') as HomeworkItem[]; } catch { return []; }
  });
  const [subs, setSubs] = useState<HomeworkSub[]>(() => {
    try { return JSON.parse(localStorage.getItem(SUB_KEY) || '[]') as HomeworkSub[]; } catch { return []; }
  });
  const [syncState, setSyncState] = useState<'idle' | 'synced' | 'local' | 'error'>('local');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [maxMarks, setMaxMarks] = useState(10);
  const [dueAt, setDueAt] = useState('');

  const [selectedHwId, setSelectedHwId] = useState('');
  const [subText, setSubText] = useState('');
  const [subLink, setSubLink] = useState('');

  const persist = (nextHw: HomeworkItem[], nextSub: HomeworkSub[]) => {
    setHomework(nextHw);
    setSubs(nextSub);
    try {
      localStorage.setItem(HW_KEY, JSON.stringify(nextHw));
      localStorage.setItem(SUB_KEY, JSON.stringify(nextSub));
    } catch { /* ignore */ }
  };

  const handleCreate = async () => {
    if (!isTrainer || !title.trim()) return;
    const cloud = await callApi<{ homework: Record<string, unknown> }>('/api/training/homework', {
      method: 'POST',
      body: { title: title.trim(), description: desc, instructions: desc, maxMarks, dueAt: dueAt || null },
    });
    if (cloud.ok) setSyncState('synced');
    const item: HomeworkItem = {
      id: cloud.ok && cloud.data ? String(cloud.data.homework.id) : `hw-${Date.now()}`,
      title: title.trim(),
      description: desc,
      instructions: desc,
      maxMarks,
      dueAt,
    };
    persist([item, ...homework], subs);
    setSelectedHwId(item.id);
    setTitle('');
    setDesc('');
  };

  const handleSubmit = async () => {
    if (!selectedHwId || !subText.trim()) return;
    const hw = homework.find((h) => h.id === selectedHwId);
    const isLate = Boolean(hw?.dueAt && new Date() > new Date(hw.dueAt));
    const cloud = await callApi(`/api/training/homework/${selectedHwId}/submit`, {
      method: 'POST',
      body: { content: subText.trim(), attachmentUrl: subLink.trim() },
    });
    if (cloud.ok) setSyncState('synced');
    const rec: HomeworkSub = {
      id: `sub-${Date.now()}`,
      homeworkId: selectedHwId,
      studentLabel: user?.email ?? 'Current Learner',
      content: subText.trim(),
      attachmentUrl: subLink.trim(),
      isLate,
      status: 'submitted',
      marks: null,
      feedback: '',
    };
    persist(homework, [rec, ...subs]);
    setSubText('');
    setSubLink('');
  };

  const handleGrade = (subId: string, marks: number, feedback: string) => {
    if (!isTrainer) return;
    persist(
      homework,
      subs.map((s) => (s.id === subId ? { ...s, status: 'reviewed', marks, feedback } : s))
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
        <button
          type="button"
          onClick={() => downloadCsv('homework-progress.csv', rowsToCsvString(['Student', 'Late', 'Status', 'Marks', 'Feedback'], subs.map((s) => [s.studentLabel, s.isLate ? 'Yes' : 'No', s.status, String(s.marks ?? ''), s.feedback])))}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> CSV Report
        </button>
      </header>

      <ProposalNotice syncState={syncState} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {isTrainer && (
          <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">Create Assignment</h2>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Assignment Title" className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Instructions & requirements..." className="w-full p-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
            <div className="grid grid-cols-2 gap-2.5">
              <input type="number" min={1} max={1000} value={maxMarks} onChange={(e) => setMaxMarks(Number(e.target.value) || 10)} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
              <input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            </div>
            <button type="button" onClick={() => void handleCreate()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Publish Homework
            </button>
          </section>
        )}

        <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">Submit Homework</h2>
          <select value={selectedHwId} onChange={(e) => setSelectedHwId(e.target.value)} className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0] bg-white">
            <option value="">Select assignment...</option>
            {homework.map((h) => <option key={h.id} value={h.id}>{h.title} (Max {h.maxMarks})</option>)}
          </select>
          <textarea rows={3} value={subText} onChange={(e) => setSubText(e.target.value)} placeholder="Write your solution or summary..." className="w-full p-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
          <input value={subLink} onChange={(e) => setSubLink(e.target.value)} placeholder="Optional attachment URL (https://...)" className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <button type="button" onClick={() => void handleSubmit()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Submit Work
          </button>
        </section>
      </div>

      <section className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
        {subs.map((s) => (
          <div key={s.id} className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0F172A]">{s.studentLabel} {s.isLate && <span className="text-red-600">(Late)</span>}</span>
              <span className="text-xs font-semibold uppercase text-[#4338CA]">{s.status} {s.marks !== null ? `· ${s.marks} marks` : ''}</span>
            </div>
            <p className="text-xs text-[#475569]">{s.content}</p>
            {isTrainer && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" onClick={() => handleGrade(s.id, homework.find((h) => h.id === s.homeworkId)?.maxMarks ?? 10, 'Reviewed and accepted.')} className="px-2.5 py-1 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-medium cursor-pointer">
                  Mark Full Score
                </button>
                <button type="button" onClick={() => handleGrade(s.id, 0, 'Please revise and resubmit.')} className="px-2.5 py-1 rounded border border-amber-200 bg-amber-50 text-amber-800 text-xs font-medium cursor-pointer">
                  Needs Revision
                </button>
              </div>
            )}
          </div>
        ))}
        {!subs.length && <p className="p-6 text-center text-xs text-[#64748B]">No submissions recorded yet.</p>}
      </section>
    </div>
  );
}
