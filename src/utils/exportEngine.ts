import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { sanitizeCsvCell } from './wooCsvFormatter';

export interface ReportTableData {
  headers: string[];
  rows: string[][];
}

export interface ReportSection {
  heading: string;
  body?: string;
  bullets?: string[];
  table?: ReportTableData;
}

export interface StructuredReport {
  title: string;
  subtitle?: string;
  clientName?: string;
  preparedBy?: string;
  generatedAt?: string;
  locale: 'en' | 'bn';
  executiveSummary?: string;
  sections: ReportSection[];
}

export function slugifyFilename(title: string, fallback = 'report'): string {
  const cleaned = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 60) || fallback;
}

export function rowsToCsvString(headers: readonly string[], rows: readonly (readonly string[])[]): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(String(h))).join(',');
  const lines = rows.map((row) => row.map((cell) => sanitizeCsvCell(String(cell ?? ''))).join(','));
  return [headerLine, ...lines].join('\r\n');
}

export function reportToPlainText(report: StructuredReport): string {
  const lines: string[] = [];
  lines.push(report.title);
  lines.push('='.repeat(Math.min(Math.max(report.title.length, 24), 72)));
  if (report.subtitle) lines.push(report.subtitle);
  if (report.clientName) lines.push(`Client: ${report.clientName}`);
  if (report.preparedBy) lines.push(`Prepared by: ${report.preparedBy}`);
  lines.push(`Date: ${report.generatedAt ?? new Date().toISOString().slice(0, 10)}`);
  lines.push('');

  if (report.executiveSummary) {
    lines.push(report.locale === 'bn' ? 'নির্বাহী সারসংক্ষেপ' : 'Executive Summary');
    lines.push('-'.repeat(24));
    lines.push(report.executiveSummary);
    lines.push('');
  }

  for (const section of report.sections) {
    lines.push(section.heading);
    lines.push('-'.repeat(Math.min(Math.max(section.heading.length, 16), 60)));
    if (section.body) {
      lines.push(section.body);
    }
    if (section.bullets?.length) {
      for (const b of section.bullets) {
        lines.push(`- ${b}`);
      }
    }
    if (section.table) {
      lines.push(section.table.headers.join(' | '));
      for (const row of section.table.rows) {
        lines.push(row.join(' | '));
      }
    }
    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}

export function reportToCsvString(report: StructuredReport): string {
  let maxTableCols = 2;
  for (const section of report.sections) {
    if (section.table) {
      if (section.table.headers.length > maxTableCols) {
        maxTableCols = section.table.headers.length;
      }
      for (const r of section.table.rows) {
        if (r.length > maxTableCols) {
          maxTableCols = r.length;
        }
      }
    }
  }

  const headers = [
    'Section',
    ...Array.from({ length: maxTableCols }, (_, idx) => {
      if (idx === 0) return 'Item / Column 1';
      if (idx === 1) return 'Detail / Column 2';
      return `Column ${idx + 1}`;
    }),
  ];

  const padRow = (cells: string[]): string[] => {
    const out = cells.slice(0, maxTableCols + 1);
    while (out.length < maxTableCols + 1) out.push('');
    return out;
  };

  const rows: string[][] = [];

  if (report.executiveSummary) {
    rows.push(padRow(['Executive Summary', report.title, report.executiveSummary, report.clientName ?? '']));
  }

  for (const section of report.sections) {
    if (section.body) {
      rows.push(padRow([section.heading, 'Summary', section.body]));
    }
    if (section.bullets?.length) {
      for (const b of section.bullets) {
        rows.push(padRow([section.heading, 'Item', b]));
      }
    }
    if (section.table) {
      rows.push(padRow([section.heading, ...section.table.headers]));
      for (const r of section.table.rows) {
        rows.push(padRow([section.heading, ...r]));
      }
    }
  }

  return rowsToCsvString(headers, rows);
}

const REPORT_FONT = 'Noto Sans Bengali';

export async function buildDocxBlob(report: StructuredReport): Promise<Blob> {
  const children: (Paragraph | Table)[] = [];

  children.push(
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: report.title,
          bold: true,
          size: 36,
          color: '0F172A',
          font: { name: REPORT_FONT, ascii: 'Calibri', hAnsi: 'Calibri', cs: REPORT_FONT },
        }),
      ],
    })
  );

  if (report.subtitle) {
    children.push(
      new Paragraph({
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: report.subtitle,
            size: 22,
            color: '475569',
            font: { name: REPORT_FONT, ascii: 'Calibri', hAnsi: 'Calibri', cs: REPORT_FONT },
          }),
        ],
      })
    );
  }

  const metaParts = [
    report.clientName ? `Client: ${report.clientName}` : null,
    report.preparedBy ? `Prepared by: ${report.preparedBy}` : null,
    `Date: ${report.generatedAt ?? new Date().toISOString().slice(0, 10)}`,
  ].filter(Boolean) as string[];

  children.push(
    new Paragraph({
      spacing: { after: 280 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' },
      },
      children: [
        new TextRun({
          text: metaParts.join('  |  '),
          size: 18,
          color: '64748B',
          font: { name: REPORT_FONT, ascii: 'Calibri', hAnsi: 'Calibri', cs: REPORT_FONT },
        }),
      ],
    })
  );

  if (report.executiveSummary) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 120, after: 100 },
        children: [
          new TextRun({
            text: report.locale === 'bn' ? 'নির্বাহী সারসংক্ষেপ' : 'Executive Summary',
            bold: true,
            size: 26,
            color: '1D4ED8',
            font: { name: REPORT_FONT, ascii: 'Calibri', hAnsi: 'Calibri', cs: REPORT_FONT },
          }),
        ],
      })
    );
    children.push(
      new Paragraph({
        spacing: { after: 200 },
        children: [
          new TextRun({
            text: report.executiveSummary,
            size: 21,
            color: '1E293B',
            font: { name: REPORT_FONT, ascii: 'Calibri', hAnsi: 'Calibri', cs: REPORT_FONT },
          }),
        ],
      })
    );
  }

  for (const section of report.sections) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 100 },
        children: [
          new TextRun({
            text: section.heading,
            bold: true,
            size: 26,
            color: '0F172A',
            font: { name: REPORT_FONT, ascii: 'Calibri', hAnsi: 'Calibri', cs: REPORT_FONT },
          }),
        ],
      })
    );

    if (section.body) {
      children.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [
            new TextRun({
              text: section.body,
              size: 20,
              color: '334155',
              font: { name: REPORT_FONT, ascii: 'Calibri', hAnsi: 'Calibri', cs: REPORT_FONT },
            }),
          ],
        })
      );
    }

    if (section.bullets?.length) {
      for (const bullet of section.bullets) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: bullet,
                size: 20,
                color: '334155',
                font: { name: REPORT_FONT, ascii: 'Calibri', hAnsi: 'Calibri', cs: REPORT_FONT },
              }),
            ],
          })
        );
      }
    }

    if (section.table && section.table.headers.length > 0) {
      const colCount = section.table.headers.length;
      const cellBorder = {
        top: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
        left: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
        right: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' },
      };

      const headerRow = new TableRow({
        tableHeader: true,
        children: section.table.headers.map(
          (header) =>
            new TableCell({
              width: { size: Math.floor(100 / colCount), type: WidthType.PERCENTAGE },
              shading: { fill: 'F1F5F9' },
              borders: cellBorder,
              children: [
                new Paragraph({
                  spacing: { before: 60, after: 60 },
                  alignment: AlignmentType.LEFT,
                  children: [
                    new TextRun({
                      text: header,
                      bold: true,
                      size: 18,
                      color: '0F172A',
                      font: { name: REPORT_FONT, ascii: 'Calibri', hAnsi: 'Calibri', cs: REPORT_FONT },
                    }),
                  ],
                }),
              ],
            })
        ),
      });

      const bodyRows = section.table.rows.map(
        (row) =>
          new TableRow({
            children: section.table!.headers.map(
              (_h, idx) =>
                new TableCell({
                  width: { size: Math.floor(100 / colCount), type: WidthType.PERCENTAGE },
                  borders: cellBorder,
                  children: [
                    new Paragraph({
                      spacing: { before: 50, after: 50 },
                      children: [
                        new TextRun({
                          text: row[idx] ?? '',
                          size: 18,
                          color: '334155',
                          font: {
                            name: REPORT_FONT,
                            ascii: 'Calibri',
                            hAnsi: 'Calibri',
                            cs: REPORT_FONT,
                          },
                        }),
                      ],
                    }),
                  ],
                })
            ),
          })
      );

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [headerRow, ...bodyRows],
        })
      );
      children.push(new Paragraph({ spacing: { after: 140 }, children: [] }));
    }
  }

  const doc = new Document({
    creator: report.preparedBy || 'Master All-in-One Toolkit',
    title: report.title,
    description: report.subtitle || 'Master All-in-One Toolkit Client Report',
    sections: [{ children }],
  });

  return Packer.toBlob(doc);
}

