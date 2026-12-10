import { memo } from 'react';
import type { MathProblem } from '../../types/course';
import { MathFormula } from './MathFormula';
import { MathInlineText } from './MathInlineText';

export function isPureMathTableCell(cell: string): boolean {
  const trimmed = cell.trim();
  if (!trimmed || /\s[a-z]{4,}\s/i.test(trimmed)) return false;
  return (
    /[\\∩∪∑∫λμσρΦωπ^_{}]/.test(trimmed) ||
    /^(P|E|Var|Cov|H|X|Y|x|y|h)\s*[([_]/.test(trimmed) ||
    /^(F_|f_|[a-zA-Z]\s*=)/.test(trimmed)
  );
}

export const MathProblemGivenData = memo(function MathProblemGivenData({
  problem,
}: {
  problem: MathProblem;
}) {
  return (
    <>
      {problem.givenBullets && problem.givenBullets.length > 0 && (
        <ul className="space-y-1.5 pl-4 list-disc text-xs text-[var(--text-secondary)] font-mono">
          {problem.givenBullets.map((line) => (
            <li key={line}>
              <MathInlineText text={line} />
            </li>
          ))}
        </ul>
      )}

      {problem.givenTable && (
        <div className="overflow-x-auto rounded-md border border-[var(--border-strong)] bg-[var(--surface-elevated)]">
          <div className="px-3 py-2 border-b border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-muted)]">
            {problem.givenTable.caption}
          </div>
          <table className="w-full text-left text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                {problem.givenTable.headers.map((h) => (
                  <th key={h} className="px-3 py-2 font-medium">
                    {isPureMathTableCell(h) ? <MathFormula expression={h} /> : <MathInlineText text={h} />}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-[var(--text-primary)]">
              {problem.givenTable.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2">
                      {isPureMathTableCell(cell) ? <MathFormula expression={cell} /> : <MathInlineText text={cell} />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
});
