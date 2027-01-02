import { getCurrencyMeta, type FinanceCurrencyCode } from './financeTypes.ts';
import type {
  CsvColumnMapping,
  CsvDateFormat,
  FinanceCategoryRule,
  FinanceTransaction,
  FinanceTransactionCategory,
} from './financeLedgerTypes.ts';

export const DEFAULT_CATEGORY_RULES: readonly FinanceCategoryRule[] = [
  { id: 'rule-gaji', pattern: 'gaji', category: 'income' }, { id: 'rule-tunjangan', pattern: 'tunjangan', category: 'income' },
  { id: 'rule-payroll', pattern: 'payroll', category: 'income' }, { id: 'rule-salary', pattern: 'salary', category: 'income' },
  { id: 'rule-kos', pattern: 'kos', category: 'housing' }, { id: 'rule-kontrakan', pattern: 'kontrakan', category: 'housing' },
  { id: 'rule-kpr', pattern: 'kpr', category: 'housing' }, { id: 'rule-sewa', pattern: 'sewa', category: 'housing' },
  { id: 'rule-rent', pattern: 'rent', category: 'housing' }, { id: 'rule-pln', pattern: 'pln', category: 'utilities' },
  { id: 'rule-listrik', pattern: 'listrik', category: 'utilities' }, { id: 'rule-pdam', pattern: 'pdam', category: 'utilities' },
  { id: 'rule-indihome', pattern: 'indihome', category: 'utilities' }, { id: 'rule-biznet', pattern: 'biznet', category: 'utilities' },
  { id: 'rule-telkomsel', pattern: 'telkomsel', category: 'utilities' }, { id: 'rule-gofood', pattern: 'gofood', category: 'food' },
  { id: 'rule-grabfood', pattern: 'grabfood', category: 'food' }, { id: 'rule-indomaret', pattern: 'indomaret', category: 'food' },
  { id: 'rule-alfamart', pattern: 'alfamart', category: 'food' }, { id: 'rule-superindo', pattern: 'superindo', category: 'food' },
  { id: 'rule-warteg', pattern: 'warteg', category: 'food' }, { id: 'rule-kopi', pattern: 'kopi', category: 'food' },
  { id: 'rule-gojek', pattern: 'gojek', category: 'transport' }, { id: 'rule-grab', pattern: 'grab', category: 'transport' },
  { id: 'rule-pertamina', pattern: 'pertamina', category: 'transport' }, { id: 'rule-spbu', pattern: 'spbu', category: 'transport' },
  { id: 'rule-mrt', pattern: 'mrt', category: 'transport' }, { id: 'rule-krl', pattern: 'krl', category: 'transport' },
  { id: 'rule-tol', pattern: 'tol', category: 'transport' }, { id: 'rule-transjakarta', pattern: 'transjakarta', category: 'transport' },
  { id: 'rule-kartu-kredit', pattern: 'kartu kredit', category: 'debt_payment' }, { id: 'rule-cicilan', pattern: 'cicilan', category: 'debt_payment' },
  { id: 'rule-kredivo', pattern: 'kredivo', category: 'debt_payment' }, { id: 'rule-paylater', pattern: 'paylater', category: 'debt_payment' },
  { id: 'rule-bibit', pattern: 'bibit', category: 'savings_invest' }, { id: 'rule-bareksa', pattern: 'bareksa', category: 'savings_invest' },
  { id: 'rule-sbn', pattern: 'sbn', category: 'savings_invest' }, { id: 'rule-rdpu', pattern: 'rdpu', category: 'savings_invest' },
  { id: 'rule-deposito', pattern: 'deposito', category: 'savings_invest' }, { id: 'rule-saham', pattern: 'saham', category: 'savings_invest' },
  { id: 'rule-bpjs', pattern: 'bpjs', category: 'healthcare' }, { id: 'rule-halodoc', pattern: 'halodoc', category: 'healthcare' },
  { id: 'rule-apotek', pattern: 'apotek', category: 'healthcare' }, { id: 'rule-klinik', pattern: 'klinik', category: 'healthcare' },
  { id: 'rule-bi-fast', pattern: 'bi-fast', category: 'transfer' }, { id: 'rule-trf', pattern: 'trf', category: 'transfer' },
  { id: 'rule-flip', pattern: 'flip', category: 'transfer' }, { id: 'rule-transfer', pattern: 'transfer', category: 'transfer' },
  { id: 'rule-netflix', pattern: 'netflix', category: 'entertainment' }, { id: 'rule-spotify', pattern: 'spotify', category: 'entertainment' }, { id: 'rule-youtube', pattern: 'youtube', category: 'entertainment' },
  { id: 'rule-steam', pattern: 'steam', category: 'entertainment' }, { id: 'rule-playstation', pattern: 'playstation', category: 'entertainment' }, { id: 'rule-cinema', pattern: 'cinema', category: 'entertainment' },
  { id: 'rule-xxi', pattern: 'xxi', category: 'entertainment' }, { id: 'rule-cgv', pattern: 'cgv', category: 'entertainment' }, { id: 'rule-concert', pattern: 'concert', category: 'entertainment' },
  { id: 'rule-gramedia', pattern: 'gramedia', category: 'entertainment' }, { id: 'rule-kindle', pattern: 'kindle', category: 'entertainment' }, { id: 'rule-hobby', pattern: 'hobby', category: 'entertainment' },
  { id: 'rule-zakat', pattern: 'zakat', category: 'giving' }, { id: 'rule-sedekah', pattern: 'sedekah', category: 'giving' }, { id: 'rule-infaq', pattern: 'infaq', category: 'giving' },
  { id: 'rule-donasi', pattern: 'donasi', category: 'giving' }, { id: 'rule-kitabisa', pattern: 'kitabisa', category: 'giving' }, { id: 'rule-baznas', pattern: 'baznas', category: 'giving' },
  { id: 'rule-charity', pattern: 'charity', category: 'giving' }, { id: 'rule-donation', pattern: 'donation', category: 'giving' }, { id: 'rule-gift', pattern: 'gift', category: 'giving' },
  { id: 'rule-kado', pattern: 'kado', category: 'giving' }, { id: 'rule-hadiah', pattern: 'hadiah', category: 'giving' }, { id: 'rule-orang-tua', pattern: 'orang tua', category: 'giving' }, { id: 'rule-tip', pattern: 'tip', category: 'giving' },
];

