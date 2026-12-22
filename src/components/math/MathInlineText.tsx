import { memo, useMemo } from 'react';
import { MathFormula } from './MathFormula';

export interface MathTextSegment {
  kind: 'text' | 'math';
  value: string;
}

const INLINE_MATH_TOKEN_REGEX =
  /((?:P|Var|Cov|SD|Corr)\([^()\n]{1,42}\)(?:\s*(?:=|\u2264|\u2265|<|>|\u2248)\s*[0-9./+\-\u2212]+)?|E\[[^[\]\n]{1,42}\](?:\s*=\s*[0-9./+\-\u2212]+)?|(?:F|f|p|M)_(?:\{[^}\n]{1,18}\}|[A-Za-z0-9,]+)\([^()\n]{1,28}\)(?:\s*=\s*[0-9./+\-\u2212]+)?|(?<![A-Za-z0-9_])(?:x|y|h|u|v|s|w|g)\[[A-Za-z0-9+\-\u2212\s]{1,14}\]|(?<![A-Za-z0-9_])(?:X|Y|H|G|S|U)\((?:z|s|j\u03c9|e\^\{?j\u03c9\}?|f|\u03c9)\)|\u2016[^\u2016\n]{1,24}\u2016(?:\^(?:\([^()\n]{1,18}\)|\{[^}\n]{1,18}\}|[A-Za-z0-9+\-\u2212]+)|_(?:\{[^}\n]{1,18}\}|[A-Za-z0-9+\-\u2212]+))*|\|\|[^\s|\n][^|\n]{0,22}[^\s|\n]\|\|(?:\^(?:\([^()\n]{1,18}\)|\{[^}\n]{1,18}\}|[A-Za-z0-9+\-\u2212]+)|_(?:\{[^}\n]{1,18}\}|[A-Za-z0-9+\-\u2212]+))+|(?<![A-Za-z0-9_])[0-9]+(?:\^(?:\([^()\n]{1,20}\)|\{[^}\n]{1,20}\}|[A-Za-z0-9+\-\u2212]+))+(?:\s*=\s*[0-9./+\-\u2212]+)?|(?<![A-Za-z0-9_])[A-Za-z\u0393-\u03c9]+(?:\^(?:\([^()\n]{1,20}\)|\{[^}\n]{1,20}\}|[A-Za-z0-9+\-\u2212]+)|_(?:\{[^}\n]{1,20}\}|[A-Za-z0-9+\-\u2212]+))+(?:\s*=\s*[0-9./+\-\u2212]+)?)/g;

const ALL_CAPS_IDENTIFIER_REGEX = /^[A-Z][A-Z0-9]{2,}_[A-Z0-9_]+$/;

/**
 * Pure tokenizer that splits technical prose into plain text and inline mathematical
 * expressions (probability measures, expectations, variances, LTI signals, and subscripted
 * or superscripted variables) for KaTeX rendering.
 */
export function tokenizeMathInlineText(text: string): MathTextSegment[] {
  if (!text) return [];
  const segments: MathTextSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(INLINE_MATH_TOKEN_REGEX)) {
    const matchIndex = match.index ?? 0;
    const token = match[0];
    if (ALL_CAPS_IDENTIFIER_REGEX.test(token)) {
      continue;
    }
    if (matchIndex > lastIndex) {
      segments.push({ kind: 'text', value: text.slice(lastIndex, matchIndex) });
    }
    segments.push({ kind: 'math', value: token });
    lastIndex = matchIndex + token.length;
  }

  if (lastIndex < text.length) {
    segments.push({ kind: 'text', value: text.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ kind: 'text', value: text }];
}

export const MathInlineText = memo(function MathInlineText({ text }: { text: string }) {
  const segments = useMemo(() => tokenizeMathInlineText(text), [text]);

  return (
    <>
      {segments.map((seg, idx) =>
        seg.kind === 'math' ? (
          <MathFormula
            key={`${idx}-${seg.value}`}
            expression={seg.value}
            className="mx-0.5 text-ink-primary"
          />
        ) : (
          <span key={idx}>{seg.value}</span>
        )
      )}
    </>
  );
});
