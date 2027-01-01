import { useMemo } from 'react';
import { Check, X } from 'lucide-react';
import {
  mapCsvRowsToTransactions,
  type ParsedCsvTable,
} from '../../utils/finance/financeCsvParser';
import {
  FINANCE_CATEGORY_LABELS,
  type CsvAmountMode,
  type CsvColumnMapping,
  type CsvDateFormat,
  type FinanceCategoryRule,
  type FinanceTransaction,
} from '../../utils/finance/financeLedgerTypes';
import { formatMinorUnits, type FinanceCurrencyCode } from '../../utils/finance/financeTypes';

interface FinanceCsvMapperCardProps {
  table: ParsedCsvTable;
  mapping: CsvColumnMapping;
  currency: FinanceCurrencyCode;
  rules: readonly FinanceCategoryRule[];
  onMappingChange: (next: CsvColumnMapping) => void;
  onConfirmImport: (transactions: FinanceTransaction[], skippedRows: number) => void;
  onCancel: () => void;
}

export function FinanceCsvMapperCard({
  table,
  mapping,
  currency,
  rules,
  onMappingChange,
  onConfirmImport,
  onCancel,
}: FinanceCsvMapperCardProps) {
  const preview = useMemo(
    () => mapCsvRowsToTransactions(table.rows, mapping, currency, rules),
    [table.rows, mapping, currency, rules]
  );

  const previewRows = preview.transactions.slice(0, 5);
  const transferCount = preview.transactions.filter((t) => t.isTransfer).length;

  return (
    <div className="rounded-xl border border-brand-accent/40 bg-surface-panel p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-ink-primary">
            Smart CSV Column Mapper
          </h3>
          <p className="text-[11px] text-ink-muted">
            {table.rows.length} rows detected · {preview.transactions.length} valid ·{' '}
            {preview.skippedRows} skipped · {transferCount} transfers flagged
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2.5 py-1.5 text-xs text-ink-secondary hover:bg-surface-elevated cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            Cancel
          </button>
          <button
            type="button"
            disabled={preview.transactions.length === 0}
            onClick={() => onConfirmImport(preview.transactions, preview.skippedRows)}
            className="inline-flex items-center gap-1 rounded-lg bg-brand-accent px-3 py-1.5 text-xs font-semibold text-surface-canvas hover:opacity-90 disabled:opacity-40 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            Import {preview.transactions.length} Rows
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <label className="space-y-1">
          <span className="text-ink-muted block">Date Column</span>
          <select
            value={mapping.dateCol}
            onChange={(e) => onMappingChange({ ...mapping, dateCol: Number(e.target.value) })}
            className="w-full rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-ink-primary"
          >
            {table.headers.map((h, i) => (
              <option key={`date-${h}-${i}`} value={i}>
                {h || `Column ${i + 1}`}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-ink-muted block">Description Column</span>
          <select
            value={mapping.descriptionCol}
            onChange={(e) =>
              onMappingChange({ ...mapping, descriptionCol: Number(e.target.value) })
            }
            className="w-full rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-ink-primary"
          >
            {table.headers.map((h, i) => (
              <option key={`desc-${h}-${i}`} value={i}>
                {h || `Column ${i + 1}`}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-ink-muted block">Amount Mode</span>
          <select
            value={mapping.amountMode}
            onChange={(e) =>
              onMappingChange({ ...mapping, amountMode: e.target.value as CsvAmountMode })
            }
            className="w-full rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-ink-primary"
          >
            <option value="signed">Single Signed Column</option>
            <option value="split">Separate Debit / Credit</option>
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-ink-muted block">Date Format</span>
          <select
            value={mapping.dateFormat}
            onChange={(e) =>
              onMappingChange({ ...mapping, dateFormat: e.target.value as CsvDateFormat })
            }
            className="w-full rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-ink-primary"
          >
            <option value="auto">Auto Detect</option>
            <option value="ymd">YYYY-MM-DD</option>
            <option value="mdy">MM/DD/YYYY</option>
            <option value="dmy">DD/MM/YYYY</option>
          </select>
        </label>

        {mapping.amountMode === 'signed' ? (
          <label className="space-y-1">
            <span className="text-ink-muted block">Amount Column</span>
            <select
              value={mapping.amountCol ?? 0}
              onChange={(e) => onMappingChange({ ...mapping, amountCol: Number(e.target.value) })}
              className="w-full rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-ink-primary"
            >
              {table.headers.map((h, i) => (
                <option key={`amt-${h}-${i}`} value={i}>
                  {h || `Column ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <>
            <label className="space-y-1">
              <span className="text-ink-muted block">Debit Column (Outflow)</span>
              <select
                value={mapping.debitCol ?? 0}
                onChange={(e) => onMappingChange({ ...mapping, debitCol: Number(e.target.value) })}
                className="w-full rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-ink-primary"
              >
                {table.headers.map((h, i) => (
                  <option key={`deb-${h}-${i}`} value={i}>
                    {h || `Column ${i + 1}`}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-ink-muted block">Credit Column (Inflow)</span>
              <select
                value={mapping.creditCol ?? 0}
                onChange={(e) =>
                  onMappingChange({ ...mapping, creditCol: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-ink-primary"
              >
                {table.headers.map((h, i) => (
                  <option key={`cred-${h}-${i}`} value={i}>
                    {h || `Column ${i + 1}`}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}

        <label className="space-y-1">
          <span className="text-ink-muted block">Account Label</span>
          <input
            type="text"
            value={mapping.accountLabel}
            onChange={(e) => onMappingChange({ ...mapping, accountLabel: e.target.value })}
            placeholder="Primary Checking"
            className="w-full rounded-lg border border-subtle bg-surface-canvas px-2.5 py-1.5 text-ink-primary"
          />
        </label>

        <label className="flex items-center gap-2 pt-5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={mapping.invertSign}
            onChange={(e) => onMappingChange({ ...mapping, invertSign: e.target.checked })}
            className="rounded border-subtle"
          />
          <span className="text-ink-secondary">Invert Sign (+ ↔ −)</span>
        </label>
      </div>

      {previewRows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-subtle">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-surface-elevated text-ink-muted">
              <tr>
                <th className="px-2.5 py-1.5 font-medium">Date</th>
                <th className="px-2.5 py-1.5 font-medium">Description</th>
                <th className="px-2.5 py-1.5 font-medium">Category</th>
                <th className="px-2.5 py-1.5 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {previewRows.map((tx) => (
                <tr key={tx.id} className="bg-surface-canvas/50">
                  <td className="px-2.5 py-1.5 font-mono text-ink-muted whitespace-nowrap">
                    {tx.dateIso}
                  </td>
                  <td className="px-2.5 py-1.5 text-ink-primary max-w-xs truncate">
                    {tx.description}
                    {tx.isTransfer && (
                      <span className="ml-1.5 rounded px-1 py-0.5 text-[11px] bg-brand-accent/15 text-brand-accent">
                        Transfer
                      </span>
                    )}
                  </td>
                  <td className="px-2.5 py-1.5 text-ink-secondary">
                    {FINANCE_CATEGORY_LABELS[tx.category]}
                  </td>
                  <td
                    className={`px-2.5 py-1.5 font-mono text-right whitespace-nowrap ${
                      tx.amountMinor >= 0 ? 'text-emerald-400' : 'text-ink-primary'
                    }`}
                  >
                    {formatMinorUnits(tx.amountMinor, currency, { signed: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
