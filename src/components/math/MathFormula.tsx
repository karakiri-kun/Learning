import { memo, useEffect, useMemo } from 'react';
import katex from 'katex';
import { mathExpressionToLatex } from '../../utils/math/mathExpressionLatex';

let katexCssRequested = false;

interface MathFormulaProps {
  /** Raw Unicode math expression or LaTeX string */
  expression: string;
  /** Optional formula catalog ID for exact curated display-grade LaTeX */
  formulaId?: string;
  /** Render in display mode (larger fractions/sums/integrals) vs inline */
  displayMode?: boolean;
  className?: string;
}

/**
 * Renders publication-grade mathematical notation using KaTeX.
 * Lazily loads KaTeX CSS on first browser mount so math modals opened on Home
 * render crisp typography without bloating initial code-lab loads.
 */
export const MathFormula = memo(function MathFormula({
  expression,
  formulaId,
  displayMode = false,
  className = '',
}: MathFormulaProps) {
  useEffect(() => {
    if (!katexCssRequested) {
      katexCssRequested = true;
      void import('katex/dist/katex.min.css');
    }
  }, []);

  const html = useMemo(() => {
    const latex = mathExpressionToLatex(expression, formulaId);
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: 'ignore',
        trust: false,
      });
    } catch {
      return '';
    }
  }, [expression, formulaId, displayMode]);

  if (!html) {
    return <span className={`font-mono ${className}`}>{expression}</span>;
  }

  return (
    <span
      data-testid={formulaId ? `katex-formula-${formulaId}` : 'katex-formula'}
      className={`katex-rendered ${
        displayMode
          ? 'block overflow-x-auto max-w-full py-0.5'
          : 'katex-inline inline'
      } ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});
