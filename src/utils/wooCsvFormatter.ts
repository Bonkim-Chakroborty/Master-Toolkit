export type WooProductType = 'simple' | 'variable' | 'virtual' | 'downloadable';

export interface WooProductRow {
  id: string;
  sku: string;
  name: string;
  type: WooProductType;
  regularPrice: string;
  salePrice: string;
  categories: string;
  stock: string;
  published: '1' | '0';
  shortDescription: string;
}

export interface WooValidationIssue {
  rowIndex: number;
  sku: string;
  field: string;
  message: string;
}

export const WOO_CSV_HEADERS = [
  'Type',
  'SKU',
  'Name',
  'Published',
  'Short description',
  'Regular price',
  'Sale price',
  'Categories',
  'In stock?',
  'Stock',
] as const;

/**
 * Neutralizes leading formula characters (=, +, -, @, tab, CR) so exported CSVs
 * cannot trigger spreadsheet formula execution in Excel / Google Sheets.
 */
export function sanitizeCsvCell(raw: string): string {
  const str = String(raw ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = safe.replaceAll('"', '""');
  return `"${escaped}"`;
}

export function validateWooProducts(rows: readonly WooProductRow[]): WooValidationIssue[] {
  const issues: WooValidationIssue[] = [];
  const seenSkus = new Set<string>();

  rows.forEach((row, idx) => {
    const sku = row.sku.trim();
    const name = row.name.trim();
    const regNum = Number(row.regularPrice);
    const saleNum = row.salePrice.trim() ? Number(row.salePrice) : null;

    if (!name) {
      issues.push({
        rowIndex: idx + 1,
        sku,
        field: 'Name',
        message: 'Product name is required.',
      });
    }

    if (sku) {
      const normalized = sku.toLowerCase();
      if (seenSkus.has(normalized)) {
        issues.push({
          rowIndex: idx + 1,
          sku,
          field: 'SKU',
          message: `Duplicate SKU "${sku}".`,
        });
      }
      seenSkus.add(normalized);
    }

    if (row.type !== 'variable') {
      if (!row.regularPrice.trim() || !Number.isFinite(regNum) || regNum < 0) {
        issues.push({
          rowIndex: idx + 1,
          sku,
          field: 'Regular price',
          message: 'Regular price must be a non-negative number.',
        });
      }
    }

    if (saleNum !== null) {
      if (!Number.isFinite(saleNum) || saleNum < 0) {
        issues.push({
          rowIndex: idx + 1,
          sku,
          field: 'Sale price',
          message: 'Sale price must be a non-negative number.',
        });
      } else if (Number.isFinite(regNum) && saleNum >= regNum) {
        issues.push({
          rowIndex: idx + 1,
          sku,
          field: 'Sale price',
          message: 'Sale price must be lower than regular price.',
        });
      }
    }

    if (row.stock.trim()) {
      const stockNum = Number(row.stock);
      if (!Number.isInteger(stockNum) || stockNum < 0) {
        issues.push({
          rowIndex: idx + 1,
          sku,
          field: 'Stock',
          message: 'Stock quantity must be a whole non-negative integer.',
        });
      }
    }
  });

  return issues;
}

export function formatWooProductsToCsv(rows: readonly WooProductRow[]): string {
  const headerLine = WOO_CSV_HEADERS.map((h) => sanitizeCsvCell(h)).join(',');
  const dataLines = rows.map((row) => {
    const stockTrim = row.stock.trim();
    const inStockFlag = stockTrim === '' ? '1' : Number(stockTrim) > 0 ? '1' : '0';
    return [
      row.type,
      row.sku.trim(),
      row.name.trim(),
      row.published,
      row.shortDescription.trim(),
      row.regularPrice.trim(),
      row.salePrice.trim(),
      row.categories.trim(),
      inStockFlag,
      stockTrim,
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });

  return [headerLine, ...dataLines].join('\r\n');
}

function parseCsvRecords(text: string): string[][] {
  const records: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;

  const clean = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(current);
      current = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && clean[i + 1] === '\n') i += 1;
      row.push(current);
      current = '';
      if (row.some((cell) => cell.trim().length > 0)) {
        records.push(row);
      }
      row = [];
    } else {
      current += ch;
    }
  }

  row.push(current);
  if (row.some((cell) => cell.trim().length > 0)) {
    records.push(row);
  }

  return records;
}

export function parseWooCsvText(text: string): WooProductRow[] {
  const records = parseCsvRecords(text);
  if (records.length < 2) return [];

  const headers = records[0].map((h) => h.trim().toLowerCase());
  const indexOf = (...aliases: string[]) =>
    headers.findIndex((h) => aliases.includes(h));

  const idxSku = indexOf('sku');
  const idxName = indexOf('name', 'title', 'product name');
  const idxType = indexOf('type');
  const idxReg = indexOf('regular price', 'regular_price', 'price');
  const idxSale = indexOf('sale price', 'sale_price');
  const idxCat = indexOf('categories', 'category');
  const idxStock = indexOf('stock', 'stock qty', 'quantity');
  const idxPub = indexOf('published');
  const idxDesc = indexOf('short description', 'short_description', 'description');

  const hasRecognizedHeader = [
    idxSku,
    idxName,
    idxType,
    idxReg,
    idxSale,
    idxCat,
    idxStock,
    idxPub,
    idxDesc,
  ].some((idx) => idx >= 0);

  if (!hasRecognizedHeader) return [];

  return records
    .slice(1)
    .filter((cols) => cols.some((cell) => cell.trim().length > 0))
    .map((cols, i) => {
      const get = (idx: number) => (idx >= 0 ? (cols[idx] ?? '').trim() : '');
      const rawType = get(idxType).toLowerCase();
      const type: WooProductType =
        rawType === 'variable' || rawType === 'virtual' || rawType === 'downloadable'
          ? rawType
          : 'simple';
      const rawPub = get(idxPub);
      const published: '1' | '0' = rawPub === '0' || rawPub.toLowerCase() === 'false' ? '0' : '1';

      return {
        id: `imported-${Date.now()}-${i}`,
        sku: get(idxSku),
        name: get(idxName),
        type,
        regularPrice: get(idxReg),
        salePrice: get(idxSale),
        categories: get(idxCat),
        stock: get(idxStock),
        published,
        shortDescription: get(idxDesc),
      };
    });
}
