import { useEffect, useMemo, useState } from 'react';
import { Archive, Download, Plus, RefreshCw, UserPlus } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { useAuth } from '../../../lib/auth/AuthContext';
import { callApi } from '../../../lib/supabase/trainingApi';
import { downloadCsv, downloadJson, downloadPdf, rowsToCsvString } from '../../../utils/exportEngine';
import { ProposalNotice } from './ProposalNotice';

export interface BatchItem {
  id: string;
  code: string;
  name: string;
  courseTitle: string;
  status: 'upcoming' | 'active' | 'completed' | 'archived';
  capacity: number;
  startDate: string;
  endDate: string;
}

export interface StudentItem {
  id: string;
  batchId: string;
  fullName: string;
  rollNumber: string;
  registrationNumber: string;
  phone: string;
  status: 'active' | 'completed' | 'dropped';
}

const BATCH_KEY = 'mt_training_batches_v1';
const STUDENT_KEY = 'mt_training_students_v1';

export function BatchCohortManagerView() {
  const { locale } = useI18n();
  const { activeRole } = useAuth();
  const isBn = locale === 'bn';
  const canManage = activeRole === 'super_admin' || activeRole === 'admin_trainer';

  const [batches, setBatches] = useState<BatchItem[]>(() => {
    try { return JSON.parse(localStorage.getItem(BATCH_KEY) || '[]') as BatchItem[]; } catch { return []; }
  });
  const [students, setStudents] = useState<StudentItem[]>(() => {
    try { return JSON.parse(localStorage.getItem(STUDENT_KEY) || '[]') as StudentItem[]; } catch { return []; }
  });
  const [syncState, setSyncState] = useState<'idle' | 'synced' | 'local' | 'error'>('local');
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | BatchItem['status']>('all');
  const [search, setSearch] = useState('');

  const [bCode, setBCode] = useState('');
  const [bName, setBName] = useState('');
  const [bCourse, setBCourse] = useState('');
  const [bCap, setBCap] = useState(30);
  const [bStart, setBStart] = useState('');
  const [bEnd, setBEnd] = useState('');

  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [sName, setSName] = useState('');
  const [sRoll, setSRoll] = useState('');
  const [sReg, setSReg] = useState('');

  const saveLocal = (nextB: BatchItem[], nextS: StudentItem[]) => {
    setBatches(nextB);
    setStudents(nextS);
    try {
      localStorage.setItem(BATCH_KEY, JSON.stringify(nextB));
      localStorage.setItem(STUDENT_KEY, JSON.stringify(nextS));
    } catch { /* ignore */ }
  };

  const refreshCloud = async () => {
    const [bRes, sRes] = await Promise.all([
      callApi<{ batches: Array<Record<string, unknown>> }>('/api/training/batches'),
      callApi<{ students: Array<Record<string, unknown>> }>('/api/training/students'),
    ]);
    if (bRes.ok && sRes.ok && bRes.data && sRes.data) {
      const mappedB: BatchItem[] = bRes.data.batches.map((r) => ({
        id: String(r.id),
        code: String(r.code ?? ''),
        name: String(r.name ?? ''),
        courseTitle: String(r.course_title ?? ''),
        status: (r.status as BatchItem['status']) ?? 'upcoming',
        capacity: Number(r.capacity ?? 30),
        startDate: String(r.start_date ?? ''),
        endDate: String(r.end_date ?? ''),
      }));
      const mappedS: StudentItem[] = sRes.data.students.map((r) => ({
        id: String(r.id),
        batchId: String(r.batch_id ?? ''),
        fullName: String(r.full_name ?? ''),
        rollNumber: String(r.roll_number ?? ''),
        registrationNumber: String(r.registration_number ?? ''),
        phone: String(r.phone ?? ''),
        status: (r.status as StudentItem['status']) ?? 'active',
      }));
      saveLocal(mappedB, mappedS);
      setSyncState('synced');
      setSyncMsg(null);
    } else {
      setSyncState('local');
      setSyncMsg(bRes.error ?? null);
    }
  };

  useEffect(() => {
    void refreshCloud();
  }, []);

  const visibleBatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return batches.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q) || b.courseTitle.toLowerCase().includes(q);
    });
  }, [batches, statusFilter, search]);

  const handleAddBatch = async () => {
    if (!canManage || !bCode.trim() || !bName.trim() || !bCourse.trim()) return;
    if (batches.some((b) => b.code.toLowerCase() === bCode.trim().toLowerCase())) {
      setSyncMsg('Batch code must be unique within this workspace.');
      return;
    }
    const cloud = await callApi<{ batch: Record<string, unknown> }>('/api/training/batches', {
      method: 'POST',
      body: { code: bCode.trim(), name: bName.trim(), courseTitle: bCourse.trim(), capacity: bCap, startDate: bStart || null, endDate: bEnd || null },
    });
    const newItem: BatchItem = cloud.ok && cloud.data
      ? {
          id: String(cloud.data.batch.id),
          code: bCode.trim(),
          name: bName.trim(),
          courseTitle: bCourse.trim(),
          status: 'upcoming',
          capacity: bCap,
          startDate: bStart,
          endDate: bEnd,
        }
      : {
          id: `batch-${Date.now()}`,
          code: bCode.trim(),
          name: bName.trim(),
          courseTitle: bCourse.trim(),
          status: 'upcoming',
          capacity: bCap,
          startDate: bStart,
          endDate: bEnd,
        };
    if (cloud.ok) setSyncState('synced');
    saveLocal([newItem, ...batches], students);
    setSelectedBatchId(newItem.id);
    setBCode('');
    setBName('');
    setBCourse('');
  };

  const handleStatusChange = async (id: string, status: BatchItem['status']) => {
    if (!canManage) return;
    if (syncState === 'synced') {
      await callApi(`/api/training/batches/${id}`, { method: 'PATCH', body: { status } });
    }
    saveLocal(batches.map((b) => (b.id === id ? { ...b, status } : b)), students);
  };

  const handleAddStudent = async () => {
    if (!canManage || !selectedBatchId || !sName.trim()) return;
    const cloud = await callApi<{ student: Record<string, unknown> }>('/api/training/students', {
      method: 'POST',
      body: { batchId: selectedBatchId, fullName: sName.trim(), rollNumber: sRoll.trim(), registrationNumber: sReg.trim() },
    });
    const newStudent: StudentItem = {
      id: cloud.ok && cloud.data ? String(cloud.data.student.id) : `stu-${Date.now()}`,
      batchId: selectedBatchId,
      fullName: sName.trim(),
      rollNumber: sRoll.trim(),
      registrationNumber: sReg.trim(),
      phone: '',
      status: 'active',
    };
    saveLocal(batches, [newStudent, ...students]);
    setSName('');
    setSRoll('');
    setSReg('');
  };

  const handleExportPdf = async () => {
    await downloadPdf('training-batches-summary', {
      title: 'Training Batches & Cohort Summary',
      locale,
      executiveSummary: `Total batches: ${batches.length} | Enrolled students: ${students.length}`,
      sections: [
        {
          heading: 'Batches',
          table: {
            headers: ['Code', 'Name', 'Course', 'Status', 'Capacity', 'Enrolled'],
            rows: batches.map((b) => [
              b.code,
              b.name,
              b.courseTitle,
              b.status,
              String(b.capacity),
              String(students.filter((s) => s.batchId === b.id).length),
            ]),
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
            {isBn ? 'বেসিক কম্পিউটার ও ট্রেনিং · কোহর্ট' : 'Basic Computer & Training · Cohorts'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'ব্যাচ ও কোহর্ট ম্যানেজার' : 'Batch & Cohort Manager'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void refreshCloud()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> {isBn ? 'সিঙ্ক' : 'Sync'}
          </button>
          <button
            type="button"
            onClick={() => downloadCsv('batches.csv', rowsToCsvString(['Code', 'Name', 'Course', 'Status', 'Capacity'], batches.map((b) => [b.code, b.name, b.courseTitle, b.status, String(b.capacity)])))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={() => downloadJson('batches', { batches, students })} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer">
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button type="button" onClick={() => void handleExportPdf()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer">
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </header>

      <ProposalNotice syncState={syncState} message={syncMsg} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4"><p className="text-xs text-[#64748B]">Batches</p><p className="text-2xl font-bold mt-1">{batches.length}</p></div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4"><p className="text-xs text-[#64748B]">Active</p><p className="text-2xl font-bold text-emerald-600 mt-1">{batches.filter((b) => b.status === 'active').length}</p></div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4"><p className="text-xs text-[#64748B]">Students</p><p className="text-2xl font-bold text-[#4338CA] mt-1">{students.length}</p></div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4"><p className="text-xs text-[#64748B]">Archived</p><p className="text-2xl font-bold text-[#64748B] mt-1">{batches.filter((b) => b.status === 'archived').length}</p></div>
      </div>

      {canManage && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">{isBn ? 'নতুন ব্যাচ তৈরি করুন' : 'Create Training Batch'}</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <input value={bCode} onChange={(e) => setBCode(e.target.value)} placeholder="Code (e.g. WEB-2026A)" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
              <input value={bName} onChange={(e) => setBName(e.target.value)} placeholder="Batch Name" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
              <input value={bCourse} onChange={(e) => setBCourse(e.target.value)} placeholder="Course Title" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
              <input type="number" min={1} max={500} value={bCap} onChange={(e) => setBCap(Number(e.target.value) || 30)} placeholder="Capacity" className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
              <input type="date" value={bStart} onChange={(e) => setBStart(e.target.value)} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
              <input type="date" value={bEnd} onChange={(e) => setBEnd(e.target.value)} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            </div>
            <button type="button" onClick={() => void handleAddBatch()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> {isBn ? 'ব্যাচ যোগ করুন' : 'Add Batch'}
            </button>
          </section>

          <section className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">{isBn ? 'শিক্ষার্থী ভর্তি করুন' : 'Enroll Student'}</h2>
            <select value={selectedBatchId} onChange={(e) => setSelectedBatchId(e.target.value)} className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0] bg-white">
              <option value="">Select batch...</option>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
            </select>
            <div className="grid grid-cols-3 gap-2.5">
              <input value={sName} onChange={(e) => setSName(e.target.value)} placeholder="Student Name" className="col-span-3 sm:col-span-1 h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
              <input value={sRoll} onChange={(e) => setSRoll(e.target.value)} placeholder="Roll No." className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
              <input value={sReg} onChange={(e) => setSReg(e.target.value)} placeholder="Reg No." className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            </div>
            <button type="button" onClick={() => void handleAddStudent()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer">
              <UserPlus className="w-3.5 h-3.5" /> {isBn ? 'ভর্তি করুন' : 'Enroll Student'}
            </button>
          </section>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search batch code, name, course..." className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0] bg-white w-64" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'all' | BatchItem['status'])} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0] bg-white">
          <option value="all">All statuses</option>
          <option value="upcoming">Upcoming</option>
          <option value="active">Active</option>
          <option value="completed">Completed</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
            <tr>
              <th className="p-3">Code</th><th className="p-3">Name</th><th className="p-3">Course</th><th className="p-3">Students</th><th className="p-3">Status</th><th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {visibleBatches.map((b) => (
              <tr key={b.id}>
                <td className="p-3 font-mono font-semibold text-[#4338CA]">{b.code}</td>
                <td className="p-3 font-medium text-[#0F172A]">{b.name}</td>
                <td className="p-3 text-[#475569]">{b.courseTitle}</td>
                <td className="p-3">{students.filter((s) => s.batchId === b.id).length} / {b.capacity}</td>
                <td className="p-3 uppercase font-semibold">{b.status}</td>
                <td className="p-3">
                  {canManage && (
                    <div className="flex gap-1.5">
                      <select
                        value={b.status}
                        onChange={(e) => void handleStatusChange(b.id, e.target.value as BatchItem['status'])}
                        className="h-7 px-2 rounded border border-[#E2E8F0] bg-white text-[11px]"
                      >
                        <option value="upcoming">upcoming</option>
                        <option value="active">active</option>
                        <option value="completed">completed</option>
                        <option value="archived">archived</option>
                      </select>
                      <button type="button" onClick={() => void handleStatusChange(b.id, 'archived')} className="p-1 rounded border border-[#E2E8F0] cursor-pointer" title="Archive">
                        <Archive className="w-3.5 h-3.5 text-[#64748B]" />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {!visibleBatches.length && (
              <tr><td colSpan={6} className="p-6 text-center text-[#64748B]">No batches yet. Add your first training batch above.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
