import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Download, Printer, Search, Upload, XCircle } from 'lucide-react';
import { useI18n } from '../../../i18n/I18nContext';
import { useAuth } from '../../../lib/auth/AuthContext';
import { callApi } from '../../../lib/supabase/trainingApi';
import { readScopedJsonStorage, writeScopedJsonStorage } from '../../../lib/workspace/activeWorkspace';
import { downloadCsv, downloadPdf, rowsToCsvString } from '../../../utils/exportEngine';
import { generateCertificateCode } from '../../../utils/trainingTools';
import { ProposalNotice } from './ProposalNotice';

type CertTemplate = 'classic' | 'modern' | 'minimal';

interface CertificateRecord {
  id: string;
  certificateCode: string;
  institutionName: string;
  studentName: string;
  courseTitle: string;
  completionDate: string;
  issuerName: string;
  issuerTitle: string;
  templateKey: CertTemplate;
  status: 'issued' | 'revoked';
  source: 'cloud' | 'local';
}

interface VerifiedCert {
  certificate_code: string;
  institution_name: string;
  student_name: string;
  course_title: string;
  completion_date: string;
  issuer_name: string;
  issuer_title: string;
  status: string;
}

const CERT_KEY = 'mt_training_certificates_v1';

export function CertificateGeneratorView() {
  const { locale } = useI18n();
  const { activeRole, activeWorkspaceId } = useAuth();
  const isBn = locale === 'bn';
  const canIssue = activeRole === 'super_admin' || activeRole === 'admin_trainer';

  const [tab, setTab] = useState<'create' | 'history' | 'verify'>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('verify')) {
      return 'verify';
    }
    return 'create';
  });

  const [records, setRecords] = useState<CertificateRecord[]>(() =>
    readScopedJsonStorage<CertificateRecord[]>(CERT_KEY, activeWorkspaceId, [])
  );
  const [syncState, setSyncState] = useState<'idle' | 'synced' | 'local' | 'error'>('local');
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const [template, setTemplate] = useState<CertTemplate>('classic');
  const [institutionName, setInstitutionName] = useState('');
  const [studentName, setStudentName] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [completionDate, setCompletionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [certificateCode, setCertificateCode] = useState(() => generateCertificateCode('CERT'));
  const [issuerName, setIssuerName] = useState('');
  const [issuerTitle, setIssuerTitle] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [issueError, setIssueError] = useState<string | null>(null);

  const [verifyCode, setVerifyCode] = useState(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('verify') || '';
    }
    return '';
  });
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    found: boolean;
    source: 'cloud' | 'local' | 'none';
    message: string;
    cert?: VerifiedCert;
  } | null>(null);

  const saveLocal = (next: CertificateRecord[]) => {
    setRecords(next);
    writeScopedJsonStorage(CERT_KEY, activeWorkspaceId, next);
  };

  useEffect(() => {
    setRecords(readScopedJsonStorage<CertificateRecord[]>(CERT_KEY, activeWorkspaceId, []));
  }, [activeWorkspaceId]);

  useEffect(() => {
    if (!canIssue) return;
    let cancelled = false;
    void (async () => {
      const res = await callApi<{ certificates: Array<Record<string, unknown>> }>('/api/training/certificates');
      if (cancelled) return;
      if (res.ok && res.data) {
        const mapped: CertificateRecord[] = res.data.certificates.map((r) => ({
          id: String(r.id),
          certificateCode: String(r.certificate_code ?? ''),
          institutionName: String(r.institution_name ?? ''),
          studentName: String(r.student_name ?? ''),
          courseTitle: String(r.course_title ?? ''),
          completionDate: String(r.completion_date ?? ''),
          issuerName: String(r.issuer_name ?? ''),
          issuerTitle: String(r.issuer_title ?? ''),
          templateKey: (r.template_key as CertTemplate) ?? 'classic',
          status: r.status === 'revoked' ? 'revoked' : 'issued',
          source: 'cloud',
        }));
        setRecords(mapped);
        writeScopedJsonStorage(CERT_KEY, activeWorkspaceId, mapped);
        setSyncState('synced');
        setSyncMsg(null);
      } else {
        setSyncState('local');
        setSyncMsg(res.error ?? null);
      }
    })();
    return () => { cancelled = true; };
  }, [canIssue, activeWorkspaceId]);

  const handleImageUpload = (file: File | undefined, target: 'logo' | 'signature') => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setIssueError(isBn ? 'অনুগ্রহ করে একটি বৈধ ইমেজ ফাইল (PNG, JPG বা WebP) নির্বাচন করুন।' : 'Please select a valid image file (PNG, JPG, or WebP).');
      return;
    }
    if (file.size > 1_500_000) {
      setIssueError(isBn ? 'ইমেজ ফাইল ১.৫ MB-এর ছোট হতে হবে।' : 'Image must be smaller than 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (target === 'logo') setLogoDataUrl(reader.result);
        else setSignatureDataUrl(reader.result);
        setIssueError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleIssue = async () => {
    if (!canIssue) return;
    if (!institutionName.trim() || !studentName.trim() || !courseTitle.trim() || !issuerName.trim() || !certificateCode.trim()) {
      setIssueError(isBn ? 'প্রতিষ্ঠান, শিক্ষার্থীর নাম, কোর্সের শিরোনাম, প্রদানকারীর নাম এবং সার্টিফিকেট আইডি আবশ্যক।' : 'Institution, student name, course title, issuer name, and certificate ID are required.');
      return;
    }
    setIssueError(null);
    const code = certificateCode.trim().toUpperCase();

    const cloud = await callApi<{ certificate: Record<string, unknown> }>('/api/training/certificates', {
      method: 'POST',
      body: {
        certificateCode: code,
        institutionName: institutionName.trim(),
        studentName: studentName.trim(),
        courseTitle: courseTitle.trim(),
        completionDate,
        issuerName: issuerName.trim(),
        issuerTitle: issuerTitle.trim(),
        templateKey: template,
      },
    });

    const newRec: CertificateRecord = {
      id: cloud.ok && cloud.data ? String(cloud.data.certificate.id) : `cert-${Date.now()}`,
      certificateCode: code,
      institutionName: institutionName.trim(),
      studentName: studentName.trim(),
      courseTitle: courseTitle.trim(),
      completionDate,
      issuerName: issuerName.trim(),
      issuerTitle: issuerTitle.trim(),
      templateKey: template,
      status: 'issued',
      source: cloud.ok ? 'cloud' : 'local',
    };

    if (cloud.ok) {
      setSyncState('synced');
      setSyncMsg(null);
    } else {
      setSyncState('local');
      setSyncMsg(cloud.error ?? null);
    }
    saveLocal([newRec, ...records.filter((r) => r.certificateCode !== code)]);
    setCertificateCode(generateCertificateCode('CERT'));
  };

  const handleExportPdf = async () => {
    await downloadPdf(`certificate-${certificateCode || 'draft'}`, {
      title: 'Certificate of Completion',
      locale,
      executiveSummary: `${studentName || 'Student'} — ${courseTitle || 'Course'}`,
      sections: [
        {
          heading: institutionName || 'Institution',
          bullets: [
            `Certificate ID: ${certificateCode}`,
            `Awarded To: ${studentName || '—'}`,
            `Course / Program: ${courseTitle || '—'}`,
            `Completion Date: ${completionDate}`,
            `Issued By: ${issuerName || '—'}${issuerTitle ? ` (${issuerTitle})` : ''}`,
          ],
        },
      ],
    });
  };

  const handleVerify = async (raw?: string) => {
    const code = (raw ?? verifyCode).trim().toUpperCase();
    if (code.length < 6) {
      setVerifyResult({
        found: false,
        source: 'none',
        message: isBn ? 'কমপক্ষে ৬ অক্ষরের সার্টিফিকেট আইডি লিখুন।' : 'Enter a certificate ID of at least 6 characters.',
      });
      return;
    }
    setVerifyLoading(true);
    const cloud = await callApi<{ verified: boolean; certificate?: VerifiedCert }>(
      `/api/training/certificates/verify/${encodeURIComponent(code)}`,
      { method: 'GET', requireAuth: false }
    );
    setVerifyLoading(false);

    if (cloud.ok && cloud.data?.certificate) {
      setVerifyResult({
        found: true,
        source: 'cloud',
        message: cloud.data.verified
          ? (isBn ? 'Supabase রেজিস্ট্রিতে যাচাইকৃত সনদ পাওয়া গেছে।' : 'Verified certificate found in Supabase registry.')
          : (isBn ? 'সনদ পাওয়া গেছে, তবে এটি বর্তমানে বাতিল (revoked)।' : 'Certificate found but currently revoked.'),
        cert: cloud.data.certificate,
      });
      return;
    }

    const localMatch = records.find((r) => r.certificateCode.toUpperCase() === code);
    if (localMatch) {
      setVerifyResult({
        found: true,
        source: 'local',
        message: isBn
          ? 'শুধু এই ব্রাউজারের লোকাল খসড়া ইতিহাসে পাওয়া গেছে (Supabase ক্লাউডে এখনো যাচাইকৃত নয়)।'
          : 'Found in this browser’s local draft history only (not yet verified on Supabase cloud).',
        cert: {
          certificate_code: localMatch.certificateCode,
          institution_name: localMatch.institutionName,
          student_name: localMatch.studentName,
          course_title: localMatch.courseTitle,
          completion_date: localMatch.completionDate,
          issuer_name: localMatch.issuerName,
          issuer_title: localMatch.issuerTitle,
          status: localMatch.status,
        },
      });
      return;
    }

    setVerifyResult({
      found: false,
      source: 'none',
      message: cloud.code === 'MIGRATION_REQUIRED'
        ? (isBn ? 'ক্লাউড রেজিস্ট্রি পাওয়া যায়নি (প্রস্তাব 007 প্রয়োগ করা হয়নি)। কোনো লোকাল খসড়াও পাওয়া যায়নি।' : 'Cloud registry unavailable (Proposal 007 not applied). No matching local draft found.')
        : (isBn ? 'এই আইডির সাথে কোনো সনদ মেলেনি।' : 'No certificate matched this ID.'),
    });
  };

  const templateStyles: Record<CertTemplate, string> = {
    classic: 'border-8 border-double border-[#4338CA]/70 bg-[#FFFDF8]',
    modern: 'border-l-[12px] border border-[#0F172A] border-l-[#4338CA] bg-white',
    minimal: 'border border-[#CBD5E1] bg-white',
  };

  const templateLabel = (tpl: CertTemplate) => {
    if (!isBn) return tpl;
    if (tpl === 'classic') return 'ক্লাসিক';
    if (tpl === 'modern') return 'মডার্ন';
    return 'মিনিমাল';
  };

  const certStatusLabel = (status: string) => {
    if (!isBn) return status;
    if (status === 'issued') return 'ইস্যুকৃত';
    if (status === 'revoked') return 'বাতিল';
    return status;
  };

  const sourceLabel = (source: 'cloud' | 'local') => {
    if (!isBn) return source;
    return source === 'cloud' ? 'ক্লাউড' : 'লোকাল';
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 print:hidden">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#4338CA]">
            {isBn ? 'বেসিক কম্পিউটার ও ট্রেনিং · সনদপত্র' : 'Basic Computer & Training · Credentials'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            {isBn ? 'সার্টিফিকেট জেনারেটর' : 'Certificate Generator'}
          </h1>
          <p className="text-xs text-[#64748B] mt-1">
            {isBn
              ? 'ক্লাসিক, মডার্ন ও মিনিমাল টেমপ্লেটে সনদ তৈরি, প্রিন্ট এবং যাচাই করুন।'
              : 'Generate, print (Bangla-safe via browser print), export, and verify certificates with unique IDs.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer">
            <Printer className="w-3.5 h-3.5" /> {isBn ? 'প্রিন্ট / PDF' : 'Print / PDF'}
          </button>
          <button type="button" onClick={() => void handleExportPdf()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer">
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </header>

      <div className="print:hidden space-y-4">
        <ProposalNotice syncState={syncState} message={syncMsg} />

        <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-2">
          {([
            ['create', isBn ? 'সনদ তৈরি' : 'Create Certificate'],
            ['history', isBn ? `ইতিহাস (${records.length})` : `Issued History (${records.length})`],
            ['verify', isBn ? 'আইডি যাচাই' : 'Verify Certificate ID'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === key ? 'bg-[#4338CA] text-white' : 'bg-white border border-[#E2E8F0] text-[#334155]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'create' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <section className="xl:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3 print:hidden">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              {isBn ? 'সার্টিফিকেটের বিবরণ' : 'Certificate Details'}
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {(['classic', 'modern', 'minimal'] as CertTemplate[]).map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => setTemplate(tpl)}
                  className={`h-8 rounded-lg text-xs font-semibold capitalize cursor-pointer border ${
                    template === tpl ? 'bg-[#EEF2FF] border-[#4338CA] text-[#4338CA]' : 'bg-white border-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  {templateLabel(tpl)}
                </button>
              ))}
            </div>
            <input value={institutionName} onChange={(e) => setInstitutionName(e.target.value)} placeholder={isBn ? 'প্রতিষ্ঠান / কেন্দ্রের নাম' : 'Institution / Center Name'} className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder={isBn ? 'শিক্ষার্থীর পূর্ণ নাম' : 'Student Full Name'} className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <input value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} placeholder={isBn ? 'কোর্স / প্রশিক্ষণের শিরোনাম' : 'Course / Training Title'} className="w-full h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            <div className="grid grid-cols-2 gap-2.5">
              <input type="date" value={completionDate} onChange={(e) => setCompletionDate(e.target.value)} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
              <div className="flex gap-1">
                <input value={certificateCode} onChange={(e) => setCertificateCode(e.target.value.toUpperCase())} placeholder={isBn ? 'সার্টিফিকেট আইডি' : 'Certificate ID'} className="w-full h-9 px-2.5 text-xs font-mono rounded-lg border border-[#E2E8F0]" />
                <button type="button" onClick={() => setCertificateCode(generateCertificateCode('CERT'))} className="px-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-medium cursor-pointer">
                  {isBn ? 'নতুন' : 'New'}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input value={issuerName} onChange={(e) => setIssuerName(e.target.value)} placeholder={isBn ? 'প্রদানকারীর নাম' : 'Issuer Name'} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
              <input value={issuerTitle} onChange={(e) => setIssuerTitle(e.target.value)} placeholder={isBn ? 'প্রদানকারীর পদবি (ঐচ্ছিক)' : 'Issuer Title (Optional)'} className="h-9 px-3 text-xs rounded-lg border border-[#E2E8F0]" />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <label className="flex items-center justify-center gap-1.5 h-9 px-2 rounded-lg border border-dashed border-[#CBD5E1] text-[11px] text-[#475569] cursor-pointer hover:bg-[#F8FAFC]">
                <Upload className="w-3.5 h-3.5" /> {logoDataUrl ? (isBn ? 'লোগো পরিবর্তন' : 'Replace Logo') : (isBn ? 'লোগো আপলোড' : 'Upload Logo')}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e.target.files?.[0], 'logo')} />
              </label>
              <label className="flex items-center justify-center gap-1.5 h-9 px-2 rounded-lg border border-dashed border-[#CBD5E1] text-[11px] text-[#475569] cursor-pointer hover:bg-[#F8FAFC]">
                <Upload className="w-3.5 h-3.5" /> {signatureDataUrl ? (isBn ? 'স্বাক্ষর পরিবর্তন' : 'Replace Signature') : (isBn ? 'স্বাক্ষর আপলোড' : 'Upload Signature')}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e.target.files?.[0], 'signature')} />
              </label>
            </div>
            {(logoDataUrl || signatureDataUrl) && (
              <div className="flex gap-3 text-[11px] text-[#64748B]">
                {logoDataUrl && <button type="button" onClick={() => setLogoDataUrl(null)} className="underline cursor-pointer">{isBn ? 'লোগো সরান' : 'Remove logo'}</button>}
                {signatureDataUrl && <button type="button" onClick={() => setSignatureDataUrl(null)} className="underline cursor-pointer">{isBn ? 'স্বাক্ষর সরান' : 'Remove signature'}</button>}
              </div>
            )}
            <p className="text-[11px] text-[#64748B]">
              {isBn
                ? 'লোগো ও স্বাক্ষর কেবল ব্রাউজার মেমরি ও প্রিন্ট প্রিভিউতে থাকে (ক্লাউড স্টোরেজে আপলোড হয় না)।'
                : 'Logo and signature images remain local-only for browser preview/print (not uploaded to Supabase Storage).'}
            </p>

            {issueError && <p className="text-xs text-red-600">{issueError}</p>}

            {canIssue ? (
              <button type="button" onClick={() => void handleIssue()} className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold cursor-pointer">
                <Award className="w-3.5 h-3.5" /> {isBn ? 'সনদ সংরক্ষণ ও ইস্যু করুন' : 'Record & Issue Certificate'}
              </button>
            ) : (
              <p className="text-[11px] text-[#64748B]">
                {isBn ? 'প্রিভিউ মোড: কেবল প্রশিক্ষক/অ্যাডমিনরা সনদ ইস্যু করতে পারেন।' : 'Preview mode: only trainers/admins can record issued certificates.'}
              </p>
            )}
          </section>

          <section className="xl:col-span-7">
            <div className={`rounded-2xl p-8 sm:p-12 shadow-sm min-h-[420px] flex flex-col justify-between text-center ${templateStyles[template]}`}>
              <div className="space-y-2">
                {logoDataUrl && (
                  <img src={logoDataUrl} alt={isBn ? 'প্রতিষ্ঠানের লোগো' : 'Institution logo'} className="h-14 mx-auto object-contain mb-2" />
                )}
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#4338CA]">
                  {institutionName || (isBn ? 'আপনার প্রতিষ্ঠানের নাম' : 'Your Institution Name')}
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
                  {isBn ? 'সমাপনী সনদপত্র' : 'Certificate of Completion'}
                </h2>
              </div>

              <div className="space-y-3 my-8">
                <p className="text-xs uppercase tracking-widest text-[#64748B]">
                  {isBn ? 'এতদ্বারা প্রত্যয়ন করা যাচ্ছে যে' : 'This certifies that'}
                </p>
                <p className="text-3xl sm:text-4xl font-bold text-[#0F172A] border-b border-[#CBD5E1] pb-2 max-w-md mx-auto">
                  {studentName || (isBn ? 'শিক্ষার্থীর পূর্ণ নাম' : 'Student Full Name')}
                </p>
                <p className="text-xs text-[#475569]">
                  {isBn ? 'সফলভাবে নিম্নোক্ত প্রশিক্ষণ কর্মসূচি সম্পন্ন করেছেন' : 'has successfully completed the training program'}
                </p>
                <p className="text-lg sm:text-xl font-semibold text-[#4338CA]">
                  {courseTitle || (isBn ? 'কোর্স / প্রোগ্রামের শিরোনাম' : 'Course / Program Title')}
                </p>
                <p className="text-xs text-[#64748B]">
                  {isBn ? 'সমাপ্তির তারিখ:' : 'Completion Date:'} {completionDate || '—'}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-[#E2E8F0] text-left">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#64748B]">
                    {isBn ? 'সার্টিফিকেট আইডি' : 'Certificate ID'}
                  </p>
                  <p className="text-xs font-mono font-semibold text-[#0F172A]">{certificateCode || '—'}</p>
                </div>
                <div className="text-center sm:text-right">
                  {signatureDataUrl ? (
                    <img src={signatureDataUrl} alt={isBn ? 'অনুমোদিত স্বাক্ষর' : 'Authorized signature'} className="h-10 sm:ml-auto object-contain mb-1" />
                  ) : (
                    <div className="h-6 border-b border-[#94A3B8] w-40 mb-1 sm:ml-auto" />
                  )}
                  <p className="text-xs font-semibold text-[#0F172A]">
                    {issuerName || (isBn ? 'অনুমোদিত প্রদানকারী' : 'Authorized Issuer')}
                  </p>
                  {issuerTitle && <p className="text-[11px] text-[#64748B]">{issuerTitle}</p>}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-3 print:hidden">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => downloadCsv('certificates.csv', rowsToCsvString(['Code', 'Student', 'Course', 'Institution', 'Date', 'Issuer', 'Status', 'Source'], records.map((r) => [r.certificateCode, r.studentName, r.courseTitle, r.institutionName, r.completionDate, r.issuerName, r.status, r.source])))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> {isBn ? 'CSV এক্সপোর্ট' : 'Export CSV'}
            </button>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
                <tr>
                  <th className="p-3">{isBn ? 'আইডি' : 'ID'}</th>
                  <th className="p-3">{isBn ? 'শিক্ষার্থী' : 'Student'}</th>
                  <th className="p-3">{isBn ? 'কোর্স' : 'Course'}</th>
                  <th className="p-3">{isBn ? 'তারিখ' : 'Date'}</th>
                  <th className="p-3">{isBn ? 'উৎস' : 'Source'}</th>
                  <th className="p-3">{isBn ? 'অ্যাকশন' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3 font-mono font-semibold text-[#4338CA]">{r.certificateCode}</td>
                    <td className="p-3 font-medium text-[#0F172A]">{r.studentName}</td>
                    <td className="p-3 text-[#475569]">{r.courseTitle}</td>
                    <td className="p-3 text-[#64748B]">{r.completionDate}</td>
                    <td className="p-3 uppercase text-[11px] font-semibold">{sourceLabel(r.source)} · {certStatusLabel(r.status)}</td>
                    <td className="p-3 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyCode(r.certificateCode);
                          setTab('verify');
                          void handleVerify(r.certificateCode);
                        }}
                        className="text-[#4338CA] font-semibold hover:underline cursor-pointer"
                      >
                        {isBn ? 'যাচাই' : 'Verify'}
                      </button>
                      {canIssue && (
                        <button
                          type="button"
                          onClick={async () => {
                            const nextStatus: 'issued' | 'revoked' = r.status === 'issued' ? 'revoked' : 'issued';
                            if (r.source === 'cloud') {
                              const res = await callApi(`/api/training/certificates/${r.id}/status`, {
                                method: 'PATCH',
                                body: { status: nextStatus },
                              });
                              if (!res.ok) {
                                setSyncMsg(res.error ?? (isBn ? 'সনদের অবস্থা হালনাগাদ ব্যর্থ হয়েছে।' : 'Failed to update certificate status.'));
                                return;
                              }
                            }
                            saveLocal(records.map((x) => (x.id === r.id ? { ...x, status: nextStatus } : x)));
                          }}
                          className={`font-semibold hover:underline cursor-pointer ${r.status === 'issued' ? 'text-red-600' : 'text-emerald-700'}`}
                        >
                          {r.status === 'issued' ? (isBn ? 'বাতিল' : 'Revoke') : (isBn ? 'পুনর্বহাল' : 'Restore')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {!records.length && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-[#64748B]">
                      {isBn ? 'এখনো কোনো সনদ ইস্যু করা হয়নি।' : 'No certificates issued yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'verify' && (
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 max-w-xl space-y-4 print:hidden">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            {isBn ? 'অনন্য আইডি দিয়ে সনদ যাচাই করুন' : 'Verify Certificate by Unique ID'}
          </h2>
          <div className="flex gap-2">
            <input
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value.toUpperCase())}
              placeholder={isBn ? 'যেমন: CERT-2026-AB12CD' : 'e.g. CERT-2026-AB12CD'}
              className="flex-1 h-9 px-3 text-xs font-mono rounded-lg border border-[#E2E8F0]"
            />
            <button
              type="button"
              onClick={() => void handleVerify()}
              disabled={verifyLoading}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#4338CA] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              <Search className="w-3.5 h-3.5" /> {verifyLoading ? (isBn ? 'যাচাই হচ্ছে...' : 'Checking...') : (isBn ? 'যাচাই করুন' : 'Verify')}
            </button>
          </div>
          {verifyResult && (
            <div className={`p-4 rounded-xl border text-xs space-y-2 ${verifyResult.found && verifyResult.cert?.status === 'issued' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
              <div className="flex items-center gap-2 font-semibold">
                {verifyResult.found && verifyResult.cert?.status === 'issued'
                  ? <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  : <XCircle className="w-4 h-4 text-amber-700" />}
                <span>{verifyResult.message}</span>
              </div>
              {verifyResult.cert && (
                <dl className="grid grid-cols-2 gap-2 pt-2 border-t border-black/10">
                  <div><dt className="text-[10px] uppercase opacity-70">{isBn ? 'শিক্ষার্থী' : 'Student'}</dt><dd className="font-semibold">{verifyResult.cert.student_name}</dd></div>
                  <div><dt className="text-[10px] uppercase opacity-70">{isBn ? 'কোর্স' : 'Course'}</dt><dd className="font-semibold">{verifyResult.cert.course_title}</dd></div>
                  <div><dt className="text-[10px] uppercase opacity-70">{isBn ? 'প্রতিষ্ঠান' : 'Institution'}</dt><dd>{verifyResult.cert.institution_name}</dd></div>
                  <div><dt className="text-[10px] uppercase opacity-70">{isBn ? 'সমাপ্তির তারিখ' : 'Completion Date'}</dt><dd>{verifyResult.cert.completion_date}</dd></div>
                  <div><dt className="text-[10px] uppercase opacity-70">{isBn ? 'প্রদানকারী' : 'Issuer'}</dt><dd>{verifyResult.cert.issuer_name}</dd></div>
                  <div><dt className="text-[10px] uppercase opacity-70">{isBn ? 'অবস্থা' : 'Status'}</dt><dd className="uppercase font-semibold">{certStatusLabel(verifyResult.cert.status)}</dd></div>
                </dl>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
