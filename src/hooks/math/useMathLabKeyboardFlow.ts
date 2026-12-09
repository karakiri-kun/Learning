import { useEffect, useRef } from 'react';
import { isEditableKeyboardTarget } from '../../components/mastery/masteryShared.ts';
import type { MathConfidenceRating } from '../../types/course.ts';
import { playTactileCue } from '../../utils/audioChime.ts';

export interface SprintKeyState {
  isSolved: boolean;
  canRateConfidence: boolean;
  canAdvance: boolean;
  choiceIds: readonly string[];
  canSubmitChoice: boolean;
  canEscape?: boolean;
}

export type SprintKeyAction =
  | { type: 'escape' }
  | { type: 'select-choice'; choiceId: string }
  | { type: 'submit' }
  | { type: 'rate-confidence'; rating: MathConfidenceRating }
  | { type: 'next' };

const CONFIDENCE_BY_KEY: Record<string, MathConfidenceRating> = {
  '1': 'guessed',
  '2': 'shaky',
  '3': 'solid',
};

/**
 * Pure keyboard state-machine resolver for mouse-free math/drill sprints.
 * Pre-solve: 1-4 picks choice, Enter submits selected choice.
 * Post-solve: 1/2/3 rates Guessed/Shaky/Solid confidence, N or Enter advances.
 */
export function resolveSprintKeyAction(
  key: string,
  state: SprintKeyState
): SprintKeyAction | null {
  if (key === 'Escape' && state.canEscape) {
    return { type: 'escape' };
  }

  if (state.isSolved) {
    if (state.canRateConfidence && key in CONFIDENCE_BY_KEY) {
      return { type: 'rate-confidence', rating: CONFIDENCE_BY_KEY[key] };
    }
    if (state.canAdvance && (key === 'n' || key === 'N' || key === 'Enter')) {
      return { type: 'next' };
    }
    return null;
  }

  if (state.choiceIds.length > 0 && /^[1-9]$/.test(key)) {
    const idx = Number(key) - 1;
    if (idx >= 0 && idx < state.choiceIds.length) {
      return { type: 'select-choice', choiceId: state.choiceIds[idx] };
    }
  }

  if (key === 'Enter' && state.canSubmitChoice) {
    return { type: 'submit' };
  }

  return null;
}

function isEditableExcludingDialog(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
    return true;
  }
  return Boolean(target.closest('.monaco-editor, .cm-editor'));
}

export interface UseMathLabKeyboardFlowOptions {
  enabled?: boolean;
  scope?: 'page' | 'modal';
  itemKey: string;
  isSolved: boolean;
  choiceIds: readonly string[];
  canSubmitChoice: boolean;
  canAdvance: boolean;
  inputSelector?: string;
  onSelectChoice?: (choiceId: string) => void;
  onSubmit?: () => void;
  onRateConfidence?: (rating: MathConfidenceRating) => void;
  onNext?: () => void;
  onEscape?: () => void;
}

/**
 * Enables smooth mouse-free keyboard sprints:
 * - Auto-blurs the text answer input upon a passing solve so 1/2/3 and N work immediately.
 * - Auto-focuses the next item's text input on desktop pointer devices after advancing.
 * - Handles 1-4 choices, Enter submit, 1/2/3 confidence, and N / Enter next item.
 */
export function useMathLabKeyboardFlow(options: UseMathLabKeyboardFlowOptions): void {
  const optsRef = useRef(options);
  optsRef.current = options;

  const prevSolvedRef = useRef(options.isSolved);
  const prevItemKeyRef = useRef(options.itemKey);

  // Auto-blur answer input on pass so post-solve shortcuts (1/2/3, N, Enter) work immediately
  useEffect(() => {
    const wasSolved = prevSolvedRef.current;
    prevSolvedRef.current = options.isSolved;
    if (!options.enabled && options.enabled !== undefined) return;
    if (!wasSolved && options.isSolved && options.inputSelector && typeof document !== 'undefined') {
      const active = document.activeElement;
      if (active instanceof HTMLElement && active.matches(options.inputSelector)) {
        active.blur();
      }
    }
  }, [options.enabled, options.inputSelector, options.isSolved]);

  // Auto-focus next item's input on fine-pointer desktop devices when item changes
  useEffect(() => {
    const prevKey = prevItemKeyRef.current;
    prevItemKeyRef.current = options.itemKey;
    if (prevKey === options.itemKey) return;
    if (options.enabled === false || !options.inputSelector || typeof window === 'undefined') return;
    if (typeof window.matchMedia === 'function' && !window.matchMedia('(pointer: fine)').matches) {
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      const el = document.querySelector<HTMLInputElement>(options.inputSelector!);
      if (el && !el.disabled) {
        el.focus();
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [options.enabled, options.inputSelector, options.itemKey]);

  useEffect(() => {
    if (options.enabled === false || typeof window === 'undefined') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;

      const cur = optsRef.current;
      const scope = cur.scope ?? 'page';

      if (e.key === 'Escape' && cur.onEscape) {
        e.preventDefault();
        cur.onEscape();
        return;
      }

      const blocked =
        scope === 'modal'
          ? isEditableExcludingDialog(e.target)
          : isEditableKeyboardTarget(e.target);
      if (blocked) return;

      const action = resolveSprintKeyAction(e.key, {
        isSolved: cur.isSolved,
        canRateConfidence: Boolean(cur.onRateConfidence),
        canAdvance: cur.canAdvance,
        choiceIds: cur.choiceIds,
        canSubmitChoice: cur.canSubmitChoice,
        canEscape: Boolean(cur.onEscape),
      });

      if (!action) return;
      e.preventDefault();

      switch (action.type) {
        case 'select-choice':
          cur.onSelectChoice?.(action.choiceId);
          break;
        case 'submit':
          cur.onSubmit?.();
          break;
        case 'rate-confidence':
          playTactileCue('confidence');
          cur.onRateConfidence?.(action.rating);
          break;
        case 'next':
          cur.onNext?.();
          break;
        case 'escape':
          cur.onEscape?.();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [options.enabled]);
}
