import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Eye, EyeOff, Plus, Printer, RefreshCw, Trash2 } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { useAuth } from '../../../lib/auth/AuthContext';
import { callApi } from '../../../lib/supabase/trainingApi';
import { readScopedJsonStorage, writeScopedJsonStorage } from '../../../lib/workspace/activeWorkspace';
import { downloadCsv, downloadJson, downloadPdf, rowsToCsvString } from '../../../utils/exportEngine';
import {
  DEFAULT_GRADE_RULES,
  computeMarksheets,
  isUuid,
  type GradeRule,
  type StudentMarkEntry,
  type SubjectDefinition,
} from '../../../utils/trainingTools';
import { ProposalNotice } from './ProposalNotice';

interface CloudExamRow {
  id: string;
  name: string;
  passPercent: number;
  rankEnabled: boolean;
  resultsReleased: boolean;
}

interface CloudSubjectRow extends SubjectDefinition {
  examId: string;
}

interface CloudStudentRow {
  id: string;
  fullName: string;
}

const SUBJECTS_KEY = 'mt_training_ms_subjects_v1';
const ENTRIES_KEY = 'mt_training_ms_entries_v1';
const DEFAULT_SUBJECTS: SubjectDefinition[] = [
  { id: 'subj-1', subjectName: 'Computer Basics', maxMarks: 100, passMarks: 40 },
];

