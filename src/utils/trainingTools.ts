// Pure deterministic helpers for all 7 Basic Computer & Training management tools:
// Attendance summaries & duplicate detection, Marksheet grading & ranking,
// Certificate & Admit Card ID generation, and Industrial Attachment progress.

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export interface AttendanceRecordLike {
  studentId: string;
  batchId: string;
  attendanceDate: string;
  sessionLabel?: string;
  status: AttendanceStatus;
}

export function attendanceDuplicateKey(record: {
  batchId: string;
  studentId: string;
  attendanceDate: string;
  sessionLabel?: string;
}): string {
  return `${record.batchId}|${record.studentId}|${record.attendanceDate}|${(record.sessionLabel || 'default').trim().toLowerCase()}`;
}

export function detectDuplicateAttendance(records: AttendanceRecordLike[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const r of records) {
    const key = attendanceDuplicateKey(r);
    if (seen.has(key)) duplicates.add(key);
    else seen.add(key);
  }
  return Array.from(duplicates);
}

export interface AttendanceSummary {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
  attendancePercent: number;
}

export function calculateAttendanceSummary(records: AttendanceRecordLike[]): AttendanceSummary {
  let present = 0;
  let absent = 0;
  let late = 0;
  let excused = 0;
  for (const r of records) {
    if (r.status === 'present') present += 1;
    else if (r.status === 'absent') absent += 1;
    else if (r.status === 'late') late += 1;
    else if (r.status === 'excused') excused += 1;
  }
  const counted = present + absent + late;
  // Late counts as attended (0.75 weight or full? Standard: present + late attended, excused excluded from denominator)
  const attendancePercent = counted > 0 ? Math.round(((present + late) / counted) * 1000) / 10 : 0;
  return { total: records.length, present, absent, late, excused, attendancePercent };
}

// =============================================================================
// Marksheet Grading Engine (never invents marks)
// =============================================================================

export interface GradeRule {
  label: string;
  minPercent: number;
  gpa: number;
}

export const DEFAULT_GRADE_RULES: GradeRule[] = [
  { label: 'A+', minPercent: 80, gpa: 5.0 },
  { label: 'A', minPercent: 70, gpa: 4.0 },
  { label: 'A-', minPercent: 60, gpa: 3.5 },
  { label: 'B', minPercent: 50, gpa: 3.0 },
  { label: 'C', minPercent: 40, gpa: 2.0 },
  { label: 'F', minPercent: 0, gpa: 0.0 },
];

export interface SubjectDefinition {
  id: string;
  subjectName: string;
  maxMarks: number;
  passMarks: number;
}

export interface StudentMarkEntry {
  studentId: string;
  studentName: string;
  marksBySubject: Record<
    string,
    {
      obtained: number | null;
      isAbsent?: boolean;
      isIncomplete?: boolean;
    }
  >;
}

export interface StudentMarksheetResult {
  studentId: string;
  studentName: string;
  totalObtained: number;
  totalMax: number;
  percentage: number;
  grade: string;
  gpa: number;
  status: 'pass' | 'fail' | 'incomplete' | 'invalid';
  issues: string[];
  rank?: number;
}

export function resolveGrade(percentage: number, rules: GradeRule[] = DEFAULT_GRADE_RULES): GradeRule {
  const sorted = [...rules].sort((a, b) => b.minPercent - a.minPercent);
  for (const rule of sorted) {
    if (percentage >= rule.minPercent) return rule;
  }
  return sorted[sorted.length - 1] ?? { label: 'F', minPercent: 0, gpa: 0 };
}

