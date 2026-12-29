import { useCallback, useEffect, useState } from 'react';
import { Download, Plus, Printer, RefreshCw, Trash2, Upload } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { useAuth } from '../../../lib/auth/AuthContext';
import { callApi } from '../../../lib/supabase/trainingApi';
import { readScopedJsonStorage, writeScopedJsonStorage } from '../../../lib/workspace/activeWorkspace';
import { downloadPdf } from '../../../utils/exportEngine';
import { generateAdmitCode, isUuid } from '../../../utils/trainingTools';
import { ProposalNotice } from './ProposalNotice';

interface StoredStudent {
  id: string;
  fullName: string;
  rollNumber: string;
  registrationNumber: string;
  batchId: string;
  source?: 'cloud' | 'local';
}

interface CloudExam {
  id: string;
  name: string;
  courseTitle: string;
  examDate: string;
  examCenter: string;
  instructions: string;
  subjects: string[];
}

interface AdmitCardRecord {
  id: string;
  admitCode: string;
  examId?: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  registrationNumber: string;
  batchLabel: string;
  photoDataUrl?: string | null;
  source: 'cloud' | 'local';
}

const STUDENT_KEY = 'mt_training_students_v1';
const ADMIT_KEY = 'mt_training_admit_cards_v1';

function normalizeAdmitCards(saved: Array<Partial<AdmitCardRecord>>): AdmitCardRecord[] {
  return saved.map((c, idx) => ({
    id: String(c.id ?? `adm-local-${idx}`),
    admitCode: String(c.admitCode ?? ''),
    examId: c.examId,
    studentId: String(c.studentId ?? ''),
    studentName: String(c.studentName ?? ''),
    rollNumber: String(c.rollNumber ?? ''),
    registrationNumber: String(c.registrationNumber ?? ''),
    batchLabel: String(c.batchLabel ?? ''),
    photoDataUrl: c.photoDataUrl ?? null,
    source: c.source === 'cloud' ? 'cloud' : 'local',
  }));
}

