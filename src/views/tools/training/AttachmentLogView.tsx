import { useState } from 'react';
import { Download, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { useAuth } from '../../../lib/auth/AuthContext';
import { callApi } from '../../../lib/supabase/trainingApi';
import { downloadCsv, downloadJson, downloadPdf, rowsToCsvString } from '../../../utils/exportEngine';
import { calculateAttachmentProgress } from '../../../utils/trainingTools';
import { ProposalNotice } from './ProposalNotice';

interface AttachmentLogEntry {
  id: string;
  date: string;
  task: string;
  skillsLearned: string;
  challenges: string;
  solutions: string;
  evidenceNote: string;
}

interface AttachmentProject {
  id: string;
  organizationName: string;
  supervisorName: string;
  supervisorRole: string;
  projectTitle: string;
  description: string;
  startDate: string;
  endDate: string;
  targetLogs: number;
  finalSummary: string;
  supervisorComments: string;
  logs: AttachmentLogEntry[];
}

const ATTACH_KEY = 'mt_training_attachments_v1';

const EMPTY_PROJECT: AttachmentProject = {
  id: '',
  organizationName: '',
  supervisorName: '',
  supervisorRole: '',
  projectTitle: '',
  description: '',
  startDate: '',
  endDate: '',
  targetLogs: 20,
  finalSummary: '',
  supervisorComments: '',
  logs: [],
};

export function AttachmentLogView() {
  const { locale } = useI18n();
  const { activeRole } = useAuth();
  const isBn = locale === 'bn';
  const isTrainer = activeRole === 'super_admin' || activeRole === 'admin_trainer';

  const [project, setProject] = useState<AttachmentProject>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(ATTACH_KEY) || 'null') as AttachmentProject | null;
      return saved ? { ...EMPTY_PROJECT, ...saved, logs: Array.isArray(saved.logs) ? saved.logs : [] } : EMPTY_PROJECT;
    } catch {
      return EMPTY_PROJECT;
    }
  });
  const [syncState, setSyncState] = useState<'idle' | 'synced' | 'local' | 'error'>('local');
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logTask, setLogTask] = useState('');
  const [logSkills, setLogSkills] = useState('');
  const [logChallenges, setLogChallenges] = useState('');
  const [logSolutions, setLogSolutions] = useState('');
  const [logEvidence, setLogEvidence] = useState('');

  const persist = (next: AttachmentProject) => {
    setProject(next);
    try { localStorage.setItem(ATTACH_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };

  const progress = calculateAttachmentProgress(project.logs.length, project.targetLogs);

  const handleAddLog = () => {
    if (!logTask.trim()) return;
    const entry: AttachmentLogEntry = {
      id: `log-${Date.now()}`,
      date: logDate,
      task: logTask.trim(),
      skillsLearned: logSkills.trim(),
      challenges: logChallenges.trim(),
      solutions: logSolutions.trim(),
      evidenceNote: logEvidence.trim(),
    };
    persist({ ...project, logs: [entry, ...project.logs] });
    setLogTask('');
    setLogSkills('');
    setLogChallenges('');
    setLogSolutions('');
    setLogEvidence('');
  };

  const handleSync = async () => {
    if (!project.organizationName.trim() || !project.projectTitle.trim()) {
      setSyncMsg('Organization name and project title are required before syncing.');
      return;
    }
    const payload = {
      organizationName: project.organizationName.trim(),
      supervisorName: project.supervisorName.trim(),
      supervisorRole: project.supervisorRole.trim(),
      projectTitle: project.projectTitle.trim(),
      description: project.description.trim(),
      startDate: project.startDate || null,
      endDate: project.endDate || null,
      finalSummary: project.finalSummary.trim(),
      logs: project.logs,
      progressPercent: progress,
      ...(isTrainer ? { supervisorComments: project.supervisorComments } : {}),
    };
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(project.id);
    const res = await callApi<{ project: Record<string, unknown> }>(
      isUuid ? `/api/training/attachments/${project.id}` : '/api/training/attachments',
      { method: isUuid ? 'PATCH' : 'POST', body: payload }
    );
    if (res.ok && res.data?.project) {
      persist({ ...project, id: String(res.data.project.id) });
      setSyncState('synced');
      setSyncMsg('Industrial attachment log synced to Supabase.');
    } else {
      setSyncState('local');
      setSyncMsg(res.error ?? null);
    }
  };

  const handleExportPdf = async () => {
    await downloadPdf('industrial-attachment-log', {
      title: project.projectTitle || 'Industrial Attachment Project Log',
      locale,
      executiveSummary: `${project.organizationName || 'Organization'} | Progress: ${progress}% (${project.logs.length}/${project.targetLogs} logs)`,
      sections: [
        {
          heading: 'Project Information',
          bullets: [
            `Organization: ${project.organizationName || '—'}`,
            `Supervisor: ${project.supervisorName || '—'}${project.supervisorRole ? ` (${project.supervisorRole})` : ''}`,
            `Period: ${project.startDate || '—'} to ${project.endDate || '—'}`,
            `Final Summary: ${project.finalSummary || '—'}`,
            `Supervisor Comments: ${project.supervisorComments || 'Pending review'}`,
          ],
        },
        {
          heading: 'Activity Logs',
          table: {
            headers: ['Date', 'Task', 'Skills Learned', 'Challenges', 'Solutions'],
            rows: project.logs.map((l) => [l.date, l.task, l.skillsLearned, l.challenges, l.solutions]),
          },
        },
      ],
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4338CA]">
            {isBn ? 'বেসিক কম্পিউটার ও ট্রেনিং · এটাচমেন্ট লগ' : 'Basic Computer & Training · Attachment'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'ইন্ডাস্ট্রিয়াল এটাচমেন্ট প্রজেক্ট লগ' : 'Industrial Attachment Project Log'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void handleSync()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Sync
          </button>
          <button
            type="button"
            onClick={() => downloadCsv('attachment-logs.csv', rowsToCsvString(['Date', 'Task', 'Skills', 'Challenges', 'Solutions', 'Evidence'], project.logs.map((l) => [l.date, l.task, l.skillsLearned, l.challenges, l.solutions, l.evidenceNote])))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={() => downloadJson('attachment-project', { ...project, progressPercent: progress })} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer">
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button type="button" onClick={() => void handleExportPdf()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer">
            <Download className="w-3.5 h-3.5" /> PDF Report
          </button>
        </div>
      </header>

      <ProposalNotice syncState={syncState} message={syncMsg} />

      <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0F172A]">Progress Tracker</h2>
          <span className="text-xs font-bold text-[#4338CA]">{progress}% ({project.logs.length} / {project.targetLogs} logs)</span>
        </div>
        <div className="w-full h-2.5 bg-[#F1F5F9] rounded-full overflow-hidden">
          <div className="h-full bg-[#4338CA] transition-all" style={{ width: `${progress}%` }} />
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">Project Information</h2>
          <input value={project.organizationName} onChange={(e) => persist({ ...project, organizationName: e.target.value })} placeholder="Organization / Company Name" className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <div className="grid grid-cols-2 gap-2.5">
            <input value={project.supervisorName} onChange={(e) => persist({ ...project, supervisorName: e.target.value })} placeholder="Supervisor Name" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input value={project.supervisorRole} onChange={(e) => persist({ ...project, supervisorRole: e.target.value })} placeholder="Supervisor Role" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          </div>
          <input value={project.projectTitle} onChange={(e) => persist({ ...project, projectTitle: e.target.value })} placeholder="Project Title" className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <textarea rows={2} value={project.description} onChange={(e) => persist({ ...project, description: e.target.value })} placeholder="Project scope and objectives..." className="w-full p-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
          <div className="grid grid-cols-3 gap-2.5">
            <input type="date" value={project.startDate} onChange={(e) => persist({ ...project, startDate: e.target.value })} className="h-9 px-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
            <input type="date" value={project.endDate} onChange={(e) => persist({ ...project, endDate: e.target.value })} className="h-9 px-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
            <input type="number" min={1} max={150} value={project.targetLogs} onChange={(e) => persist({ ...project, targetLogs: Number(e.target.value) || 20 })} placeholder="Target logs" className="h-9 px-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
          </div>
          <textarea rows={2} value={project.finalSummary} onChange={(e) => persist({ ...project, finalSummary: e.target.value })} placeholder="Final attachment summary..." className="w-full p-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
          <div>
            <label className="text-[11px] font-semibold text-[#475569] block mb-1">
              Supervisor / Trainer Comments {!isTrainer && '(Read-only for learners)'}
            </label>
            <textarea
              rows={2}
              readOnly={!isTrainer}
              value={project.supervisorComments}
              onChange={(e) => isTrainer && persist({ ...project, supervisorComments: e.target.value })}
              placeholder={isTrainer ? 'Write feedback or evaluation notes...' : 'Pending supervisor review...'}
              className="w-full p-2.5 text-xs rounded-lg border border-[#E2E8F0] read-only:bg-[#F8FAFC]"
            />
          </div>
        </section>

        <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">Add Daily / Weekly Log</h2>
          <input type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <textarea rows={2} value={logTask} onChange={(e) => setLogTask(e.target.value)} placeholder="Tasks completed..." className="w-full p-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
          <input value={logSkills} onChange={(e) => setLogSkills(e.target.value)} placeholder="Skills learned" className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <input value={logChallenges} onChange={(e) => setLogChallenges(e.target.value)} placeholder="Challenges faced" className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <input value={logSolutions} onChange={(e) => setLogSolutions(e.target.value)} placeholder="Solutions applied" className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <input value={logEvidence} onChange={(e) => setLogEvidence(e.target.value)} placeholder="Evidence URL / Drive note (optional)" className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <button type="button" onClick={handleAddLog} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add Log Entry
          </button>
        </section>
      </div>

      <section className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
        {project.logs.map((entry) => (
          <div key={entry.id} className="p-4 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono font-semibold text-[#4338CA]">{entry.date}</span>
              <button type="button" onClick={() => persist({ ...project, logs: project.logs.filter((l) => l.id !== entry.id) })} className="text-red-500 cursor-pointer" title="Delete log">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="font-medium text-[#0F172A]">{entry.task}</p>
            {entry.skillsLearned && <p className="text-[#475569]"><strong>Skills:</strong> {entry.skillsLearned}</p>}
            {entry.challenges && <p className="text-[#475569]"><strong>Challenges:</strong> {entry.challenges}</p>}
            {entry.solutions && <p className="text-[#475569]"><strong>Solutions:</strong> {entry.solutions}</p>}
            {entry.evidenceNote && <p className="text-[#64748B]"><strong>Evidence:</strong> {entry.evidenceNote}</p>}
          </div>
        ))}
        {!project.logs.length && (
          <p className="p-6 text-center text-xs text-[#64748B]">No log entries recorded yet.</p>
        )}
      </section>
    </div>
  );
}