export function computeMarksheets(
  subjects: SubjectDefinition[],
  entries: StudentMarkEntry[],
  options: {
    gradeRules?: GradeRule[];
    passPercent?: number;
    enableRanking?: boolean;
  } = {}
): StudentMarksheetResult[] {
  const rules = options.gradeRules?.length ? options.gradeRules : DEFAULT_GRADE_RULES;
  const passPercent = options.passPercent ?? 40;
  const totalMax = subjects.reduce((sum, s) => sum + (s.maxMarks > 0 ? s.maxMarks : 0), 0);

  const results: StudentMarksheetResult[] = entries.map((entry) => {
    let totalObtained = 0;
    let hasAbsent = false;
    let hasIncomplete = false;
    let hasInvalid = false;
    let failedSubject = false;
    const issues: string[] = [];

    for (const subj of subjects) {
      const m = entry.marksBySubject[subj.id];
      if (!m || m.isIncomplete) {
        hasIncomplete = true;
        issues.push(`${subj.subjectName}: incomplete`);
        continue;
      }
      if (m.isAbsent) {
        hasAbsent = true;
        failedSubject = true;
        issues.push(`${subj.subjectName}: absent`);
        continue;
      }
      if (
        m.obtained === null ||
        Number.isNaN(m.obtained) ||
        m.obtained < 0 ||
        m.obtained > subj.maxMarks
      ) {
        hasInvalid = true;
        issues.push(`${subj.subjectName}: invalid mark (must be 0–${subj.maxMarks})`);
        continue;
      }
      totalObtained += m.obtained;
      if (m.obtained < subj.passMarks) {
        failedSubject = true;
        issues.push(`${subj.subjectName}: below pass mark (${subj.passMarks})`);
      }
    }

    const percentage =
      totalMax > 0 ? Math.round((totalObtained / totalMax) * 10000) / 100 : 0;

    if (hasInvalid) {
      return {
        studentId: entry.studentId,
        studentName: entry.studentName,
        totalObtained,
        totalMax,
        percentage: 0,
        grade: 'INV',
        gpa: 0,
        status: 'invalid',
        issues,
      };
    }

    if (hasIncomplete) {
      return {
        studentId: entry.studentId,
        studentName: entry.studentName,
        totalObtained,
        totalMax,
        percentage,
        grade: 'INC',
        gpa: 0,
        status: 'incomplete',
        issues,
      };
    }

    const passed = !failedSubject && !hasAbsent && percentage >= passPercent;
    const gradeRule = passed ? resolveGrade(percentage, rules) : { label: 'F', minPercent: 0, gpa: 0 };

    return {
      studentId: entry.studentId,
      studentName: entry.studentName,
      totalObtained,
      totalMax,
      percentage,
      grade: gradeRule.label,
      gpa: gradeRule.gpa,
      status: passed ? 'pass' : 'fail',
      issues,
    };
  });

  if (options.enableRanking) {
    const eligible = results
      .filter((r) => r.status === 'pass')
      .sort((a, b) => b.totalObtained - a.totalObtained);
    let currentRank = 0;
    let lastScore: number | null = null;
    eligible.forEach((r, idx) => {
      if (lastScore === null || r.totalObtained < lastScore) {
        currentRank = idx + 1;
        lastScore = r.totalObtained;
      }
      r.rank = currentRank;
    });
  }

  return results;
}

// =============================================================================
// Certificate & Admit Card Unique ID Generators
// =============================================================================

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateSecureToken(length = 10): string {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    throw new Error('Cryptographically secure random generator is unavailable.');
  }
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function generateCertificateCode(prefix = 'CERT'): string {
  const cleanPrefix = prefix.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'CERT';
  const year = new Date().getFullYear();
  return `${cleanPrefix}-${year}-${generateSecureToken(10)}`;
}

export function generateAdmitCode(prefix = 'ADM'): string {
  const cleanPrefix = prefix.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'ADM';
  const year = new Date().getFullYear();
  return `${cleanPrefix}-${year}-${generateSecureToken(10)}`;
}

export function isUuid(value: string | null | undefined): boolean {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim());
}

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function calculateAttachmentProgress(
  completedLogs: number,
  targetLogs: number
): number {
  if (targetLogs <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((completedLogs / targetLogs) * 100)));
}
