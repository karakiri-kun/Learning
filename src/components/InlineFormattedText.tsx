import { Fragment, memo } from 'react';
import type { ReactNode } from 'react';

interface InlineFormattedTextProps {
  text: string;
}

/**
 * Lightweight, XSS-safe inline text formatter (zero dangerouslySetInnerHTML).
 * Renders inline `code` spans as crisp dark monospace <code> elements, **bold** as <strong>,
 * and single-asterisk *italic* as <em>.
 */
function parseInlineTokens(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRe =
    /`([^`\n]+)`|\*\*([^*\n]+)\*\*|(?<!\*)\*([^\s*\n](?:[^*\n]*?[^\s*\n])?)\*(?!\*)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(<Fragment key={key++}>{text.slice(lastIdx, match.index)}</Fragment>);
    }

    if (match[1] !== undefined) {
      nodes.push(
        <code
          key={key++}
          className="px-1 py-0.5 rounded bg-surface-overlay border border-strong font-mono text-[0.9em] text-amber-200 break-words [overflow-wrap:anywhere]"
        >
          {match[1]}
        </code>
      );
    } else if (match[2] !== undefined) {
      nodes.push(
        <strong key={key++} className="font-semibold text-ink-primary">
          {match[2]}
        </strong>
      );
    } else if (match[3] !== undefined) {
      nodes.push(
        <em key={key++} className="italic text-ink-secondary">
          {match[3]}
        </em>
      );
    }

    lastIdx = tokenRe.lastIndex;
  }

  if (lastIdx < text.length) {
    nodes.push(<Fragment key={key++}>{text.slice(lastIdx)}</Fragment>);
  }

  return nodes;
}

export const InlineFormattedText = memo(function InlineFormattedText({
  text,
}: InlineFormattedTextProps) {
  return <>{parseInlineTokens(text)}</>;
});
