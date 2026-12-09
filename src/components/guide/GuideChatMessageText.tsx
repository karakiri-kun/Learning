import { lazy, memo, Suspense } from 'react';
import { InlineFormattedText } from '../InlineFormattedText';

const LazyMathInlineText = lazy(() =>
  import('../math/MathInlineText').then((mod) => ({ default: mod.MathInlineText }))
);

const LATEX_MATH_PATTERN = /(?:\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])/;

export function containsLatexMath(text: string): boolean {
  return LATEX_MATH_PATTERN.test(text);
}

/**
 * Renders AI Guide chat text with lazy-loaded KaTeX support when LaTeX math
 * delimiters ($...$, $$...$$, \(...\), \[...\]) appear, keeping KaTeX out of
 * the eager Rust bundle.
 */
export const GuideChatMessageText = memo(function GuideChatMessageText({
  text,
}: {
  text: string;
}) {
  if (!containsLatexMath(text)) {
    return <InlineFormattedText text={text} />;
  }
  return (
    <Suspense fallback={<InlineFormattedText text={text} />}>
      <LazyMathInlineText text={text} />
    </Suspense>
  );
});