export function MarksheetGeneratorView() {
  const { locale } = useI18n();
  const { activeRole, activeWorkspaceId } = useAuth();
  const isBn = locale === 'bn';
  const canManage = activeRole === 'super_admin' || activeRole === 'admin_trainer';

  const [examName, setExamName] = useState('Final Assessment');
  const [institutionName, setInstitutionName] = useState('');
  const [passPercent, setPassPercent] = useState(40);
  const [enableRanking, setEnableRanking] = useState(false);
  const [gradeRules, setGradeRules] = useState<GradeRule[]>(DEFAULT_GRADE_RULES);
  const [syncState, setSyncState] = useState<'idle' | 'synced' | 'local' | 'error'>('local');
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [loadingCloud, setLoadingCloud] = useState(false);

  const [cloudExams, setCloudExams] = useState<CloudExamRow[]>([]);
  const [cloudSubjects, setCloudSubjects] = useState<CloudSubjectRow[]>([]);
  const [cloudStudents, setCloudStudents] = useState<CloudStudentRow[]>([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [resultsReleased, setResultsReleased] = useState(false);

  const [subjects, setSubjects] = useState<SubjectDefinition[]>(() => {
    const saved = readScopedJsonStorage<SubjectDefinition[]>(SUBJECTS_KEY, activeWorkspaceId, []);
    return saved.length ? saved : DEFAULT_SUBJECTS;
  });
  const [entries, setEntries] = useState<StudentMarkEntry[]>(() =>
    readScopedJsonStorage<StudentMarkEntry[]>(ENTRIES_KEY, activeWorkspaceId, [])
  );

  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjMax, setNewSubjMax] = useState(100);
  const [newSubjPass, setNewSubjPass] = useState(40);
  const [newStudentName, setNewStudentName] = useState('');

  useEffect(() => {
    setSelectedExamId('');
    setResultsReleased(false);
    const savedS = readScopedJsonStorage<SubjectDefinition[]>(SUBJECTS_KEY, activeWorkspaceId, []);
    const savedE = readScopedJsonStorage<StudentMarkEntry[]>(ENTRIES_KEY, activeWorkspaceId, []);
    setSubjects(savedS.length ? savedS : DEFAULT_SUBJECTS);
    setEntries(savedE);
  }, [activeWorkspaceId]);

  const persistLocal = (nextS: SubjectDefinition[], nextE: StudentMarkEntry[]) => {
    setSubjects(nextS);
    setEntries(nextE);
    if (!selectedExamId) {
      writeScopedJsonStorage(SUBJECTS_KEY, activeWorkspaceId, nextS);
      writeScopedJsonStorage(ENTRIES_KEY, activeWorkspaceId, nextE);
    }
  };

  const applyCloudExam = useCallback(
    async (
      examId: string,
      examsList: CloudExamRow[],
      subjectsList: CloudSubjectRow[],
      studentsList: CloudStudentRow[]
    ) => {
      const exam = examsList.find((e) => e.id === examId);
      if (!exam) return;
      setSelectedExamId(exam.id);
      setExamName(exam.name);
      setPassPercent(exam.passPercent);
      setEnableRanking(exam.rankEnabled);
      setResultsReleased(exam.resultsReleased);

      const examSubjs = subjectsList
        .filter((s) => s.examId === exam.id)
        .map(({ id, subjectName, maxMarks, passMarks }) => ({ id, subjectName, maxMarks, passMarks }));
      setSubjects(examSubjs);

      const marksRes = await callApi<{ marks: Array<Record<string, unknown>> }>(
        `/api/training/marks?examId=${encodeURIComponent(exam.id)}`
      );
      const byStudent = new Map<string, StudentMarkEntry>();
      for (const st of studentsList) {
        byStudent.set(st.id, { studentId: st.id, studentName: st.fullName, marksBySubject: {} });
      }
      if (marksRes.ok && marksRes.data) {
        for (const m of marksRes.data.marks) {
          const sid = String(m.student_id ?? '');
          const subId = String(m.subject_id ?? '');
          let entry = byStudent.get(sid);
          if (!entry) {
            entry = { studentId: sid, studentName: 'Enrolled Student', marksBySubject: {} };
            byStudent.set(sid, entry);
          }
          entry.marksBySubject[subId] = {
            obtained: m.obtained_marks === null || m.obtained_marks === undefined ? null : Number(m.obtained_marks),
            isAbsent: Boolean(m.is_absent),
            isIncomplete: Boolean(m.is_incomplete),
          };
        }
        setSyncState('synced');
        setSyncMsg(null);
      } else {
        setSyncState('error');
        setSyncMsg(marksRes.error ?? 'Unable to load marks for selected exam.');
      }
      setEntries(Array.from(byStudent.values()));
    },
    []
  );

  const refreshCloud = useCallback(async () => {
    setLoadingCloud(true);
    const [examRes, stuRes] = await Promise.all([
      callApi<{ exams: Array<Record<string, unknown>>; subjects: Array<Record<string, unknown>> }>('/api/training/exams'),
      callApi<{ students: Array<Record<string, unknown>> }>('/api/training/students'),
    ]);
    setLoadingCloud(false);

    if (!examRes.ok && !stuRes.ok) {
      setSyncState('local');
      setSyncMsg(examRes.error ?? stuRes.error ?? null);
      return;
    }

    const mappedExams: CloudExamRow[] = examRes.ok && examRes.data
      ? examRes.data.exams.map((e) => ({
          id: String(e.id),
          name: String(e.name ?? ''),
          passPercent: Number(e.pass_percent ?? 40),
          rankEnabled: Boolean(e.rank_enabled),
          resultsReleased: Boolean(e.results_released),
        }))
      : [];
    const mappedSubjs: CloudSubjectRow[] = examRes.ok && examRes.data
      ? examRes.data.subjects.map((s) => ({
          id: String(s.id),
          examId: String(s.exam_id ?? ''),
          subjectName: String(s.subject_name ?? ''),
          maxMarks: Number(s.max_marks ?? 100),
          passMarks: Number(s.pass_marks ?? 0),
        }))
      : [];
    const mappedStudents: CloudStudentRow[] = stuRes.ok && stuRes.data
      ? stuRes.data.students.map((s) => ({ id: String(s.id), fullName: String(s.full_name ?? '') }))
      : [];

    setCloudExams(mappedExams);
    setCloudSubjects(mappedSubjs);
    setCloudStudents(mappedStudents);

    if (selectedExamId && mappedExams.some((e) => e.id === selectedExamId)) {
      await applyCloudExam(selectedExamId, mappedExams, mappedSubjs, mappedStudents);
    } else if (examRes.ok && stuRes.ok) {
      setSyncState('synced');
      setSyncMsg(null);
    } else {
      setSyncState('error');
      setSyncMsg(examRes.error ?? stuRes.error ?? null);
    }
  }, [applyCloudExam, selectedExamId, activeWorkspaceId]);

  useEffect(() => {
    void refreshCloud();
  }, [refreshCloud]);

  const results = useMemo(
    () => computeMarksheets(subjects, entries, { gradeRules, passPercent, enableRanking }),
    [subjects, entries, gradeRules, passPercent, enableRanking]
  );

  const statusLabel = (status: string) => {
    if (!isBn) return status;
    if (status === 'pass') return 'উত্তীর্ণ';
    if (status === 'fail') return 'অনুত্তীর্ণ';
    if (status === 'absent') return 'অনুপস্থিত';
    if (status === 'incomplete') return 'অসম্পূর্ণ';
    return status;
  };

  const addSubject = () => {
    if (!newSubjName.trim() || newSubjMax <= 0) return;
    if (selectedExamId) {
      setSyncMsg(isBn
        ? 'বিষয় সম্পাদনা করতে লোকাল খসড়া মোডে যান অথবা অ্যাডমিট কার্ড জেনারেটরে নতুন ক্লাউড পরীক্ষা তৈরি করুন।'
        : 'Switch to Local Draft mode to edit subjects, or create a new cloud exam in Admit Card Generator.');
      return;
    }
    const subj: SubjectDefinition = {
      id: `subj-${Date.now()}`,
      subjectName: newSubjName.trim(),
      maxMarks: newSubjMax,
      passMarks: Math.min(Math.max(0, newSubjPass), newSubjMax),
    };
    persistLocal([...subjects, subj], entries);
    setNewSubjName('');
  };

  const addStudent = () => {
    if (!newStudentName.trim()) return;
    const entry: StudentMarkEntry = {
      studentId: `stu-${Date.now()}`,
      studentName: newStudentName.trim(),
      marksBySubject: {},
    };
    persistLocal(subjects, [...entries, entry]);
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
    persistLocal(subjects, next);
  };

  const handleSyncMarks = async () => {
    if (!canManage) return;
    if (!isUuid(selectedExamId)) {
      setSyncState('error');
      setSyncMsg(isBn ? 'নম্বর আপলোডের আগে বৈধ UUID-যুক্ত ক্লাউড পরীক্ষা নির্বাচন করুন।' : 'Select a synced cloud exam with valid UUIDs before uploading marks.');
      return;
    }
    const bulkEntries = entries
      .filter((e) => isUuid(e.studentId))
      .flatMap((e) =>
        subjects
          .filter((s) => isUuid(s.id))
          .map((s) => {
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

    if (!bulkEntries.length) {
      setSyncState('error');
      setSyncMsg(isBn ? 'সিঙ্ক করার মতো কোনো ক্লাউড শিক্ষার্থী/বিষয় UUID জোড়া পাওয়া যায়নি।' : 'No cloud-linked student/subject UUID pairs found to sync.');
      return;
    }

    const res = await callApi<{ inserted: number; updated: number; failed: Array<{ id: string; error: string }> }>(
      '/api/training/marks/bulk',
      {
        method: 'POST',
        body: { examId: selectedExamId, entries: bulkEntries },
      }
    );
    if (res.ok && res.data) {
      const { inserted, updated, failed } = res.data;
      if (failed.length > 0) {
        setSyncState('error');
        setSyncMsg(isBn
          ? `আংশিক সিঙ্ক সম্পন্ন: ${inserted}টি নতুন, ${updated}টি হালনাগাদ, ${failed.length}টি ব্যর্থ (${failed[0].error})।`
          : `Marks synced partially: ${inserted} inserted, ${updated} updated, ${failed.length} failed (${failed[0].error}).`);
      } else {
        setSyncState('synced');
        setSyncMsg(isBn
          ? `নম্বর সিঙ্ক সম্পন্ন: ${inserted}টি নতুন, ${updated}টি হালনাগাদ।`
          : `Marks synced: ${inserted} inserted, ${updated} updated.`);
      }
    } else {
      setSyncState('error');
      setSyncMsg(res.error ?? (isBn ? 'নম্বর সিঙ্ক করতে ব্যর্থ হয়েছে।' : 'Failed to sync marks.'));
    }
  };

  const handleToggleRelease = async () => {
    if (!canManage || !isUuid(selectedExamId)) return;
    const nextState = !resultsReleased;
    const res = await callApi<{ exam: Record<string, unknown> }>(
      `/api/training/exams/${selectedExamId}/release`,
      { method: 'PATCH', body: { resultsReleased: nextState } }
    );
    if (res.ok && res.data?.exam) {
      const updatedReleased = Boolean(res.data.exam.results_released);
      setResultsReleased(updatedReleased);
      setCloudExams((prev) => prev.map((e) => (e.id === selectedExamId ? { ...e, resultsReleased: updatedReleased } : e)));
      setSyncState('synced');
      setSyncMsg(updatedReleased
        ? (isBn ? 'ফলাফল প্রকাশিত হয়েছে — শিক্ষার্থীরা এখন তাদের নম্বর দেখতে পারবে।' : 'Results released — students can now view their marks.')
        : (isBn ? 'ফলাফল শিক্ষার্থীদের কাছ থেকে লুকানো হয়েছে।' : 'Results hidden from students.'));
    } else {
      setSyncState('error');
      setSyncMsg(res.error ?? (isBn ? 'ফলাফল প্রকাশের অবস্থা পরিবর্তন করা যায়নি।' : 'Unable to update result release state.'));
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

  const isCloudMode = isUuid(selectedExamId);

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
          <button
            type="button"
            disabled={loadingCloud}
            onClick={() => void refreshCloud()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingCloud ? 'animate-spin' : ''}`} /> {isBn ? 'রিফ্রেশ' : 'Refresh'}
          </button>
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
          <button type="button" onClick={() => downloadJson('marksheets', { examName, resultsReleased, source: isCloudMode ? 'cloud' : 'local', subjects, results })} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer">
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
        <div className="flex flex-wrap items-center gap-2.5 pb-2 border-b border-[#E2E8F0]">
          <select
            value={selectedExamId}
            onChange={(e) => {
              const id = e.target.value;
              if (!id) {
                setSelectedExamId('');
                const savedS = readScopedJsonStorage<SubjectDefinition[]>(SUBJECTS_KEY, activeWorkspaceId, []);
                const savedE = readScopedJsonStorage<StudentMarkEntry[]>(ENTRIES_KEY, activeWorkspaceId, []);
                setSubjects(savedS.length ? savedS : DEFAULT_SUBJECTS);
                setEntries(savedE);
                setResultsReleased(false);
              } else {
                void applyCloudExam(id, cloudExams, cloudSubjects, cloudStudents);
              }
            }}
            className="flex-1 min-w-[220px] h-9 px-3 text-xs rounded-lg border border-[#E2E8F0] bg-white"
          >
            <option value="">{isBn ? 'লোকাল খসড়া মোড (শুধু ব্রাউজার)' : 'Local Draft Mode (browser only)'}</option>
            {cloudExams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name} · {ex.resultsReleased ? (isBn ? 'প্রকাশিত' : 'Released') : (isBn ? 'লুকানো' : 'Hidden')} ({isBn ? 'ক্লাউড' : 'Cloud'})
              </option>
            ))}
          </select>

          {canManage && isCloudMode && (
            <>
              <button
                type="button"
                onClick={() => void handleSyncMarks()}
                className="h-9 px-3 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer"
              >
                {isBn ? 'নম্বর ক্লাউডে সিঙ্ক করুন' : 'Sync Marks to Cloud'}
              </button>
              <button
                type="button"
                onClick={() => void handleToggleRelease()}
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                  resultsReleased
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-amber-300 bg-amber-50 text-amber-800'
                }`}
              >
                {resultsReleased ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {resultsReleased
                  ? (isBn ? 'ফলাফল প্রকাশিত (লুকান)' : 'Results Released (Hide)')
                  : (isBn ? 'ফলাফল লুকানো (প্রকাশ করুন)' : 'Results Hidden (Release)')}
              </button>
            </>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input value={institutionName} onChange={(e) => setInstitutionName(e.target.value)} placeholder={isBn ? 'প্রতিষ্ঠানের নাম' : 'Institution Name'} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <input value={examName} onChange={(e) => setExamName(e.target.value)} placeholder={isBn ? 'পরীক্ষার শিরোনাম' : 'Exam Title'} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <label className="flex items-center gap-2 text-xs text-[#334155]">
            <span>{isBn ? 'পাস %' : 'Pass %'}</span>
            <input type="number" min={0} max={100} value={passPercent} onChange={(e) => setPassPercent(Number(e.target.value) || 0)} className="w-20 h-9 px-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer">
            <input type="checkbox" checked={enableRanking} onChange={(e) => setEnableRanking(e.target.checked)} />
            {isBn ? 'র‍্যাংকিং চালু (শুধু উত্তীর্ণ)' : 'Enable Ranking (Pass only)'}
          </label>
        </div>

        <div className="flex flex-wrap gap-2 items-center pt-1">
          <span className="text-[11px] font-semibold text-[#64748B]">
            {isBn ? 'গ্রেড স্কেল:' : 'Grade Scale:'}
          </span>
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

        {canManage && !isCloudMode && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <input value={newSubjName} onChange={(e) => setNewSubjName(e.target.value)} placeholder={isBn ? 'বিষয়ের নাম' : 'Subject Name'} className="flex-1 min-w-[120px] h-8 px-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
              <input type="number" min={1} value={newSubjMax} onChange={(e) => setNewSubjMax(Number(e.target.value) || 100)} placeholder={isBn ? 'পূর্ণমান' : 'Max'} className="w-16 h-8 px-2 text-xs rounded-lg border border-[#E2E8F0]" />
              <input type="number" min={0} value={newSubjPass} onChange={(e) => setNewSubjPass(Number(e.target.value) || 0)} placeholder={isBn ? 'পাস' : 'Pass'} className="w-16 h-8 px-2 text-xs rounded-lg border border-[#E2E8F0]" />
              <button type="button" onClick={addSubject} className="px-2.5 h-8 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1">
                <Plus className="w-3 h-3" /> {isBn ? 'বিষয়' : 'Subject'}
              </button>
            </div>
            <div className="flex gap-2">
              <input value={newStudentName} onChange={(e) => setNewStudentName(e.target.value)} placeholder={isBn ? 'শিক্ষার্থীর নাম (লোকাল খসড়া)' : 'Student Name (Local draft)'} className="flex-1 h-8 px-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
              <button type="button" onClick={addStudent} className="px-3 h-8 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1">
                <Plus className="w-3 h-3" /> {isBn ? 'শিক্ষার্থী' : 'Student'}
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
            <tr>
              <th className="p-3">{isBn ? 'শিক্ষার্থী' : 'Student'}</th>
              {subjects.map((s) => (
                <th key={s.id} className="p-3">
                  <div className="flex items-center gap-1">
                    <span>{s.subjectName} ({s.maxMarks})</span>
                    {canManage && !isCloudMode && subjects.length > 1 && (
                      <button type="button" onClick={() => persistLocal(subjects.filter((x) => x.id !== s.id), entries)} className="text-red-500 print:hidden cursor-pointer" aria-label={isBn ? 'বিষয় মুছুন' : 'Delete subject'}>
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </th>
              ))}
              <th className="p-3">{isBn ? 'মোট' : 'Total'}</th>
              <th className="p-3">%</th>
              <th className="p-3">{isBn ? 'গ্রেড / GPA' : 'Grade / GPA'}</th>
              <th className="p-3">{isBn ? 'অবস্থা' : 'Status'}</th>
              {enableRanking && <th className="p-3">{isBn ? 'র‍্যাংক' : 'Rank'}</th>}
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
                            disabled={!canManage || m.isAbsent || m.isIncomplete}
                            value={m.obtained ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              updateMark(entry.studentId, s.id, { obtained: raw === '' ? null : Number(raw), isAbsent: false, isIncomplete: false });
                            }}
                            placeholder={`0–${s.maxMarks}`}
                            className="w-20 h-7 px-2 rounded border border-[#E2E8F0] text-xs disabled:bg-[#F1F5F9]"
                          />
                          {canManage && (
                            <div className="flex gap-2 text-[10px] text-[#64748B] print:hidden">
                              <label className="flex items-center gap-0.5 cursor-pointer">
                                <input type="checkbox" checked={Boolean(m.isAbsent)} onChange={(e) => updateMark(entry.studentId, s.id, { isAbsent: e.target.checked, isIncomplete: false, obtained: null })} /> {isBn ? 'অনু.' : 'AB'}
                              </label>
                              <label className="flex items-center gap-0.5 cursor-pointer">
                                <input type="checkbox" checked={Boolean(m.isIncomplete)} onChange={(e) => updateMark(entry.studentId, s.id, { isIncomplete: e.target.checked, isAbsent: false, obtained: null })} /> {isBn ? 'অসম্পূ.' : 'INC'}
                              </label>
                            </div>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  <td className="p-3 font-mono">{res.totalObtained}/{res.totalMax}</td>
                  <td className="p-3 font-mono">{res.percentage}%</td>
                  <td className="p-3 font-semibold">{res.grade} ({res.gpa.toFixed(1)})</td>
                  <td className="p-3">
                    <span className={`font-semibold uppercase text-[11px] ${res.status === 'pass' ? 'text-emerald-700' : res.status === 'fail' ? 'text-red-600' : 'text-amber-700'}`}>
                      {statusLabel(res.status)}
                    </span>
                    {res.issues.length > 0 && <p className="text-[10px] text-[#64748B] mt-0.5">{res.issues.join(' · ')}</p>}
                  </td>
                  {enableRanking && <td className="p-3 font-bold text-[#4338CA]">{res.rank ?? '—'}</td>}
                </tr>
              );
            })}
            {!entries.length && (
              <tr>
                <td colSpan={subjects.length + (enableRanking ? 6 : 5)} className="p-6 text-center text-[#64748B]">
                  {isCloudMode
                    ? resultsReleased
                      ? (isBn ? 'এই পরীক্ষার জন্য এখনো কোনো নম্বর এন্ট্রি করা হয়নি।' : 'No marks recorded for this exam yet.')
                      : (isBn ? 'ফলাফল বর্তমানে প্রশিক্ষক দ্বারা লুকানো আছে অথবা এখনো কোনো নম্বর এন্ট্রি করা হয়নি।' : 'Results are currently hidden by the trainer or no marks are entered yet.')
                    : (isBn ? 'মার্কশিট হিসাব করতে উপরে বিষয় ও শিক্ষার্থী যোগ করুন। কোনো কাল্পনিক নম্বর তৈরি করা হয় না।' : 'Add subjects and students above to calculate marksheets. No sample marks are fabricated.')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
