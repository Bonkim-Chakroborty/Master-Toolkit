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
