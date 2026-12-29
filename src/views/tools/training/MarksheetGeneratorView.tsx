import { useMemo, useState } from 'react';
import { Download, Plus, Printer, Trash2 } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { useAuth } from '../../../lib/auth/AuthContext';
import { callApi } from '../../../lib/supabase/trainingApi';
import { downloadCsv, downloadJson, downloadPdf, rowsToCsvString } from '../../../utils/exportEngine';
import {
  DEFAULT_GRADE_RULES,
  computeMarksheets,
  type GradeRule,
  type StudentMarkEntry,
  type SubjectDefinition,
} from '../../../utils/trainingTools';
import { ProposalNotice } from './ProposalNotice';

const SUBJECTS_KEY = 'mt_training_ms_subjects_v1';
const ENTRIES_KEY = 'mt_training_ms_entries_v1';

export function MarksheetGeneratorView() {
  const { locale } = useI18n();
  const { activeRole } = useAuth();
  const isBn = locale === 'bn';
  const canManage = activeRole === 'super_admin' || activeRole === 'admin_trainer';

  const [examName, setExamName] = useState('Final Assessment');
  const [institutionName, setInstitutionName] = useState('');
  const [passPercent, setPassPercent] = useState(40);
  const [enableRanking, setEnableRanking] = useState(false);
  const [gradeRules, setGradeRules] = useState<GradeRule[]>(DEFAULT_GRADE_RULES);
  const [syncState, setSyncState] = useState<'idle' | 'synced' | 'local' | 'error'>('local');
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const [subjects, setSubjects] = useState<SubjectDefinition[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SUBJECTS_KEY) || '[]') as SubjectDefinition[];
      return saved.length ? saved : [{ id: 'subj-1', subjectName: 'Computer Basics', maxMarks: 100, passMarks: 40 }];
    } catch {
      return [{ id: 'subj-1', subjectName: 'Computer Basics', maxMarks: 100, passMarks: 40 }];
    }
  });
  const [entries, setEntries] = useState<StudentMarkEntry[]>(() => {
    try { return JSON.parse(localStorage.getItem(ENTRIES_KEY) || '[]') as StudentMarkEntry[]; } catch { return []; }
  });

  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjMax, setNewSubjMax] = useState(100);
  const [newSubjPass, setNewSubjPass] = useState(40);
  const [newStudentName, setNewStudentName] = useState('');
  const [examUuid, setExamUuid] = useState('');

  const persist = (nextS: SubjectDefinition[], nextE: StudentMarkEntry[]) => {
    setSubjects(nextS);
    setEntries(nextE);
    try {
      localStorage.setItem(SUBJECTS_KEY, JSON.stringify(nextS));
      localStorage.setItem(ENTRIES_KEY, JSON.stringify(nextE));
    } catch { /* ignore */ }
  };

  const results = useMemo(
    () => computeMarksheets(subjects, entries, { gradeRules, passPercent, enableRanking }),
    [subjects, entries, gradeRules, passPercent, enableRanking]
  );

  const addSubject = () => {
    if (!newSubjName.trim() || newSubjMax <= 0) return;
    const subj: SubjectDefinition = {
      id: `subj-${Date.now()}`,
      subjectName: newSubjName.trim(),
      maxMarks: newSubjMax,
      passMarks: Math.min(Math.max(0, newSubjPass), newSubjMax),
    };
    persist([...subjects, subj], entries);
    setNewSubjName('');
  };

  const addStudent = () => {
    if (!newStudentName.trim()) return;
    const entry: StudentMarkEntry = {
      studentId: `stu-${Date.now()}`,
      studentName: newStudentName.trim(),
      marksBySubject: {},
    };
    persist(subjects, [...entries, entry]);
    setNewStudentName('');
  };

  const updateMark = (
    studentId: string,
    subjectId: string,
    patch: Partial<{ obtained: number | null; isAbsent: boolean; isIncomplete: boolean }>
  ) => {
    const next = entries.map((e) => {
      if (e.studentId !== studentId) return e;
      const prev = e.marksBySubject[subjectId] ?? { obtained: null };
      return {
        ...e,
        marksBySubject: {
          ...e.marksBySubject,
          [subjectId]: { ...prev, ...patch },
        },
      };
    });
    persist(subjects, next);
  };

  const handleSyncMarks = async () => {
    if (!canManage || !examUuid.trim()) {
      setSyncMsg('Enter a synced Exam UUID to upload marks to Supabase (Proposal 007).');
      return;
    }
    const bulkEntries = entries.flatMap((e) =>
      subjects.map((s) => {
        const m = e.marksBySubject[s.id];
        return {
          subjectId: s.id,
          studentId: e.studentId,
          obtainedMarks: m?.isAbsent || m?.isIncomplete ? null : m?.obtained ?? null,
          isAbsent: Boolean(m?.isAbsent),
          isIncomplete: Boolean(m?.isIncomplete),
        };
      })
    );
    const res = await callApi('/api/training/marks/bulk', {
      method: 'POST',
      body: { examId: examUuid.trim(), entries: bulkEntries },
    });
    if (res.ok) {
      setSyncState('synced');
      setSyncMsg('Marks synced to Supabase.');
    } else {
      setSyncState('local');
      setSyncMsg(res.error ?? null);
    }
  };

  const handleExportPdf = async () => {
    await downloadPdf('batch-marksheet-summary', {
      title: `${examName} — Marksheet Summary`,
      locale,
      executiveSummary: `${institutionName || 'Training Center'} · Students: ${results.length} | Passed: ${results.filter((r) => r.status === 'pass').length}`,
      sections: [
        {
          heading: 'Results',
          table: {
            headers: ['Student', 'Total', 'Percent', 'Grade', 'GPA', 'Status', ...(enableRanking ? ['Rank'] : [])],
            rows: results.map((r) => [
              r.studentName,
              `${r.totalObtained}/${r.totalMax}`,
              `${r.percentage}%`,
              r.grade,
              r.gpa.toFixed(2),
              r.status.toUpperCase(),
              ...(enableRanking ? [r.rank ? String(r.rank) : '—'] : []),
            ]),
          },
        },
      ],
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 print:hidden">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4338CA]">
            {isBn ? 'বেসিক কম্পিউটার ও ট্রেনিং · ফলাফল' : 'Basic Computer & Training · Grading'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'মার্কশিট জেনারেটর' : 'Marksheet Generator'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer">
            <Printer className="w-3.5 h-3.5" /> {isBn ? 'প্রিন্ট / PDF' : 'Print'}
          </button>
          <button
            type="button"
            onClick={() => downloadCsv('marksheets.csv', rowsToCsvString(['Student', 'Obtained', 'Max', 'Percent', 'Grade', 'GPA', 'Status', 'Rank', 'Issues'], results.map((r) => [r.studentName, String(r.totalObtained), String(r.totalMax), `${r.percentage}%`, r.grade, r.gpa.toFixed(2), r.status, r.rank ? String(r.rank) : '', r.issues.join('; ')])))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={() => downloadJson('marksheets', { examName, subjects, results })} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer">
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button type="button" onClick={() => void handleExportPdf()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer">
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </header>

      <div className="print:hidden">
        <ProposalNotice syncState={syncState} message={syncMsg} />
      </div>

      <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input value={institutionName} onChange={(e) => setInstitutionName(e.target.value)} placeholder="Institution Name" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <input value={examName} onChange={(e) => setExamName(e.target.value)} placeholder="Exam Title" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <label className="flex items-center gap-2 text-xs text-[#334155]">
            <span>Pass %</span>
            <input type="number" min={0} max={100} value={passPercent} onChange={(e) => setPassPercent(Number(e.target.value) || 0)} className="w-20 h-9 px-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
            <input type="checkbox" checked={enableRanking} onChange={(e) => setEnableRanking(e.target.checked)} />
            Enable Ranking (Pass only)
          </label>
        </div>

        <div className="flex flex-wrap gap-2 items-center pt-1">
          <span className="text-[11px] font-semibold text-[#64748B]">Grade Scale:</span>
          {gradeRules.map((rule, idx) => (
            <div key={rule.label} className="flex items-center gap-1 px-2 py-1 rounded border border-[#E2E8F0] text-[11px]">
              <span className="font-semibold">{rule.label}</span>
              <input
                type="number"
                min={0}
                max={100}
                value={rule.minPercent}
                onChange={(e) => setGradeRules(gradeRules.map((r, i) => (i === idx ? { ...r, minPercent: Number(e.target.value) || 0 } : r)))}
                className="w-11 px-1 border rounded text-center"
              />
              <span>%</span>
            </div>
          ))}
        </div>

        {canManage && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
            <div className="flex gap-2">
              <input value={newSubjName} onChange={(e) => setNewSubjName(e.target.value)} placeholder="Subject Name" className="flex-1 h-8 px-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
              <input type="number" min={1} value={newSubjMax} onChange={(e) => setNewSubjMax(Number(e.target.value) || 100)} placeholder="Max" className="w-16 h-8 px-2 text-xs rounded-lg border border-[#E2E8F0]" />
              <input type="number" min={0} value={newSubjPass} onChange={(e) => setNewSubjPass(Number(e.target.value) || 0)} placeholder="Pass" className="w-16 h-8 px-2 text-xs rounded-lg border border-[#E2E8F0]" />
              <button type="button" onClick={addSubject} className="px-2.5 h-8 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1">
                <Plus className="w-3 h-3" /> Subject
              </button>
            </div>
            <div className="flex gap-2">
              <input value={newStudentName} onChange={(e) => setNewStudentName(e.target.value)} placeholder="Student Name" className="flex-1 h-8 px-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
              <button type="button" onClick={addStudent} className="px-3 h-8 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1">
                <Plus className="w-3 h-3" /> Student
              </button>
              <input value={examUuid} onChange={(e) => setExamUuid(e.target.value)} placeholder="Exam UUID (sync)" className="w-36 h-8 px-2 text-[11px] font-mono rounded-lg border border-[#E2E8F0]" />
              <button type="button" onClick={() => void handleSyncMarks()} className="px-2.5 h-8 rounded-lg border border-[#E2E8F0] text-[11px] font-semibold cursor-pointer">
                Sync
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
            <tr>
              <th className="p-3">Student</th>
              {subjects.map((s) => (
                <th key={s.id} className="p-3">
                  <div className="flex items-center gap-1">
                    <span>{s.subjectName} ({s.maxMarks})</span>
                    {canManage && subjects.length > 1 && (
                      <button type="button" onClick={() => persist(subjects.filter((x) => x.id !== s.id), entries)} className="text-red-500 print:hidden cursor-pointer">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </th>
              ))}
              <th className="p-3">Total</th>
              <th className="p-3">%</th>
              <th className="p-3">Grade / GPA</th>
              <th className="p-3">Status</th>
              {enableRanking && <th className="p-3">Rank</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {entries.map((entry, idx) => {
              const res = results[idx];
              return (
                <tr key={entry.studentId}>
                  <td className="p-3 font-semibold text-[#0F172A]">{entry.studentName}</td>
                  {subjects.map((s) => {
                    const m = entry.marksBySubject[s.id] ?? { obtained: null, isAbsent: false, isIncomplete: false };
                    return (
                      <td key={s.id} className="p-3">
                        <div className="space-y-1">
                          <input
                            type="number"
                            disabled={m.isAbsent || m.isIncomplete}
                            value={m.obtained ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              updateMark(entry.studentId, s.id, { obtained: raw === '' ? null : Number(raw), isAbsent: false, isIncomplete: false });
                            }}
                            placeholder={`0–${s.maxMarks}`}
                            className="w-20 h-7 px-2 rounded border border-[#E2E8F0] text-xs disabled:bg-[#F1F5F9]"
                          />
                          <div className="flex gap-2 text-[10px] text-[#64748B] print:hidden">
                            <label className="flex items-center gap-0.5 cursor-pointer">
                              <input type="checkbox" checked={Boolean(m.isAbsent)} onChange={(e) => updateMark(entry.studentId, s.id, { isAbsent: e.target.checked, isIncomplete: false, obtained: null })} /> AB
                            </label>
                            <label className="flex items-center gap-0.5 cursor-pointer">
                              <input type="checkbox" checked={Boolean(m.isIncomplete)} onChange={(e) => updateMark(entry.studentId, s.id, { isIncomplete: e.target.checked, isAbsent: false, obtained: null })} /> INC
                            </label>
                          </div>
                        </div>
                      </td>
                    );
                  })}
                  <td className="p-3 font-mono">{res.totalObtained}/{res.totalMax}</td>
                  <td className="p-3 font-mono">{res.percentage}%</td>
                  <td className="p-3 font-semibold">{res.grade} ({res.gpa.toFixed(1)})</td>
                  <td className="p-3">
                    <span className={`font-semibold uppercase text-[11px] ${res.status === 'pass' ? 'text-emerald-700' : res.status === 'fail' ? 'text-red-600' : 'text-amber-700'}`}>
                      {res.status}
                    </span>
                    {res.issues.length > 0 && <p className="text-[10px] text-[#64748B] mt-0.5">{res.issues.join(' · ')}</p>}
                  </td>
                  {enableRanking && <td className="p-3 font-bold text-[#4338CA]">{res.rank ?? '—'}</td>}
                </tr>
              );
            })}
            {!entries.length && (
              <tr><td colSpan={subjects.length + (enableRanking ? 6 : 5)} className="p-6 text-center text-[#64748B]">Add subjects and students above to calculate marksheets. No sample marks are fabricated.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
