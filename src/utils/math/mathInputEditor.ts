import type { KeyboardEvent } from 'react';

export type MathEditSpec =
  | { readonly kind: 'insert'; readonly text: string; readonly cursorOffset?: number }
  | { readonly kind: 'wrap'; readonly open: string; readonly close: string }
  | { readonly kind: 'fraction' }
  | { readonly kind: 'step'; readonly delta: -1 | 1 }
  | { readonly kind: 'backspace' }
  | { readonly kind: 'clear-line' }
  | { readonly kind: 'clear-all' };

export interface MathEditOutcome {
  readonly value: string;
  readonly nextStart: number;
  readonly nextEnd: number;
}

/**
 * Pure cursor- and selection-aware math expression editor used by both
 * the multi-line Scratch Calculator and single-line numeric Answer Inputs.
 */
export function applyMathEdit(
  value: string,
  rawStart: number,
  rawEnd: number,
  spec: MathEditSpec
): MathEditOutcome {
  const start = Math.max(0, Math.min(value.length, rawStart));
  const end = Math.max(start, Math.min(value.length, rawEnd));
  const before = value.slice(0, start);
  const selected = value.slice(start, end);
  const after = value.slice(end);

  switch (spec.kind) {
    case 'insert': {
      const next = `${before}${spec.text}${after}`;
      const caret = start + (spec.cursorOffset ?? spec.text.length);
      return { value: next, nextStart: caret, nextEnd: caret };
    }
    case 'wrap': {
      if (selected.length > 0) {
        const wrapped = `${spec.open}${selected}${spec.close}`;
        const caret = start + wrapped.length;
        return { value: `${before}${wrapped}${after}`, nextStart: caret, nextEnd: caret };
      }
      const next = `${before}${spec.open}${spec.close}${after}`;
      const caret = start + spec.open.length;
      return { value: next, nextStart: caret, nextEnd: caret };
    }
    case 'fraction': {
      if (selected.length > 0) {
        const wrapped = `(${selected})/`;
        const caret = start + wrapped.length;
        return { value: `${before}${wrapped}${after}`, nextStart: caret, nextEnd: caret };
      }
      const next = `${before}()/()${after}`;
      const caret = start + 1;
      return { value: next, nextStart: caret, nextEnd: caret };
    }
    case 'step': {
      const target =
        spec.delta < 0
          ? start !== end
            ? start
            : Math.max(0, start - 1)
          : start !== end
            ? end
            : Math.min(value.length, end + 1);
      return { value, nextStart: target, nextEnd: target };
    }
    case 'backspace': {
      if (start !== end) {
        return { value: `${before}${after}`, nextStart: start, nextEnd: start };
      }
      if (start === 0) return { value, nextStart: 0, nextEnd: 0 };
      // Smart-delete empty matching pair () or []
      const prevCh = value[start - 1];
      const nextCh = value[start];
      if ((prevCh === '(' && nextCh === ')') || (prevCh === '[' && nextCh === ']')) {
        return {
          value: `${value.slice(0, start - 1)}${value.slice(start + 1)}`,
          nextStart: start - 1,
          nextEnd: start - 1,
        };
      }
      return {
        value: `${value.slice(0, start - 1)}${after}`,
        nextStart: start - 1,
        nextEnd: start - 1,
      };
    }
    case 'clear-line': {
      const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
      const rawLineEnd = value.indexOf('\n', end);
      const lineEnd = rawLineEnd === -1 ? value.length : rawLineEnd;
      const next = `${value.slice(0, lineStart)}${value.slice(lineEnd)}`;
      return { value: next, nextStart: lineStart, nextEnd: lineStart };
    }
    case 'clear-all':
      return { value: '', nextStart: 0, nextEnd: 0 };
  }
}

/**
 * Keyboard ergonomics for math inputs:
 * - Typing `(` wraps selected text in `(selected)` or auto-closes `(|)` before whitespace/operator/`)`
 * - Typing `)` overtypes an already-present closing `)`
 * - Backspace between `(` and `)` deletes the empty pair
 * - Ctrl+Shift+9 wraps selection (or current line/expression if collapsed) in `(...)`
 */
export function handleMathInputKeyDown(
  e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  value: string,
  applyOutcome: (outcome: MathEditOutcome) => void
): boolean {
  const el = e.currentTarget;
  const start = el.selectionStart ?? value.length;
  const end = el.selectionEnd ?? value.length;

  if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === '(' || e.key === '9')) {
    e.preventDefault();
    if (start !== end) {
      applyOutcome(applyMathEdit(value, start, end, { kind: 'wrap', open: '(', close: ')' }));
    } else if (value.trim().length > 0) {
      const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
      const rawLineEnd = value.indexOf('\n', end);
      const lineEnd = rawLineEnd === -1 ? value.length : rawLineEnd;
      applyOutcome(applyMathEdit(value, lineStart, lineEnd, { kind: 'wrap', open: '(', close: ')' }));
    } else {
      applyOutcome(applyMathEdit(value, start, end, { kind: 'wrap', open: '(', close: ')' }));
    }
    return true;
  }

  if (e.ctrlKey || e.metaKey || e.altKey) return false;

  if (e.key === '(') {
    const nextCh = value[end] ?? '';
    if (start !== end || nextCh === '' || /[\s),+\-*/^]/.test(nextCh)) {
      e.preventDefault();
      applyOutcome(applyMathEdit(value, start, end, { kind: 'wrap', open: '(', close: ')' }));
      return true;
    }
  }

  if (e.key === ')' && start === end && value[start] === ')') {
    e.preventDefault();
    applyOutcome({ value, nextStart: start + 1, nextEnd: start + 1 });
    return true;
  }

  if (e.key === 'Backspace' && start === end && start > 0) {
    const prevCh = value[start - 1];
    const nextCh = value[start];
    if ((prevCh === '(' && nextCh === ')') || (prevCh === '[' && nextCh === ']')) {
      e.preventDefault();
      applyOutcome(applyMathEdit(value, start, end, { kind: 'backspace' }));
      return true;
    }
  }

  return false;
}
