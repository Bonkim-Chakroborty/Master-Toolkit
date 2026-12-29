import { useMemo, useState } from 'react';
import { Download, Save } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { useAuth } from '../../../lib/auth/AuthContext';
import { callApi } from '../../../lib/supabase/trainingApi';
import { downloadCsv, downloadPdf, rowsToCsvString } from '../../../utils/exportEngine';
import {
  calculateAttendanceSummary,
  detectDuplicateAttendance,
  type AttendanceStatus,
} from '../../../utils/trainingTools';
import type { BatchItem, StudentItem } from './BatchCohortManagerView';
import { ProposalNotice } from './ProposalNotice';

interface AttendanceRow {
  id: string;
  batchId: string;
  studentId: string;
  studentName: string;
  attendanceDate: string;
  sessionLabel: string;
  status: AttendanceStatus;
}

const ATT_KEY = 'mt_training_attendance_v1';

export function AttendanceTrackerView() {
  const { locale } = useI18n();
  const { activeRole } = useAuth();
  const isBn = locale === 'bn';
  const canEdit = activeRole === 'super_admin' || activeRole === 'admin_trainer';

  const batches = useMemo<BatchItem[]>(() => {
    try { return JSON.parse(localStorage.getItem('mt_training_batches_v1') || '[]') as BatchItem[]; } catch { return []; }
  }, []);
  const students = useMemo<StudentItem[]>(() => {
    try { return JSON.parse(localStorage.getItem('mt_training_students_v1') || '[]') as StudentItem[]; } catch { return []; }
  }, []);

  const [batchId, setBatchId] = useState(batches[0]?.id ?? '');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [sessionLabel, setSessionLabel] = useState('morning');
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({});
  const [records, setRecords] = useState<AttendanceRow[]>(() => {
    try { return JSON.parse(localStorage.getItem(ATT_KEY) || '[]') as AttendanceRow[]; } catch { return []; }
  });
  const [syncState, setSyncState] = useState<'idle' | 'synced' | 'local' | 'error'>('local');
  const [msg, setMsg] = useState<string | null>(null);

  const batchStudents = useMemo(
    () => students.filter((s) => s.batchId === batchId),
    [students, batchId]
  );

  const monthPrefix = date.slice(0, 7);
  const monthlyRecords = useMemo(
    () => records.filter((r) => (!batchId || r.batchId === batchId) && r.attendanceDate.startsWith(monthPrefix)),
    [records, batchId, monthPrefix]
  );
  const summary = useMemo(() => calculateAttendanceSummary(monthlyRecords), [monthlyRecords]);

  const handleSave = async () => {
    if (!canEdit || !batchId || !batchStudents.length) return;
    const newEntries: AttendanceRow[] = batchStudents.map((s) => ({
      id: `att-${Date.now()}-${s.id}`,
      batchId,
      studentId: s.id,
      studentName: s.fullName,
      attendanceDate: date,
      sessionLabel: sessionLabel.trim() || 'default',
      status: draft[s.id] ?? 'present',
    }));

    const duplicates = detectDuplicateAttendance([...records, ...newEntries]);
    if (duplicates.length > 0) {
      setMsg(
        isBn
          ? 'ডুপ্লিকেট উপস্থিতি প্রতিরোধ করা হয়েছে: এই তারিখ ও সেশনের রেকর্ড ইতিমধ্যে রয়েছে।'
          : `Duplicate prevented: attendance already exists for ${date} (${sessionLabel}). Choose a new date or session.`
      );
      return;
    }

    const res = await callApi('/api/training/attendance/bulk', {
      method: 'POST',
      body: {
        batchId,
        attendanceDate: date,
        sessionLabel: sessionLabel.trim() || 'default',
        allowOverwrite: false,
        entries: newEntries.map((e) => ({ studentId: e.studentId, status: e.status, note: '' })),
      },
    });
    if (res.ok) setSyncState('synced');
    const next = [...newEntries, ...records];
    setRecords(next);
    try { localStorage.setItem(ATT_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    setMsg(res.ok ? 'Attendance saved to Supabase.' : 'Attendance saved locally (Proposal 007 pending).');
  };

  const handlePdf = async () => {
    await downloadPdf(`attendance-${monthPrefix}`, {
      title: 'Attendance Report',
      subtitle: `Month: ${monthPrefix}`,
      locale,
      executiveSummary: `Present: ${summary.present} | Absent: ${summary.absent} | Late: ${summary.late} | Excused: ${summary.excused} | Attendance: ${summary.attendancePercent}%`,
      sections: [
        {
          heading: 'Attendance Log',
          table: {
            headers: ['Date', 'Session', 'Student', 'Status'],
            rows: monthlyRecords.map((r) => [r.attendanceDate, r.sessionLabel, r.studentName, r.status]),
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
            {isBn ? 'বেসিক কম্পিউটার ও ট্রেনিং · উপস্থিতি' : 'Basic Computer & Training · Attendance'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'উপস্থিতি ট্র্যাকার' : 'Attendance Tracker'}
          </h1>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => downloadCsv(`attendance-${monthPrefix}.csv`, rowsToCsvString(['Date', 'Session', 'Student', 'Status'], monthlyRecords.map((r) => [r.attendanceDate, r.sessionLabel, r.studentName, r.status])))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={() => void handlePdf()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer">
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </header>

      <ProposalNotice syncState={syncState} message={msg} />

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5"><p className="text-xs text-[#64748B]">Monthly %</p><p className="text-xl font-bold text-[#4338CA] mt-1">{summary.attendancePercent}%</p></div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5"><p className="text-xs text-[#64748B]">Present</p><p className="text-xl font-bold text-emerald-600 mt-1">{summary.present}</p></div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5"><p className="text-xs text-[#64748B]">Absent</p><p className="text-xl font-bold text-red-600 mt-1">{summary.absent}</p></div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5"><p className="text-xs text-[#64748B]">Late</p><p className="text-xl font-bold text-amber-600 mt-1">{summary.late}</p></div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5"><p className="text-xs text-[#64748B]">Excused</p><p className="text-xl font-bold text-slate-600 mt-1">{summary.excused}</p></div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs bg-white">
          <option value="">Select batch...</option>
          {batches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs" />
        <input value={sessionLabel} onChange={(e) => setSessionLabel(e.target.value)} placeholder="Session (e.g. morning)" className="h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs" />
        {canEdit && (
          <button type="button" onClick={() => void handleSave()} className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer">
            <Save className="w-3.5 h-3.5" /> {isBn ? 'উপস্থিতি সংরক্ষণ' : 'Save Attendance'}
          </button>
        )}
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
        {batchStudents.map((s) => {
          const st = draft[s.id] ?? 'present';
          return (
            <div key={s.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-[#0F172A]">{s.fullName}</p>
                <p className="text-[11px] text-[#64748B]">Roll: {s.rollNumber || '-'}</p>
              </div>
              <div className="flex gap-1.5">
                {(['present', 'absent', 'late', 'excused'] as AttendanceStatus[]).map((val) => (
                  <button
                    key={val}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setDraft((prev) => ({ ...prev, [s.id]: val }))}
                    className={`px-2.5 py-1 rounded border text-[11px] font-semibold uppercase cursor-pointer ${
                      st === val ? 'bg-[#4338CA] text-white border-[#4338CA]' : 'bg-white text-[#475569] border-[#E2E8F0]'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {!batchStudents.length && (
          <p className="p-6 text-center text-xs text-[#64748B]">
            {isBn ? 'প্রথমে Batch & Cohort Manager থেকে ব্যাচ ও শিক্ষার্থী যোগ করুন।' : 'Add a batch and enroll students in Batch & Cohort Manager first.'}
          </p>
        )}
      </div>
    </div>
  );
}