const BENGALI_SCRIPT_REGEX = /[\u0980-\u09FF]/;
const BENGALI_RUN_REGEX = /[\u0980-\u09FF]+(?:\s+[\u0980-\u09FF]+)*/g;

export interface PdfBuildResult {
  blob: Blob;
  pageCount: number;
  containsBangla: boolean;
  banglaWarning?: string;
}

export const PDF_BANGLA_FONT_WARNING_EN =
  'This report contains Bangla script. Client-side PDF fonts cannot shape Bangla conjuncts accurately, so Bangla spans were replaced with [Bangla]. Export as DOCX, TXT, or CSV (UTF-8) for full Bangla fidelity.';

export const PDF_BANGLA_FONT_WARNING_BN =
  'এই রিপোর্টে বাংলা লেখা আছে। ক্লায়েন্ট-সাইড PDF ফন্ট বাংলা যুক্তাক্ষর সঠিকভাবে রেন্ডার করতে পারে না, তাই বাংলা অংশগুলো [Bangla] হিসেবে দেখানো হয়েছে। পূর্ণ বাংলা টেক্সটের জন্য DOCX, TXT অথবা CSV (UTF-8) এক্সপোর্ট করুন।';

export function hasBengaliScript(text: string): boolean {
  return BENGALI_SCRIPT_REGEX.test(text);
}