export function AdmitCardGeneratorView() {
  const { locale } = useI18n();
  const { activeRole, activeWorkspaceId } = useAuth();
  const isBn = locale === 'bn';
  const canManage = activeRole === 'super_admin' || activeRole === 'admin_trainer';

  const [students, setStudents] = useState<StoredStudent[]>(() =>
    readScopedJsonStorage<StoredStudent[]>(STUDENT_KEY, activeWorkspaceId, [])
  );
  const [cloudExams, setCloudExams] = useState<CloudExam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [cards, setCards] = useState<AdmitCardRecord[]>(() =>
    normalizeAdmitCards(readScopedJsonStorage<Array<Partial<AdmitCardRecord>>>(ADMIT_KEY, activeWorkspaceId, []))
  );
  const [syncState, setSyncState] = useState<'idle' | 'synced' | 'local' | 'error'>('local');
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [loadingCloud, setLoadingCloud] = useState(false);

  const [institutionName, setInstitutionName] = useState('');
  const [examName, setExamName] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examCenter, setExamCenter] = useState('');
  const [subjectsText, setSubjectsText] = useState('MS Word\nMS Excel\nInternet & Email');
  const [instructions, setInstructions] = useState('Bring this admit card and a valid photo ID 20 minutes before the exam starts.');

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [batchLabel, setBatchLabel] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const saveCards = useCallback((next: AdmitCardRecord[]) => {
    setCards(next);
    writeScopedJsonStorage(ADMIT_KEY, activeWorkspaceId, next);
  }, [activeWorkspaceId]);

  useEffect(() => {
    setStudents(readScopedJsonStorage<StoredStudent[]>(STUDENT_KEY, activeWorkspaceId, []));
    setCards(normalizeAdmitCards(readScopedJsonStorage<Array<Partial<AdmitCardRecord>>>(ADMIT_KEY, activeWorkspaceId, [])));
    setSelectedExamId('');
    setSelectedStudentId('');
  }, [activeWorkspaceId]);

  const refreshCloud = useCallback(async () => {
    setLoadingCloud(true);
    const [examRes, stuRes, cardRes] = await Promise.all([
      callApi<{ exams: Array<Record<string, unknown>>; subjects: Array<Record<string, unknown>> }>('/api/training/exams'),
      callApi<{ students: Array<Record<string, unknown>> }>('/api/training/students'),
      callApi<{ admitCards: Array<Record<string, unknown>> }>('/api/training/admit-cards'),
    ]);
    setLoadingCloud(false);

    if (!examRes.ok && !stuRes.ok && !cardRes.ok) {
      setSyncState('local');
      setSyncMsg(examRes.error ?? stuRes.error ?? cardRes.error ?? null);
      return;
    }

    let mappedStudents: StoredStudent[] = [];
    if (stuRes.ok && stuRes.data) {
      mappedStudents = stuRes.data.students.map((s) => ({
        id: String(s.id),
        fullName: String(s.full_name ?? ''),
        rollNumber: String(s.roll_number ?? ''),
        registrationNumber: String(s.registration_number ?? ''),
        batchId: String(s.batch_id ?? ''),
        source: 'cloud',
      }));
      setStudents(mappedStudents);
    }

    if (examRes.ok && examRes.data) {
      const subjectsByExam = new Map<string, string[]>();
      for (const s of examRes.data.subjects) {
        const eid = String(s.exam_id ?? '');
        const list = subjectsByExam.get(eid) ?? [];
        list.push(String(s.subject_name ?? ''));
        subjectsByExam.set(eid, list);
      }
      const mappedExams: CloudExam[] = examRes.data.exams.map((e) => ({
        id: String(e.id),
        name: String(e.name ?? ''),
        courseTitle: String(e.course_title ?? ''),
        examDate: String(e.exam_date ?? ''),
        examCenter: String(e.exam_center ?? ''),
        instructions: String(e.instructions ?? ''),
        subjects: subjectsByExam.get(String(e.id)) ?? [],
      }));
      setCloudExams(mappedExams);
    }

    if (cardRes.ok && cardRes.data) {
      const studentLookup = new Map(mappedStudents.map((s) => [s.id, s]));
      const cloudCards: AdmitCardRecord[] = cardRes.data.admitCards.map((c) => {
        const stuId = String(c.student_id ?? '');
        const stu = studentLookup.get(stuId);
        return {
          id: String(c.id),
          admitCode: String(c.admit_code ?? ''),
          examId: String(c.exam_id ?? ''),
          studentId: stuId,
          studentName: stu?.fullName ?? 'Enrolled Student',
          rollNumber: String(c.roll_number ?? stu?.rollNumber ?? ''),
          registrationNumber: String(c.registration_number ?? stu?.registrationNumber ?? ''),
          batchLabel: stu?.batchId ?? '',
          photoDataUrl: null,
          source: 'cloud',
        };
      });
      setCards((prev) => {
        const localOnly = prev.filter((p) => p.source !== 'cloud');
        const next = [...cloudCards, ...localOnly];
        writeScopedJsonStorage(ADMIT_KEY, activeWorkspaceId, next);
        return next;
      });
    }

    const firstErr = !examRes.ok ? examRes.error : !stuRes.ok ? stuRes.error : !cardRes.ok ? cardRes.error : null;
    if (firstErr) {
      setSyncState('error');
      setSyncMsg(firstErr);
    } else {
      setSyncState('synced');
      setSyncMsg(null);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void refreshCloud();
  }, [refreshCloud]);

  const handleSelectExam = (id: string) => {
    setSelectedExamId(id);
    const match = cloudExams.find((e) => e.id === id);
    if (match) {
      setExamName(match.name);
      setCourseTitle(match.courseTitle);
      setExamDate(match.examDate);
      setExamCenter(match.examCenter);
      if (match.instructions) setInstructions(match.instructions);
      if (match.subjects.length) setSubjectsText(match.subjects.join('\n'));
    }
  };

  const handleSelectStudent = (id: string) => {
    setSelectedStudentId(id);
    const match = students.find((s) => s.id === id);
    if (match) {
      setStudentName(match.fullName);
      setRollNumber(match.rollNumber);
      setRegNumber(match.registrationNumber);
      setBatchLabel(match.batchId);
    }
  };

  const handlePhotoUpload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 1_000_000) {
      setFormError(isBn ? 'ছবিটি ১ MB-এর ছোট ইমেজ ফাইল হতে হবে।' : 'Photo must be an image under 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
        setFormError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddCard = async () => {
    if (!studentName.trim() || !examName.trim()) {
      setFormError(isBn ? 'পরীক্ষার নাম এবং শিক্ষার্থীর নাম আবশ্যক।' : 'Exam name and student name are required.');
      return;
    }
    setFormError(null);
    const code = generateAdmitCode('ADM');
    let source: 'cloud' | 'local' = 'local';
    let id = `adm-${Date.now()}`;

    if (canManage && isUuid(selectedExamId) && isUuid(selectedStudentId)) {
      const res = await callApi<{ admitCard: Record<string, unknown> }>('/api/training/admit-cards', {
        method: 'POST',
        body: {
          examId: selectedExamId,
          studentId: selectedStudentId,
          admitCode: code,
          rollNumber: rollNumber.trim(),
          registrationNumber: regNumber.trim(),
        },
      });
      if (res.ok && res.data?.admitCard) {
        id = String(res.data.admitCard.id);
        source = 'cloud';
        setSyncState('synced');
        setSyncMsg(isBn ? 'প্রবেশপত্র Supabase-এ সংরক্ষিত হয়েছে।' : 'Admit card saved to Supabase.');
      } else {
        setSyncState('error');
        setSyncMsg(res.error ?? (isBn ? 'ক্লাউডে সংরক্ষণ করা যায়নি; লোকাল খসড়া হিসেবে রাখা হয়েছে।' : 'Could not save admit card to cloud; stored as local draft.'));
        setFormError(res.error ?? (isBn ? 'ক্লাউড সেভ ব্যর্থ হয়েছে; লোকালে সংরক্ষণ করা হয়েছে।' : 'Cloud save failed; saved locally instead.'));
      }
    } else if (canManage && selectedExamId) {
      setSyncMsg(isBn ? 'লোকালে সংরক্ষিত। সিঙ্ক করতে বৈধ UUID-যুক্ত ক্লাউড শিক্ষার্থী নির্বাচন করুন।' : 'Saved locally. Select a cloud-enrolled student with a valid UUID to sync.');
    }

    const rec: AdmitCardRecord = {
      id,
      admitCode: code,
      examId: selectedExamId || undefined,
      studentId: selectedStudentId,
      studentName: studentName.trim(),
      rollNumber: rollNumber.trim(),
      registrationNumber: regNumber.trim(),
      batchLabel: batchLabel.trim(),
      photoDataUrl,
      source,
    };
    saveCards([rec, ...cards]);
    setStudentName('');
    setRollNumber('');
    setRegNumber('');
    setPhotoDataUrl(null);
  };

  const handleBulkFromRoster = async () => {
    if (!examName.trim() || !students.length) {
      setFormError(isBn ? 'আগে পরীক্ষার নাম লিখুন এবং ব্যাচ ও কোহর্ট ম্যানেজারে শিক্ষার্থী ভর্তি করুন।' : 'Enter an exam name and enroll students in Batch & Cohort Manager first.');
      return;
    }
    setFormError(null);
    const existingKeys = new Set(
      cards.map((c) => `${c.examId ?? ''}|${c.studentId}`).filter((k) => !k.endsWith('|'))
    );
    const candidates = students.filter((s) => !existingKeys.has(`${selectedExamId}|${s.id}`));
    if (!candidates.length) {
      setFormError(isBn ? 'তালিকাভুক্ত সকল শিক্ষার্থীর এই পরীক্ষার প্রবেশপত্র ইতিমধ্যেই তৈরি হয়েছে।' : 'All listed students already have admit cards for this exam.');
      return;
    }

    const added: AdmitCardRecord[] = [];
    let cloudErrors = 0;
    let cloudSaved = 0;

    for (let idx = 0; idx < candidates.length; idx += 1) {
      const s = candidates[idx];
      const code = generateAdmitCode('ADM');
      let id = `adm-${Date.now()}-${idx}`;
      let source: 'cloud' | 'local' = 'local';

      if (canManage && isUuid(selectedExamId) && isUuid(s.id)) {
        const res = await callApi<{ admitCard: Record<string, unknown> }>('/api/training/admit-cards', {
          method: 'POST',
          body: {
            examId: selectedExamId,
            studentId: s.id,
            admitCode: code,
            rollNumber: s.rollNumber,
            registrationNumber: s.registrationNumber,
          },
        });
        if (res.ok && res.data?.admitCard) {
          id = String(res.data.admitCard.id);
          source = 'cloud';
          cloudSaved += 1;
        } else {
          cloudErrors += 1;
        }
      }

      added.push({
        id,
        admitCode: code,
        examId: selectedExamId || undefined,
        studentId: s.id,
        studentName: s.fullName,
        rollNumber: s.rollNumber,
        registrationNumber: s.registrationNumber,
        batchLabel: s.batchId,
        photoDataUrl: null,
        source,
      });
    }

    saveCards([...added, ...cards]);
    if (cloudErrors > 0) {
      setSyncState('error');
      setSyncMsg(isBn
        ? `${cloudSaved}টি কার্ড সিঙ্ক হয়েছে; ${cloudErrors}টি ক্লাউডে সিঙ্ক হয়নি (লোকাল খসড়া হিসেবে রাখা হয়েছে)।`
        : `Synced ${cloudSaved} card(s); ${cloudErrors} could not sync to cloud (kept as local drafts).`);
    } else if (cloudSaved > 0) {
      setSyncState('synced');
      setSyncMsg(isBn
        ? `${cloudSaved}টি প্রবেশপত্র Supabase-এ সিঙ্ক হয়েছে।`
        : `Synced ${cloudSaved} admit card(s) to Supabase.`);
    }
  };

  const handleSyncExam = async () => {
    if (!canManage || !examName.trim()) {
      setFormError(isBn ? 'ক্লাউডে সিঙ্ক করার আগে পরীক্ষার নাম লিখুন।' : 'Enter an exam name before syncing to cloud.');
      return;
    }
    const subjects = subjectsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((subjectName) => ({ subjectName, maxMarks: 100, passMarks: 40 }));
    const res = await callApi<{ exam: Record<string, unknown> }>('/api/training/exams', {
      method: 'POST',
      body: {
        name: examName.trim(),
        courseTitle: courseTitle.trim(),
        examDate: examDate || null,
        examCenter: examCenter.trim(),
        instructions: instructions.trim(),
        subjects,
      },
    });
    if (res.ok && res.data?.exam) {
      const newId = String(res.data.exam.id);
      setSelectedExamId(newId);
      setSyncState('synced');
      setSyncMsg(isBn ? 'পরীক্ষা Supabase-এ সিঙ্ক হয়েছে (প্রস্তাব 007)।' : 'Exam synced to Supabase (Proposal 007).');
      await refreshCloud();
    } else {
      setSyncState('error');
      setSyncMsg(res.error ?? (isBn ? 'পরীক্ষা সিঙ্ক করা যায়নি।' : 'Failed to sync exam.'));
    }
  };

  const handleExportPdf = async () => {
    await downloadPdf('admit-cards-batch', {
      title: examName || 'Exam Admit Cards',
      locale,
      executiveSummary: `${institutionName || 'Training Center'} · ${cards.length} admit card(s)`,
      sections: [
        {
          heading: 'Admit Card Roster',
          table: {
            headers: ['Admit ID', 'Student', 'Roll', 'Reg No.', 'Batch', 'Source'],
            rows: cards.map((c) => [c.admitCode, c.studentName, c.rollNumber || '—', c.registrationNumber || '—', c.batchLabel || '—', c.source.toUpperCase()]),
          },
        },
      ],
    });
  };

  const subjectList = subjectsText.split('\n').map((s) => s.trim()).filter(Boolean);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 print:hidden">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4338CA]">
            {isBn ? 'বেসিক কম্পিউটার ও ট্রেনিং · প্রবেশপত্র' : 'Basic Computer & Training · Examinations'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'অ্যাডমিট কার্ড জেনারেটর' : 'Admit Card Generator'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loadingCloud}
            onClick={() => void refreshCloud()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingCloud ? 'animate-spin' : ''}`} /> {isBn ? 'রিফ্রেশ' : 'Refresh Cloud'}
          </button>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer">
            <Printer className="w-3.5 h-3.5" /> {isBn ? 'প্রিন্ট / PDF' : 'Print All Cards'}
          </button>
          <button type="button" onClick={() => void handleExportPdf()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer">
            <Download className="w-3.5 h-3.5" /> {isBn ? 'PDF সারাংশ' : 'PDF Summary'}
          </button>
        </div>
      </header>

      <div className="print:hidden">
        <ProposalNotice syncState={syncState} message={syncMsg} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 print:hidden">
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              {isBn ? 'পরীক্ষার বিবরণ' : 'Exam Details'}
            </h2>
            {canManage && (
              <button type="button" onClick={() => void handleSyncExam()} className="text-[11px] font-semibold text-[#4338CA] hover:underline cursor-pointer">
                {isBn ? 'পরীক্ষা ক্লাউডে সিঙ্ক করুন' : 'Sync Exam to Cloud'}
              </button>
            )}
          </div>
          {cloudExams.length > 0 && (
            <select
              value={selectedExamId}
              onChange={(e) => handleSelectExam(e.target.value)}
              className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0] bg-white"
            >
              <option value="">{isBn ? 'সিঙ্ককৃত ক্লাউড পরীক্ষা নির্বাচন করুন (বা নিচে খসড়া লিখুন)...' : 'Select synced cloud exam (or enter draft below)...'}</option>
              {cloudExams.map((e) => (
                <option key={e.id} value={e.id}>{e.name} {e.examDate ? `(${e.examDate})` : ''}</option>
              ))}
            </select>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input value={institutionName} onChange={(e) => setInstitutionName(e.target.value)} placeholder={isBn ? 'প্রতিষ্ঠানের নাম' : 'Institution Name'} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input value={examName} onChange={(e) => setExamName(e.target.value)} placeholder={isBn ? 'পরীক্ষার নাম (যেমন: চূড়ান্ত পরীক্ষা)' : 'Exam Name (e.g. Final Exam)'} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} placeholder={isBn ? 'কোর্স / প্রোগ্রাম' : 'Course / Program'} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          </div>
          <input value={examCenter} onChange={(e) => setExamCenter(e.target.value)} placeholder={isBn ? 'পরীক্ষার কেন্দ্র / কক্ষ' : 'Exam Center / Room'} className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <textarea rows={3} value={subjectsText} onChange={(e) => setSubjectsText(e.target.value)} placeholder={isBn ? 'প্রতি লাইনে একটি বিষয় লিখুন...' : 'One subject per line...'} className="w-full p-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
          <textarea rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder={isBn ? 'পরীক্ষার নির্দেশনা...' : 'Exam instructions...'} className="w-full p-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
        </section>

        <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              {isBn ? 'শিক্ষার্থীর প্রবেশপত্র যোগ করুন' : 'Add Student Admit Card'}
            </h2>
            {students.length > 0 && canManage && (
              <button type="button" onClick={() => void handleBulkFromRoster()} className="text-[11px] font-semibold text-[#4338CA] hover:underline cursor-pointer">
                {isBn ? `সবার জন্য তৈরি করুন (${students.length})` : `Generate for All (${students.length})`}
              </button>
            )}
          </div>
          {students.length > 0 && (
            <select value={selectedStudentId} onChange={(e) => handleSelectStudent(e.target.value)} className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0] bg-white">
              <option value="">{isBn ? 'ভর্তি হওয়া শিক্ষার্থী তালিকা থেকে নির্বাচন করুন...' : 'Select from enrolled students...'}</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} {s.rollNumber ? `(${s.rollNumber})` : ''} {s.source === 'cloud' ? (isBn ? '· ক্লাউড' : '· Cloud') : (isBn ? '· লোকাল' : '· Local')}
                </option>
              ))}
            </select>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder={isBn ? 'শিক্ষার্থীর পূর্ণ নাম' : 'Student Full Name'} className="sm:col-span-2 h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} placeholder={isBn ? 'রোল নম্বর' : 'Roll Number'} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input value={regNumber} onChange={(e) => setRegNumber(e.target.value)} placeholder={isBn ? 'রেজিস্ট্রেশন নম্বর' : 'Registration Number'} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input value={batchLabel} onChange={(e) => setBatchLabel(e.target.value)} placeholder={isBn ? 'ব্যাচ কোড / লেবেল' : 'Batch Code / Label'} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <label className="flex items-center justify-center gap-1.5 h-9 px-2 rounded-lg border border-dashed border-[#CBD5E1] text-[11px] text-[#475569] cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> {photoDataUrl ? (isBn ? 'ছবি পরিবর্তন' : 'Change Photo') : (isBn ? 'শিক্ষার্থীর ছবি' : 'Student Photo')}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload(e.target.files?.[0])} />
            </label>
          </div>
          <p className="text-[11px] text-[#64748B]">
            {isBn
              ? 'শিক্ষার্থীর ছবি শুধু ব্রাউজার প্রিভিউ ও প্রিন্টের জন্য লোকাল থাকে (Supabase স্টোরেজে আপলোড হয় না)।'
              : 'Student photos remain local-only for browser preview/print (not uploaded to Supabase Storage).'}
          </p>
          {formError && <p className="text-xs text-red-600">{formError}</p>}
          <button type="button" onClick={() => void handleAddCard()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> {isBn ? 'প্রবেশপত্র যোগ করুন' : 'Add Admit Card'}
          </button>
        </section>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {cards.map((card) => (
          <article key={card.id} className="bg-white border-2 border-[#0F172A]/80 rounded-xl p-5 space-y-4 break-inside-avoid">
            <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#4338CA]">{institutionName || (isBn ? 'প্রশিক্ষণ কেন্দ্র' : 'Training Center')}</p>
                <h3 className="text-base font-bold text-[#0F172A]">{examName || (isBn ? 'পরীক্ষার প্রবেশপত্র' : 'Examination Admit Card')}</h3>
                <p className="text-[11px] text-[#64748B] font-mono">
                  {card.admitCode}{' '}
                  <span className={`ml-1 uppercase font-sans font-semibold text-[10px] print:hidden ${card.source === 'cloud' ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {card.source === 'cloud' ? (isBn ? 'ক্লাউড' : 'cloud') : (isBn ? 'লোকাল' : 'local')}
                  </span>
                </p>
              </div>
              {card.photoDataUrl ? (
                <img src={card.photoDataUrl} alt={card.studentName} className="w-16 h-20 object-cover rounded border border-[#CBD5E1]" />
              ) : (
                <div className="w-16 h-20 rounded border border-dashed border-[#CBD5E1] flex items-center justify-center text-[10px] text-[#94A3B8]">
                  {isBn ? 'ছবি' : 'Photo'}
                </div>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              <div><dt className="text-[#64748B]">{isBn ? 'শিক্ষার্থী' : 'Student'}</dt><dd className="font-semibold text-[#0F172A]">{card.studentName}</dd></div>
              <div><dt className="text-[#64748B]">{isBn ? 'কোর্স' : 'Course'}</dt><dd className="font-medium">{courseTitle || '—'}</dd></div>
              <div><dt className="text-[#64748B]">{isBn ? 'রোল নম্বর' : 'Roll No.'}</dt><dd className="font-mono">{card.rollNumber || '—'}</dd></div>
              <div><dt className="text-[#64748B]">{isBn ? 'রেজি. নম্বর' : 'Reg No.'}</dt><dd className="font-mono">{card.registrationNumber || '—'}</dd></div>
              <div><dt className="text-[#64748B]">{isBn ? 'পরীক্ষার তারিখ' : 'Exam Date'}</dt><dd>{examDate || '—'}</dd></div>
              <div><dt className="text-[#64748B]">{isBn ? 'পরীক্ষার কেন্দ্র' : 'Exam Center'}</dt><dd>{examCenter || '—'}</dd></div>
            </dl>

            {subjectList.length > 0 && (
              <div className="text-[11px]">
                <p className="font-semibold text-[#0F172A] mb-1">{isBn ? 'বিষয়সমূহ:' : 'Subjects:'}</p>
                <p className="text-[#475569]">{subjectList.join(' · ')}</p>
              </div>
            )}
            {instructions && <p className="text-[11px] text-[#64748B] border-t border-[#E2E8F0] pt-2">{instructions}</p>}

            <div className="flex justify-end print:hidden">
              <button type="button" onClick={() => saveCards(cards.filter((c) => c.id !== card.id))} className="inline-flex items-center gap-1 text-[11px] text-red-600 hover:underline cursor-pointer">
                <Trash2 className="w-3 h-3" /> {isBn ? 'তালিকা থেকে সরান' : 'Remove from list'}
              </button>
            </div>
          </article>
        ))}
        {!cards.length && (
          <div className="md:col-span-2 bg-white border border-[#E2E8F0] rounded-xl p-8 text-center text-xs text-[#64748B]">
            {isBn
              ? 'এখনো কোনো প্রবেশপত্র তৈরি হয়নি। পরীক্ষার বিবরণ লিখে শিক্ষার্থী যোগ করুন (অথবা ভর্তি হওয়া শিক্ষার্থীদের তালিকা থেকে একসাথে তৈরি করুন)।'
              : 'No admit cards generated yet. Enter exam details and add a student (or generate in bulk from enrolled students).'}
          </div>
        )}
      </div>
    </div>
  );
}
