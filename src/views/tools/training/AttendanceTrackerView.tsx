import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Save } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { useAuth } from '../../../lib/auth/AuthContext';
import { callApi } from '../../../lib/supabase/trainingApi';
import { readScopedJsonStorage, writeScopedJsonStorage } from '../../../lib/workspace/activeWorkspace';
import { downloadCsv, downloadPdf, rowsToCsvString } from '../../../utils/exportEngine';
import {
  calculateAttendanceSummary,
  detectDuplicateAttendance,
  isUuid,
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
  source?: 'cloud' | 'local';
}

const ATT_KEY = 'mt_training_attendance_v1';

export function AttendanceTrackerView() {
  const { locale } = useI18n();
  const { activeRole, activeWorkspaceId } = useAuth();
  const isBn = locale === 'bn';
  const canEdit = activeRole === 'super_admin' || activeRole === 'admin_trainer';

  const [batches, setBatches] = useState<BatchItem[]>(() =>
    readScopedJsonStorage<BatchItem[]>('mt_training_batches_v1', activeWorkspaceId, [])
  );
  const [students, setStudents] = useState<StudentItem[]>(() =>
    readScopedJsonStorage<StudentItem[]>('mt_training_students_v1', activeWorkspaceId, [])
  );

  const [batchId, setBatchId] = useState(batches[0]?.id ?? '');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [sessionLabel, setSessionLabel] = useState('morning');
  const [allowOverwrite, setAllowOverwrite] = useState(false);
  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({});
  const [records, setRecords] = useState<AttendanceRow[]>(() =>
    readScopedJsonStorage<AttendanceRow[]>(ATT_KEY, activeWorkspaceId, [])
  );
  const [syncState, setSyncState] = useState<'idle' | 'synced' | 'local' | 'error'>('local');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const nextB = readScopedJsonStorage<BatchItem[]>('mt_training_batches_v1', activeWorkspaceId, []);
    setBatches(nextB);
    setStudents(readScopedJsonStorage<StudentItem[]>('mt_training_students_v1', activeWorkspaceId, []));
    setRecords(readScopedJsonStorage<AttendanceRow[]>(ATT_KEY, activeWorkspaceId, []));
    setBatchId(nextB[0]?.id ?? '');
    setDraft({});
  }, [activeWorkspaceId]);

  const statusLabel: Record<AttendanceStatus, string> = {
    present: isBn ? 'উপস্থিত' : 'Present',
    absent: isBn ? 'অনুপস্থিত' : 'Absent',
    late: isBn ? 'দেরি' : 'Late',
    excused: isBn ? 'ছুটি' : 'Excused',
  };

  const refreshCloud = async () => {
    const [bRes, sRes, aRes] = await Promise.all([
      callApi<{ batches: Array<Record<string, unknown>> }>('/api/training/batches'),
      callApi<{ students: Array<Record<string, unknown>> }>('/api/training/students'),
      callApi<{ attendance: Array<Record<string, unknown>> }>('/api/training/attendance'),
    ]);
    if (bRes.ok && sRes.ok && aRes.ok && bRes.data && sRes.data && aRes.data) {
      const mappedB: BatchItem[] = bRes.data.batches.map((r) => ({
        id: String(r.id),
        code: String(r.code ?? ''),
        name: String(r.name ?? ''),
        courseTitle: String(r.course_title ?? ''),
        status: (r.status as BatchItem['status']) ?? 'upcoming',
        capacity: Number(r.capacity ?? 30),
        startDate: String(r.start_date ?? ''),
        endDate: String(r.end_date ?? ''),
        source: 'cloud',
      }));
      const mappedS: StudentItem[] = sRes.data.students.map((r) => ({
        id: String(r.id),
        batchId: String(r.batch_id ?? ''),
        fullName: String(r.full_name ?? ''),
        rollNumber: String(r.roll_number ?? ''),
        registrationNumber: String(r.registration_number ?? ''),
        phone: String(r.phone ?? ''),
        status: (r.status as StudentItem['status']) ?? 'active',
        source: 'cloud',
      }));
      const nameById = new Map(mappedS.map((s) => [s.id, s.fullName]));
      const mappedA: AttendanceRow[] = aRes.data.attendance.map((r) => ({
        id: String(r.id),
        batchId: String(r.batch_id ?? ''),
        studentId: String(r.student_id ?? ''),
        studentName: nameById.get(String(r.student_id)) ?? 'Student',
        attendanceDate: String(r.attendance_date ?? ''),
        sessionLabel: String(r.session_label ?? 'default').toLowerCase(),
        status: (r.status as AttendanceStatus) ?? 'present',
        source: 'cloud',
      }));
      setBatches(mappedB);
      setStudents(mappedS);
      setRecords(mappedA);
      if (!batchId && mappedB[0]?.id) setBatchId(mappedB[0].id);
      writeScopedJsonStorage(ATT_KEY, activeWorkspaceId, mappedA);
      setSyncState('synced');
      setMsg(null);
    } else {
      setSyncState('local');
      setMsg(aRes.error ?? bRes.error ?? null);
    }
  };

  useEffect(() => {
    void refreshCloud();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    const normalizedSession = (sessionLabel.trim() || 'default').toLowerCase();
    const newEntries: AttendanceRow[] = batchStudents.map((s) => ({
      id: `att-${Date.now()}-${s.id}`,
      batchId,
      studentId: s.id,
      studentName: s.fullName,
      attendanceDate: date,
      sessionLabel: normalizedSession,
      status: draft[s.id] ?? 'present',
      source: 'local',
    }));

    if (!allowOverwrite) {
      const duplicates = detectDuplicateAttendance([...records, ...newEntries]);
      if (duplicates.length > 0) {
        setSyncState('error');
        setMsg(
          isBn
            ? 'ডুপ্লিকেট উপস্থিতি প্রতিরোধ করা হয়েছে: ওভাররাইট চালু করুন বা নতুন সেশন নির্বাচন করুন।'
            : `Duplicate prevented: attendance already exists for ${date} (${normalizedSession}). Enable "Allow Overwrite" or choose a different session.`
        );
        return;
      }
    }

    const canSyncCloud = isUuid(batchId) && batchStudents.every((s) => isUuid(s.id));
    if (canSyncCloud) {
      const res = await callApi<{ attendance: Array<Record<string, unknown>>; inserted: number; updated: number; failed: Array<{ error: string }> }>(
        '/api/training/attendance/bulk',
        {
          method: 'POST',
          body: {
            batchId,
            attendanceDate: date,
            sessionLabel: normalizedSession,
            allowOverwrite,
            entries: newEntries.map((e) => ({ studentId: e.studentId, status: e.status, note: '' })),
          },
        }
      );
      if (res.ok && res.data) {
        setSyncState('synced');
        const partial = res.data.failed?.length ? ` (${res.data.failed.length} skipped)` : '';
        setMsg(`Saved to Supabase: ${res.data.inserted} inserted, ${res.data.updated} updated${partial}.`);
        await refreshCloud();
        return;
      }
      if (res.code !== 'MIGRATION_REQUIRED' && res.code !== 'AUTH_REQUIRED') {
        setSyncState('error');
        setMsg(res.error ?? 'Failed to save attendance to Supabase.');
        return;
      }
      setSyncState('local');
    }

    // Local draft save (overwrite matching normalized keys if allowOverwrite is enabled)
    const keysToReplace = new Set(
      newEntries.map((e) => `${e.batchId}|${e.studentId}|${e.attendanceDate}|${e.sessionLabel}`)
    );
    const kept = allowOverwrite
      ? records.filter((r) => !keysToReplace.has(`${r.batchId}|${r.studentId}|${r.attendanceDate}|${r.sessionLabel.toLowerCase()}`))
      : records;
    const next = [...newEntries, ...kept];
    setRecords(next);
    writeScopedJsonStorage(ATT_KEY, activeWorkspaceId, next);
    setMsg(
      isBn
        ? 'উপস্থিতি লোকাল ব্রাউজার ড্রাফট হিসেবে সংরক্ষিত হয়েছে (Proposal 007 প্রয়োগ হলে Supabase-এ সিঙ্ক হবে)।'
        : 'Attendance saved as local browser draft (Supabase sync pending Proposal 007).'
    );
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
            headers: ['Date', 'Session', 'Student', 'Status', 'Source'],
            rows: monthlyRecords.map((r) => [r.attendanceDate, r.sessionLabel, r.studentName, r.status, r.source ?? 'local']),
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
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void refreshCloud()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> {isBn ? 'সিঙ্ক' : 'Sync'}
          </button>
          <button
            type="button"
            onClick={() => downloadCsv(`attendance-${monthPrefix}.csv`, rowsToCsvString(['Date', 'Session', 'Student', 'Status', 'Source'], monthlyRecords.map((r) => [r.attendanceDate, r.sessionLabel, r.studentName, r.status, r.source ?? 'local'])))}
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
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5"><p className="text-xs text-[#64748B]">{isBn ? 'মাসিক %' : 'Monthly %'}</p><p className="text-xl font-bold text-[#4338CA] mt-1">{summary.attendancePercent}%</p></div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5"><p className="text-xs text-[#64748B]">{statusLabel.present}</p><p className="text-xl font-bold text-emerald-600 mt-1">{summary.present}</p></div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5"><p className="text-xs text-[#64748B]">{statusLabel.absent}</p><p className="text-xl font-bold text-red-600 mt-1">{summary.absent}</p></div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5"><p className="text-xs text-[#64748B]">{statusLabel.late}</p><p className="text-xl font-bold text-amber-600 mt-1">{summary.late}</p></div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-3.5"><p className="text-xs text-[#64748B]">{statusLabel.excused}</p><p className="text-xl font-bold text-slate-600 mt-1">{summary.excused}</p></div>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
        <select
          value={batchId}
          onChange={(e) => {
            setBatchId(e.target.value);
            setDraft({});
          }}
          className="h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs bg-white"
        >
          <option value="">{isBn ? 'ব্যাচ নির্বাচন করুন...' : 'Select batch...'}</option>
          {batches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
        </select>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs" />
        <input value={sessionLabel} onChange={(e) => setSessionLabel(e.target.value)} placeholder={isBn ? 'সেশন (যেমন: morning)' : 'Session (e.g. morning)'} className="h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs" />
        <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
          <input type="checkbox" checked={allowOverwrite} onChange={(e) => setAllowOverwrite(e.target.checked)} />
          {isBn ? 'ওভাররাইট অনুমোদন' : 'Allow Overwrite'}
        </label>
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
                <p className="text-[11px] text-[#64748B]">{isBn ? 'রোল:' : 'Roll:'} {s.rollNumber || '-'}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['present', 'absent', 'late', 'excused'] as AttendanceStatus[]).map((val) => (
                  <button
                    key={val}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setDraft((prev) => ({ ...prev, [s.id]: val }))}
                    className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                      st === val ? 'bg-[#4338CA] text-white border-[#4338CA]' : 'bg-white text-[#475569] border-[#E2E8F0]'
                    }`}
                  >
                    {statusLabel[val]}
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