export function reportContainsBengali(report: StructuredReport): boolean {
  const fields: string[] = [
    report.title,
    report.subtitle ?? '',
    report.clientName ?? '',
    report.preparedBy ?? '',
    report.executiveSummary ?? '',
  ];
  for (const s of report.sections) {
    fields.push(s.heading, s.body ?? '');
    if (s.bullets) fields.push(...s.bullets);
    if (s.table) {
      fields.push(...s.table.headers);
      for (const r of s.table.rows) fields.push(...r);
    }
  }
  return fields.some((f) => hasBengaliScript(f));
}

function sanitizePdfText(raw: string): string {
  return raw
    .replace(BENGALI_RUN_REGEX, '[Bangla]')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7/g, '|')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00F7/g, '/')
    .replace(/\u2022/g, '-')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
}

/**
 * Generates a real multi-page vector PDF via jsPDF + jspdf-autotable.
 * Works identically in Vite browser bundles and Node.js test environments.
 */
export async function buildPdfBlob(report: StructuredReport): Promise<PdfBuildResult> {
  const containsBangla = reportContainsBengali(report);
  const banglaWarning = containsBangla
    ? report.locale === 'bn'
      ? PDF_BANGLA_FONT_WARNING_BN
      : PDF_BANGLA_FONT_WARNING_EN
    : undefined;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 42;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 48;
  let y = 46;

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      doc.addPage();
      y = 46;
    }
  };

  // Optional honest notice when Bangla script cannot be shaped by standard PDF fonts
  if (containsBangla) {
    const noticeText =
      'Notice: This report contains Bangla script. Standard client-side PDF fonts cannot shape Bangla conjuncts accurately, so Bangla spans are marked [Bangla]. For full Bangla typography, export as DOCX, TXT, or CSV (UTF-8).';
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const wrappedNotice = doc.splitTextToSize(noticeText, contentWidth - 18) as string[];
    const boxHeight = wrappedNotice.length * 12 + 14;
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(253, 230, 138);
    doc.roundedRect(marginX, y, contentWidth, boxHeight, 4, 4, 'FD');
    doc.setTextColor(146, 64, 14);
    doc.text(wrappedNotice, marginX + 9, y + 15);
    y += boxHeight + 16;
  }

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(sanitizePdfText(report.title || 'Report'), contentWidth) as string[];
  ensureSpace(titleLines.length * 22 + 12);
  doc.text(titleLines, marginX, y);
  y += titleLines.length * 22 + 4;

  // Subtitle
  if (report.subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(71, 85, 105);
    const subLines = doc.splitTextToSize(sanitizePdfText(report.subtitle), contentWidth) as string[];
    ensureSpace(subLines.length * 15 + 8);
    doc.text(subLines, marginX, y);
    y += subLines.length * 15 + 4;
  }

  // Metadata bar
  const metaParts = [
    report.clientName ? `Client: ${sanitizePdfText(report.clientName)}` : null,
    report.preparedBy ? `Prepared by: ${sanitizePdfText(report.preparedBy)}` : null,
    `Date: ${sanitizePdfText(report.generatedAt ?? new Date().toISOString().slice(0, 10))}`,
  ].filter(Boolean) as string[];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  const metaLines = doc.splitTextToSize(metaParts.join('  |  '), contentWidth) as string[];
  ensureSpace(metaLines.length * 13 + 12);
  doc.text(metaLines, marginX, y);
  y += metaLines.length * 13 + 6;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.75);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 18;

  // Executive Summary
  if (report.executiveSummary) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(29, 78, 216);
    ensureSpace(32);
    doc.text('Executive Summary', marginX, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    const summaryLines = doc.splitTextToSize(
      sanitizePdfText(report.executiveSummary),
      contentWidth
    ) as string[];
    for (const line of summaryLines) {
      ensureSpace(14);
      doc.text(line, marginX, y);
      y += 14;
    }
    y += 12;
  }

  // Sections
  for (const section of report.sections) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    const headingLines = doc.splitTextToSize(
      sanitizePdfText(section.heading || 'Section'),
      contentWidth
    ) as string[];
    ensureSpace(headingLines.length * 16 + 18);
    doc.text(headingLines, marginX, y);
    y += headingLines.length * 16 + 4;

    if (section.body) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(51, 65, 85);
      const bodyLines = doc.splitTextToSize(sanitizePdfText(section.body), contentWidth) as string[];
      for (const line of bodyLines) {
        ensureSpace(14);
        doc.text(line, marginX, y);
        y += 14;
      }
      y += 6;
    }

    if (section.bullets?.length) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      for (const bullet of section.bullets) {
        const bLines = doc.splitTextToSize(
          `- ${sanitizePdfText(bullet)}`,
          contentWidth - 10
        ) as string[];
        for (const line of bLines) {
          ensureSpace(13);
          doc.text(line, marginX + 6, y);
          y += 13;
        }
        y += 2;
      }
      y += 6;
    }

    if (section.table && section.table.headers.length > 0) {
      ensureSpace(44);
      autoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX, top: 46, bottom: 48 },
        head: [section.table.headers.map((h) => sanitizePdfText(String(h)))],
        body: section.table.rows.map((row) =>
          section.table!.headers.map((_h, idx) => sanitizePdfText(String(row[idx] ?? '')))
        ),
        styles: {
          font: 'helvetica',
          fontSize: 8.5,
          cellPadding: 5,
          textColor: [51, 65, 85],
          lineColor: [226, 232, 240],
          lineWidth: 0.5,
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: [241, 245, 249],
          textColor: [15, 23, 42],
          fontStyle: 'bold',
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
      });
      const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY;
      y = (typeof finalY === 'number' ? finalY : y) + 18;
    } else {
      y += 8;
    }
  }

  // Footer with page numbers on every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('Master All-in-One Toolkit', marginX, pageHeight - 24);
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - marginX, pageHeight - 24, {
      align: 'right',
    });
  }

  const arrayBuffer = doc.output('arraybuffer');
  const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
  return { blob, pageCount, containsBangla, banglaWarning };
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(filename: string, csvContent: string): void {
  // Include UTF-8 BOM so Bangla Unicode text opens properly in Microsoft Excel
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerBlobDownload(blob, filename.endsWith('.json') ? filename : `${filename}.json`);
}

export function downloadTxt(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  triggerBlobDownload(blob, filename.endsWith('.txt') ? filename : `${filename}.txt`);
}

export async function downloadDocx(filename: string, report: StructuredReport): Promise<void> {
  const blob = await buildDocxBlob(report);
  triggerBlobDownload(blob, filename.endsWith('.docx') ? filename : `${filename}.docx`);
}

export async function downloadPdf(
  filename: string,
  report: StructuredReport
): Promise<Omit<PdfBuildResult, 'blob'>> {
  const { blob, pageCount, containsBangla, banglaWarning } = await buildPdfBlob(report);
  const safeBase = slugifyFilename(filename.replace(/\.pdf$/i, ''), 'report');
  triggerBlobDownload(blob, `${safeBase}.pdf`);
  return { pageCount, containsBangla, banglaWarning };
}