export interface ParsedCsvTable {
  delimiter: ',' | ';' | '\t';
  headers: string[];
  rows: string[][];
}

function detectDelimiter(sample: string): ',' | ';' | '\t' {
  const firstLine = sample.split(/\r?\n/, 1)[0] ?? '';
  let commas = 0;
  let semis = 0;
  let tabs = 0;
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i += 1) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ',') commas += 1;
      else if (ch === ';') semis += 1;
      else if (ch === '\t') tabs += 1;
    }
  }
  if (tabs >= semis && tabs > commas) return '\t';
  if (semis > commas) return ';';
  return ',';
}

/**
 * RFC-4180 compliant CSV parser handling quoted fields, escaped quotes (""),
 * embedded commas/newlines, CRLF/LF, and auto-detected delimiters (`,`, `;`, `\t`).
 */
export function parseCsvTable(rawCsv: string): ParsedCsvTable {
  const cleaned = rawCsv.replace(/^\uFEFF/, '');
  const delimiter = detectDelimiter(cleaned);
  const allRows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) allRows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) allRows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((c) => c.length > 0)) allRows.push(row);

  if (allRows.length === 0) {
    return { delimiter, headers: [], rows: [] };
  }
  return {
    delimiter,
    headers: allRows[0],
    rows: allRows.slice(1),
  };
}

