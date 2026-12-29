import { useState } from 'react';
import { Check, CloudUpload, Download, FileCode2, FileDown, FileSpreadsheet, FileText } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import {
  downloadCsv,
  downloadDocx,
  downloadJson,
  downloadPdf,
  downloadTxt,
  reportToCsvString,
  reportToPlainText,
  slugifyFilename,
  type StructuredReport,
} from '../../utils/exportEngine';
import { Button } from '../ui/Button';

interface ExportToolbarProps {
  filenameBase: string;
  buildReport: () => StructuredReport;
  jsonPayload?: () => unknown;
  csvOverride?: () => string;
  onSave?: () => Promise<{ ok: boolean; hint?: string }>;
  disabled?: boolean;
}

export function ExportToolbar({
  filenameBase,
  buildReport,
  jsonPayload,
  csvOverride,
  onSave,
  disabled = false,
}: ExportToolbarProps) {
  const { t } = useI18n();
  const [busy, setBusy] = useState<'docx' | 'pdf' | 'save' | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null);

  const showToast = (tone: 'ok' | 'warn' | 'err', text: string, ms = 3500) => {
    setFeedback({ tone, text });
    window.setTimeout(() => setFeedback(null), ms);
  };

  const handleCsv = () => {
    try {
      const content = csvOverride ? csvOverride() : reportToCsvString(buildReport());
      downloadCsv(slugifyFilename(filenameBase), content);
      showToast('ok', `${t.phase2.common.exportSuccess}: CSV`);
    } catch {
      showToast('err', t.phase2.common.exportError);
    }
  };

  const handleJson = () => {
    try {
      const data = jsonPayload ? jsonPayload() : buildReport();
      downloadJson(slugifyFilename(filenameBase), data);
      showToast('ok', `${t.phase2.common.exportSuccess}: JSON`);
    } catch {
      showToast('err', t.phase2.common.exportError);
    }
  };

  const handleTxt = () => {
    try {
      const content = reportToPlainText(buildReport());
      downloadTxt(slugifyFilename(filenameBase), content);
      showToast('ok', `${t.phase2.common.exportSuccess}: TXT`);
    } catch {
      showToast('err', t.phase2.common.exportError);
    }
  };

  const handlePdf = async () => {
    setBusy('pdf');
    try {
      const res = await downloadPdf(slugifyFilename(filenameBase), buildReport());
      if (res.containsBangla && res.banglaWarning) {
        showToast('warn', res.banglaWarning, 8000);
      } else {
        showToast('ok', `${t.phase2.common.exportSuccess}: PDF (${res.pageCount}p)`);
      }
    } catch {
      showToast('err', t.phase2.common.exportError);
    } finally {
      setBusy(null);
    }
  };

  const handleDocx = async () => {
    setBusy('docx');
    try {
      await downloadDocx(slugifyFilename(filenameBase), buildReport());
      showToast('ok', `${t.phase2.common.exportSuccess}: DOCX`);
    } catch {
      showToast('err', t.phase2.common.exportError);
    } finally {
      setBusy(null);
    }
  };

  const handleSave = async () => {
    if (!onSave) return;
    setBusy('save');
    try {
      const res = await onSave();
      if (res.ok) {
        showToast('ok', t.phase2.common.savedSuccess);
      } else {
        showToast('err', res.hint || t.phase2.common.exportError);
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" size="sm" onClick={handleCsv} disabled={disabled}>
        <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t.phase2.common.exportCsv}</span>
      </Button>
      <Button variant="secondary" size="sm" onClick={handleJson} disabled={disabled}>
        <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t.phase2.common.exportJson}</span>
      </Button>
      <Button variant="secondary" size="sm" onClick={handleTxt} disabled={disabled}>
        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t.phase2.common.exportTxt}</span>
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => void handlePdf()}
        disabled={disabled || busy === 'pdf'}
      >
        <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{busy === 'pdf' ? '...' : t.phase2.common.exportPdf}</span>
      </Button>
      <Button
        variant="primary"
        size="sm"
        onClick={() => void handleDocx()}
        disabled={disabled || busy === 'docx'}
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{busy === 'docx' ? '...' : t.phase2.common.exportDocx}</span>
      </Button>
      {onSave && (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void handleSave()}
          disabled={disabled || busy === 'save'}
        >
          <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{busy === 'save' ? t.phase2.common.saving : t.phase2.common.saveToWorkspace}</span>
        </Button>
      )}
      {feedback && (
        <span
          role="status"
          className={`text-xs font-medium inline-flex items-center gap-1 ${
            feedback.tone === 'ok'
              ? 'text-[#15803D]'
              : feedback.tone === 'warn'
                ? 'text-[#B45309]'
                : 'text-[#B91C1C]'
          }`}
        >
          {feedback.tone === 'ok' && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
          <span>{feedback.text}</span>
        </span>
      )}
    </div>
  );
}
