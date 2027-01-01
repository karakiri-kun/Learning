import { memo, type ReactNode } from 'react';
import { InlineFormattedText } from '../InlineFormattedText.tsx';

export interface StructuredMarkdownProps {
  content: string;
  className?: string;
}

type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'p'; text: string };

const HEADING_RE = /^(#{1,3})\s+(.*)$/;
const UL_ITEM_RE = /^[-*]\s+(.*)$/;
const OL_ITEM_RE = /^\d+\.\s+(.*)$/;

function parseMarkdownBlocks(content: string): Block[] {
  const blocks: Block[] = [];
  const lines = content.replace(/\r\n?/g, '\n').split('\n');
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const text = paragraphLines.join(' ').trim();
    if (text.length > 0) {
      blocks.push({ type: 'p', text });
    }
    paragraphLines = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0) {
      flushParagraph();
      continue;
    }

    const headingMatch = HEADING_RE.exec(trimmed);
    if (headingMatch) {
      flushParagraph();
      const headingText = headingMatch[2].trim();
      if (headingText.length > 0) {
        blocks.push({
          type: 'heading',
          level: headingMatch[1].length,
          text: headingText,
        });
      }
      continue;
    }

    const ulMatch = UL_ITEM_RE.exec(trimmed);
    if (ulMatch) {
      flushParagraph();
      const itemText = ulMatch[1].trim();
      if (itemText.length === 0) continue;
      const last = blocks[blocks.length - 1];
      if (last && last.type === 'ul') {
        last.items.push(itemText);
      } else {
        blocks.push({ type: 'ul', items: [itemText] });
      }
      continue;
    }

    const olMatch = OL_ITEM_RE.exec(trimmed);
    if (olMatch) {
      flushParagraph();
      const itemText = olMatch[1].trim();
      if (itemText.length === 0) continue;
      const last = blocks[blocks.length - 1];
      if (last && last.type === 'ol') {
        last.items.push(itemText);
      } else {
        blocks.push({ type: 'ol', items: [itemText] });
      }
      continue;
    }

    paragraphLines.push(trimmed);
  }

  flushParagraph();
  return blocks;
}

export const StructuredMarkdown = memo(function StructuredMarkdown({
  content,
  className = '',
}: StructuredMarkdownProps) {
  if (!content || content.trim().length === 0) return null;

  const blocks = parseMarkdownBlocks(content);
  const rendered: ReactNode[] = blocks.map((block, idx) => {
    if (block.type === 'heading') {
      return (
        <h4
          key={idx}
          className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-primary border-b border-subtle pb-1 ${
            idx === 0 ? 'pt-0' : 'pt-2.5'
          }`}
        >
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-tone-info"
            aria-hidden="true"
          />
          <span>
            <InlineFormattedText text={block.text} />
          </span>
        </h4>
      );
    }

    if (block.type === 'ul') {
      return (
        <ul key={idx} className="space-y-1.5 pl-0 list-none">
          {block.items.map((item, itemIdx) => (
            <li
              key={itemIdx}
              className="flex items-start gap-2 text-sm leading-relaxed text-ink-secondary"
            >
              <span
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ink-muted"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1">
                <InlineFormattedText text={item} />
              </span>
            </li>
          ))}
        </ul>
      );
    }

    if (block.type === 'ol') {
      return (
        <ol key={idx} className="space-y-1.5 pl-0 list-none">
          {block.items.map((item, itemIdx) => (
            <li
              key={itemIdx}
              className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-secondary"
            >
              <span className="mt-0.5 inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded border border-subtle bg-surface-canvas/70 px-1 font-mono text-[11px] font-semibold tabular-nums text-ink-primary">
                {itemIdx + 1}
              </span>
              <span className="min-w-0 flex-1">
                <InlineFormattedText text={item} />
              </span>
            </li>
          ))}
        </ol>
      );
    }

    return (
      <p key={idx} className="text-sm leading-relaxed text-ink-secondary">
        <InlineFormattedText text={block.text} />
      </p>
    );
  });

  return (
    <div className={`space-y-2.5 text-sm leading-relaxed text-ink-secondary ${className}`.trim()}>
      {rendered}
    </div>
  );
});