export function autoDetectCsvMapping(
  headers: readonly string[],
  _sampleRows: readonly (readonly string[])[] = []
): CsvColumnMapping {
  const norm = headers.map((h) => h.trim().toLowerCase());
  const findCol = (patterns: readonly string[]) =>
    norm.findIndex((h) => patterns.some((p) => h.includes(p)));

  const dateCol = Math.max(0, findCol(['date', 'posted', 'timestamp', 'time']));
  const descriptionCol = Math.max(
    0,
    findCol(['description', 'merchant', 'memo', 'payee', 'name', 'detail', 'narration'])
  );
  const debitCol = findCol(['debit', 'withdrawal', 'outflow', 'charge']);
  const creditCol = findCol(['credit', 'deposit', 'inflow']);
  const amountCol = findCol(['amount', 'total', 'value', 'sum']);

  if (debitCol >= 0 && creditCol >= 0) {
    return {
      dateCol,
      descriptionCol: descriptionCol === dateCol && headers.length > 1 ? 1 : descriptionCol,
      amountMode: 'split',
      debitCol,
      creditCol,
      invertSign: false,
      dateFormat: 'auto',
      accountLabel: 'Primary Checking',
    };
  }

  return {
    dateCol,
    descriptionCol: descriptionCol === dateCol && headers.length > 1 ? 1 : descriptionCol,
    amountMode: 'signed',
    amountCol: amountCol >= 0 ? amountCol : Math.min(2, Math.max(0, headers.length - 1)),
    invertSign: false,
    dateFormat: 'auto',
    accountLabel: 'Primary Checking',
  };
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function buildUtcDateResult(year: number, month: number, day: number): {
  dateIso: string;
  timestampMs: number;
} | null {
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const ts = Date.UTC(year, month - 1, day);
  const d = new Date(ts);
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return { dateIso: `${year}-${mm}-${dd}`, timestampMs: ts };
}

/**
 * Parses YYYY-MM-DD, YYYY/MM/DD, MM/DD/YYYY, DD/MM/YYYY, or DD-Mon-YYYY into UTC epoch ms.
 */
export function parseFlexibleDate(
  raw: string,
  format: CsvDateFormat = 'auto'
): { dateIso: string; timestampMs: number } | null {
  const s = raw.trim();
  if (!s) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const ymdMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (ymdMatch) {
    return buildUtcDateResult(
      Number(ymdMatch[1]),
      Number(ymdMatch[2]),
      Number(ymdMatch[3])
    );
  }

  // DD-Mon-YYYY (e.g. 14-Jan-2026 or 14 Jan 2026)
  const monMatch = s.match(/^(\d{1,2})[-\s]([A-Za-z]{3,})[-\s](\d{4})$/);
  if (monMatch) {
    const mon = MONTH_MAP[monMatch[2].slice(0, 3).toLowerCase()];
    if (!mon) return null;
    return buildUtcDateResult(Number(monMatch[3]), mon, Number(monMatch[1]));
  }

  // MM/DD/YYYY or DD/MM/YYYY
  const slashMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);
    if (format === 'dmy') return buildUtcDateResult(year, b, a);
    if (format === 'mdy') return buildUtcDateResult(year, a, b);
    // auto: if first > 12 it must be DMY, else default MDY
    if (a > 12 && b <= 12) return buildUtcDateResult(year, b, a);
    return buildUtcDateResult(year, a, b);
  }

  return null;
}

/**
 * Parses currency strings including accounting negatives `(45.00)`,
 * US `$1,234.56`, European `-1.234,56`, and IDR `Rp 250.000` into exact integer minor units.
 */
