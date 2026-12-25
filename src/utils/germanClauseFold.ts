import type { SyntaxToken } from '../data/courses/germanReading/germanSyntaxLabData.ts';

export interface TokenRenderItem {
  readonly kind: 'token';
  readonly token: SyntaxToken;
  readonly index: number;
}

export interface FoldGroupRenderItem {
  readonly kind: 'fold';
  readonly groupId: string;
  readonly label: string;
  readonly startIndex: number;
  readonly tokens: ReadonlyArray<{ readonly token: SyntaxToken; readonly index: number }>;
}

export type FoldableTokenItem = TokenRenderItem | FoldGroupRenderItem;

/**
 * Collapses consecutive non-core-spine tokens (`isCoreSpine === false`) into compact
 * expandable fold groups while preserving exact token indices for click-to-inspect.
 */
export function groupFoldableTokens(
  tokens: readonly SyntaxToken[],
  folded: boolean,
  expandedGroupIds: ReadonlySet<string> = new Set(),
): readonly FoldableTokenItem[] {
  if (!folded) {
    return tokens.map((token, index) => ({ kind: 'token', token, index }));
  }

  const items: FoldableTokenItem[] = [];
  let buffer: Array<{ readonly token: SyntaxToken; readonly index: number }> = [];

  const flushBuffer = (): void => {
    if (buffer.length === 0) return;
    const startIndex = buffer[0].index;
    const groupId = `fold-${startIndex}`;
    if (expandedGroupIds.has(groupId)) {
      for (const entry of buffer) {
        items.push({ kind: 'token', token: entry.token, index: entry.index });
      }
    } else {
      items.push({
        kind: 'fold',
        groupId,
        label: buffer[0].token.foldLabel ?? 'modifier',
        startIndex,
        tokens: buffer,
      });
    }
    buffer = [];
  };

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token.isCoreSpine === false) {
      buffer.push({ token, index });
    } else {
      flushBuffer();
      items.push({ kind: 'token', token, index });
    }
  }
  flushBuffer();

  return items;
}
