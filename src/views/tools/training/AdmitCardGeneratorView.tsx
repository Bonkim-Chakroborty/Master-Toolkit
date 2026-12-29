import { useState } from 'react';
import { Download, Plus, Printer, Trash2, Upload } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { useAuth } from '../../../lib/auth/AuthContext';
import { callApi } from '../../../lib/supabase/trainingApi';
import { downloadPdf } from '../../../utils/exportEngine';
import { generateAdmitCode } from '../../../utils/trainingTools';
import { ProposalNotice } from './ProposalNotice';

interface StoredStudent {
  id: string;
  fullName: string;
  rollNumber: string;
  registrationNumber: string;
  batchId: string;
}

interface AdmitCardRecord {
  id: string;
  admitCode: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  registrationNumber: string;
  batchLabel: string;
  photoDataUrl?: string | null;
}

const STUDENT_KEY = 'mt_training_students_v1';
const ADMIT_KEY = 'mt_training_admit_cards_v1';

export function AdmitCardGeneratorView() {
  const { locale } = useI18n();
  const { activeRole } = useAuth();
  const isBn = locale === 'bn';
  const canManage = activeRole === 'super_admin' || activeRole === 'admin_trainer';

  const [students] = useState<StoredStudent[]>(() => {
    try { return JSON.parse(localStorage.getItem(STUDENT_KEY) || '[]') as StoredStudent[]; } catch { return []; }
  });
  const [cards, setCards] = useState<AdmitCardRecord[]>(() => {
    try { return JSON.parse(localStorage.getItem(ADMIT_KEY) || '[]') as AdmitCardRecord[]; } catch { return []; }
  });
  const [syncState, setSyncState] = useState<'idle' | 'synced' | 'local' | 'error'>('local');
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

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

  const saveCards = (next: AdmitCardRecord[]) => {
    setCards(next);
    try { localStorage.setItem(ADMIT_KEY, JSON.stringify(next)); } catch { /* ignore */ }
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
      setFormError('Photo must be an image under 1 MB.');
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

  const handleAddCard = () => {
    if (!studentName.trim() || !examName.trim()) {
      setFormError('Exam name and student name are required.');
      return;
    }
    setFormError(null);
    const rec: AdmitCardRecord = {
      id: `adm-${Date.now()}`,
      admitCode: generateAdmitCode('ADM'),
      studentId: selectedStudentId,
      studentName: studentName.trim(),
      rollNumber: rollNumber.trim(),
      registrationNumber: regNumber.trim(),
      batchLabel: batchLabel.trim(),
      photoDataUrl,
    };
    saveCards([rec, ...cards]);
    setStudentName('');
    setRollNumber('');
    setRegNumber('');
    setPhotoDataUrl(null);
  };

  const handleBulkFromRoster = () => {
    if (!examName.trim() || !students.length) {
      setFormError('Enter an exam name and enroll students in Batch & Cohort Manager first.');
      return;
    }
    setFormError(null);
    const existingIds = new Set(cards.map((c) => c.studentId).filter(Boolean));
    const added: AdmitCardRecord[] = students
      .filter((s) => !existingIds.has(s.id))
      .map((s, idx) => ({
        id: `adm-${Date.now()}-${idx}`,
        admitCode: generateAdmitCode('ADM'),
        studentId: s.id,
        studentName: s.fullName,
        rollNumber: s.rollNumber,
        registrationNumber: s.registrationNumber,
        batchLabel: s.batchId,
        photoDataUrl: null,
      }));
    saveCards([...added, ...cards]);
  };

  const handleSyncExam = async () => {
    if (!canManage || !examName.trim()) return;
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
    if (res.ok) {
      setSyncState('synced');
      setSyncMsg('Exam synced to Supabase (Proposal 007).');
    } else {
      setSyncState('local');
      setSyncMsg(res.error ?? null);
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
            headers: ['Admit ID', 'Student', 'Roll', 'Reg No.', 'Batch'],
            rows: cards.map((c) => [c.admitCode, c.studentName, c.rollNumber || '—', c.registrationNumber || '—', c.batchLabel || '—']),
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
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer">
            <Printer className="w-3.5 h-3.5" /> {isBn ? 'প্রিন্ট / PDF' : 'Print All Cards'}
          </button>
          <button type="button" onClick={() => void handleExportPdf()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer">
            <Download className="w-3.5 h-3.5" /> PDF Summary
          </button>
        </div>
      </header>

      <div className="print:hidden">
        <ProposalNotice syncState={syncState} message={syncMsg} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 print:hidden">
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Exam Details</h2>
            {canManage && (
              <button type="button" onClick={() => void handleSyncExam()} className="text-[11px] font-semibold text-[#4338CA] hover:underline cursor-pointer">
                Sync Exam to Cloud
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input value={institutionName} onChange={(e) => setInstitutionName(e.target.value)} placeholder="Institution Name" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input value={examName} onChange={(e) => setExamName(e.target.value)} placeholder="Exam Name (e.g. Final Exam)" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} placeholder="Course / Program" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          </div>
          <input value={examCenter} onChange={(e) => setExamCenter(e.target.value)} placeholder="Exam Center / Room" className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
          <textarea rows={3} value={subjectsText} onChange={(e) => setSubjectsText(e.target.value)} placeholder="One subject per line..." className="w-full p-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
          <textarea rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Exam instructions..." className="w-full p-2.5 text-xs rounded-lg border border-[#E2E8F0]" />
        </section>

        <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Add Student Admit Card</h2>
            {students.length > 0 && (
              <button type="button" onClick={handleBulkFromRoster} className="text-[11px] font-semibold text-[#4338CA] hover:underline cursor-pointer">
                Generate for All ({students.length})
              </button>
            )}
          </div>
          {students.length > 0 && (
            <select value={selectedStudentId} onChange={(e) => handleSelectStudent(e.target.value)} className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0] bg-white">
              <option value="">Select from enrolled students...</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.fullName} {s.rollNumber ? `(${s.rollNumber})` : ''}</option>)}
            </select>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <input value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="Student Full Name" className="col-span-2 h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} placeholder="Roll Number" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input value={regNumber} onChange={(e) => setRegNumber(e.target.value)} placeholder="Registration Number" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input value={batchLabel} onChange={(e) => setBatchLabel(e.target.value)} placeholder="Batch Code / Label" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <label className="flex items-center justify-center gap-1.5 h-9 px-2 rounded-lg border border-dashed border-[#CBD5E1] text-[11px] text-[#475569] cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> {photoDataUrl ? 'Change Photo' : 'Student Photo'}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhotoUpload(e.target.files?.[0])} />
            </label>
          </div>
          {formError && <p className="text-xs text-red-600">{formError}</p>}
          <button type="button" onClick={handleAddCard} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add Admit Card
          </button>
        </section>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {cards.map((card) => (
          <article key={card.id} className="bg-white border-2 border-[#0F172A]/80 rounded-xl p-5 space-y-4 break-inside-avoid">
            <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#4338CA]">{institutionName || 'Training Center'}</p>
                <h3 className="text-base font-bold text-[#0F172A]">{examName || 'Examination Admit Card'}</h3>
                <p className="text-[11px] text-[#64748B] font-mono">{card.admitCode}</p>
              </div>
              {card.photoDataUrl ? (
                <img src={card.photoDataUrl} alt={card.studentName} className="w-16 h-20 object-cover rounded border border-[#CBD5E1]" />
              ) : (
                <div className="w-16 h-20 rounded border border-dashed border-[#CBD5E1] flex items-center justify-center text-[10px] text-[#94A3B8]">Photo</div>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              <div><dt className="text-[#64748B]">Student</dt><dd className="font-semibold text-[#0F172A]">{card.studentName}</dd></div>
              <div><dt className="text-[#64748B]">Course</dt><dd className="font-medium">{courseTitle || '—'}</dd></div>
              <div><dt className="text-[#64748B]">Roll No.</dt><dd className="font-mono">{card.rollNumber || '—'}</dd></div>
              <div><dt className="text-[#64748B]">Reg No.</dt><dd className="font-mono">{card.registrationNumber || '—'}</dd></div>
              <div><dt className="text-[#64748B]">Exam Date</dt><dd>{examDate || '—'}</dd></div>
              <div><dt className="text-[#64748B]">Exam Center</dt><dd>{examCenter || '—'}</dd></div>
            </dl>

            {subjectList.length > 0 && (
              <div className="text-[11px]">
                <p className="font-semibold text-[#0F172A] mb-1">Subjects:</p>
                <p className="text-[#475569]">{subjectList.join(' · ')}</p>
              </div>
            )}
            {instructions && <p className="text-[11px] text-[#64748B] border-t border-[#E2E8F0] pt-2">{instructions}</p>}

            <div className="flex justify-end print:hidden">
              <button type="button" onClick={() => saveCards(cards.filter((c) => c.id !== card.id))} className="inline-flex items-center gap-1 text-[11px] text-red-600 hover:underline cursor-pointer">
                <Trash2 className="w-3 h-3" /> Remove
              </button>
            </div>
          </article>
        ))}
        {!cards.length && (
          <div className="md:col-span-2 bg-white border border-[#E2E8F0] rounded-xl p-8 text-center text-xs text-[#64748B]">
            No admit cards generated yet. Enter exam details and add a student (or generate in bulk from enrolled students).
          </div>
        )}
      </div>
    </div>
  );
}
