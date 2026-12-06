import { memo, useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { mathExpressionToLatex } from '../../utils/math/mathExpressionLatex';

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
 * Strictly imported inside the lazy Math workspace chunk so code-lab tracks
 * never download KaTeX CSS/fonts on initial load.
 */
export const MathFormula = memo(function MathFormula({
  expression,
  formulaId,
  displayMode = false,
  className = '',
}: MathFormulaProps) {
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
      className={`katex-rendered overflow-x-auto max-w-full ${
        displayMode ? 'block py-0.5' : 'inline-block align-baseline'
      } ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});