export function parseFlexibleAmountMinor(
  raw: string,
  currency: FinanceCurrencyCode
): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let negative = false;
  let cleaned = trimmed;

  // Accounting parentheses: (45.00) -> -45.00
  if (cleaned.startsWith('(') && cleaned.endsWith(')')) {
    negative = true;
    cleaned = cleaned.slice(1, -1).trim();
  }
  if (cleaned.startsWith('-')) {
    negative = true;
    cleaned = cleaned.slice(1).trim();
  } else if (cleaned.startsWith('+')) {
    cleaned = cleaned.slice(1).trim();
  }

  // Strip currency codes, symbols, and whitespace
  cleaned = cleaned.replace(/[A-Za-z$€£¥\s]/g, '');
  if (!cleaned) return null;

  const { decimals } = getCurrencyMeta(currency);
  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');
  let normalized = cleaned;

  if (lastDot >= 0 && lastComma >= 0) {
    if (lastComma > lastDot) {
      // European: 1.234,56
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // US/UK: 1,234.56
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastComma >= 0) {
    const afterComma = cleaned.slice(lastComma + 1);
    if (afterComma.length <= 2 && decimals > 0) {
      normalized = cleaned.replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastDot >= 0) {
    const afterDot = cleaned.slice(lastDot + 1);
    if (decimals === 0 && afterDot.length === 3) {
      // IDR thousands dot: 250.000
      normalized = cleaned.replace(/\./g, '');
    } else if (afterDot.length === 3 && cleaned.split('.').length > 2) {
      normalized = cleaned.replace(/\./g, '');
    }
  }

  const num = Number.parseFloat(normalized);
  if (!Number.isFinite(num)) return null;
  const factor = decimals === 0 ? 1 : 100;
  const minor = Math.round(num * factor);
  return negative ? -Math.abs(minor) : minor;
}

/**
 * Deterministic 64-bit-ish FNV-1a hex hash for idempotent transaction deduplication.
 */
export function computeTransactionId(
  dateIso: string,
  amountMinor: number,
  description: string,
  accountLabel: string
): string {
  const normalizedDesc = description.trim().toLowerCase().replace(/\s+/g, ' ');
  const key = `${dateIso}|${Math.round(amountMinor)}|${normalizedDesc}|${accountLabel.trim().toLowerCase()}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < key.length; i += 1) {
    const code = key.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `tx-${part1}${part2}`;
}

export function categorizeDescription(
  description: string,
  amountMinor: number,
  rules: readonly FinanceCategoryRule[] = DEFAULT_CATEGORY_RULES
): FinanceTransactionCategory {
  const lower = description.toLowerCase();
  for (const rule of rules) {
    if (rule.pattern && lower.includes(rule.pattern.toLowerCase())) {
      return rule.category;
    }
  }
  if (amountMinor > 0) return 'income';
  return 'uncategorized';
}

/**
 * Detects matching -X and +X pairs within ±windowDays and flags them as internal transfers
 * so they never double-count income or expenses.
 */
export function detectInternalTransfers(
  transactions: readonly FinanceTransaction[],
  windowDays = 3
): FinanceTransaction[] {
  const result = transactions.map((t) => ({ ...t }));
  const windowMs = Math.max(0, windowDays) * 86_400_000;
  const used = new Set<string>();

  for (let i = 0; i < result.length; i += 1) {
    const a = result[i];
    if (used.has(a.id) || a.amountMinor === 0) continue;
    for (let j = i + 1; j < result.length; j += 1) {
      const b = result[j];
      if (used.has(b.id) || b.amountMinor === 0) continue;
      if (a.amountMinor + b.amountMinor !== 0) continue;
      if (Math.abs(a.timestampMs - b.timestampMs) > windowMs) continue;

      const pairId = `xfer-${a.id.slice(3, 9)}-${b.id.slice(3, 9)}`;
      a.isTransfer = true;
      a.category = 'transfer';
      a.transferPairId = pairId;
      b.isTransfer = true;
      b.category = 'transfer';
      b.transferPairId = pairId;
      used.add(a.id);
      used.add(b.id);
      break;
    }
  }

  return result;
}

export function mapCsvRowsToTransactions(
  rows: readonly (readonly string[])[],
  mapping: CsvColumnMapping,
  currency: FinanceCurrencyCode,
  rules: readonly FinanceCategoryRule[] = DEFAULT_CATEGORY_RULES
): { transactions: FinanceTransaction[]; skippedRows: number } {
  const parsed: FinanceTransaction[] = [];
  let skippedRows = 0;

  for (const row of rows) {
    const rawDate = row[mapping.dateCol] ?? '';
    const dateInfo = parseFlexibleDate(rawDate, mapping.dateFormat);
    if (!dateInfo) {
      skippedRows += 1;
      continue;
    }

    const description = (row[mapping.descriptionCol] ?? '').trim() || 'Transaction';
    let amountMinor: number | null = null;

    if (mapping.amountMode === 'split') {
      const debitRaw = mapping.debitCol !== undefined ? (row[mapping.debitCol] ?? '') : '';
      const creditRaw = mapping.creditCol !== undefined ? (row[mapping.creditCol] ?? '') : '';
      const debit = parseFlexibleAmountMinor(debitRaw, currency) ?? 0;
      const credit = parseFlexibleAmountMinor(creditRaw, currency) ?? 0;
      if (debit === 0 && credit === 0) {
        skippedRows += 1;
        continue;
      }
      amountMinor = Math.abs(credit) - Math.abs(debit);
    } else {
      const rawAmount = mapping.amountCol !== undefined ? (row[mapping.amountCol] ?? '') : '';
      amountMinor = parseFlexibleAmountMinor(rawAmount, currency);
      if (amountMinor === null) {
        skippedRows += 1;
        continue;
      }
    }

    if (mapping.invertSign) amountMinor = -amountMinor;
    const category = categorizeDescription(description, amountMinor, rules);
    const id = computeTransactionId(
      dateInfo.dateIso,
      amountMinor,
      description,
      mapping.accountLabel
    );

    parsed.push({
      id,
      dateIso: dateInfo.dateIso,
      timestampMs: dateInfo.timestampMs,
      description,
      amountMinor,
      category,
      isTransfer: category === 'transfer',
      accountLabel: mapping.accountLabel || 'Main',
    });
  }

  return {
    transactions: detectInternalTransfers(parsed),
    skippedRows,
  };
}

/**
 * Generates a realistic 4-month sample Indonesian bank statement CSV in Rupiah (IDR)
 * including an internal transfer pair for testing transfer detection & dedupe.
 */
export function createSampleBankCsv(_currency: FinanceCurrencyCode = 'IDR'): string {
  return [
    'Date,Description,Amount',
    '2026-01-02,"GAJI BULANAN PT NUSANTARA",15000000',
    '2026-01-03,"KOST / KPR BULANAN",-4500000',
    '2026-01-05,"PLN LISTRIK & INDIHOME",-650000',
    '2026-01-07,"SUPERINDO GROCERY",-1200000',
    '2026-01-10,"TRANSFER TABUNGAN DANA DARURAT",-3000000',
    '2026-01-11,"TRANSFER MASUK DARI REKENING UTAMA",3000000',
    '2026-01-14,"GOFOOD & KOPI KENANGAN",-285000',
    '2026-01-18,"PERTAMINA SPBU & KRL",-420000',
    '2026-01-22,"BI-FAST TRANSFER KARTU KREDIT",-900000',
    '2026-01-26,"BIBIT RDPU / SBN",-2000000',
    '2026-02-02,"GAJI BULANAN PT NUSANTARA",15000000',
    '2026-02-03,"KOST / KPR BULANAN",-4500000',
    '2026-02-06,"PLN LISTRIK & INDIHOME",-680000',
    '2026-02-09,"INDOMARET & SUPERINDO",-1350000',
    '2026-02-15,"GOJEK & MRT JAKARTA",-310000',
    '2026-02-20,"BPJS & APOTEK K24",-240000',
    '2026-02-22,"BI-FAST TRANSFER KARTU KREDIT",-900000',
    '2026-03-02,"GAJI BULANAN PT NUSANTARA",15000000',
    '2026-03-03,"KOST / KPR BULANAN",-4500000',
    '2026-03-05,"PLN LISTRIK & INDIHOME",-640000',
    '2026-03-11,"SUPERINDO & ALFAMART",-1180000',
    '2026-03-16,"GRABFOOD MAKAN MALAM",-265000',
    '2026-03-22,"BI-FAST TRANSFER KARTU KREDIT",-900000',
    '2026-04-02,"GAJI BULANAN PT NUSANTARA",15000000',
    '2026-04-03,"KOST / KPR BULANAN",-4500000',
    '2026-04-06,"PLN LISTRIK & INDIHOME",-660000',
    '2026-04-12,"SUPERINDO GROCERY",-1290000',
    '2026-04-19,"PERTAMINA SPBU & TOL",-380000',
    '2026-04-22,"BI-FAST TRANSFER KARTU KREDIT",-900000',
  ].join('\n');
}
