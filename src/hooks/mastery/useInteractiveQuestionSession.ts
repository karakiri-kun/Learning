import { useCallback, useEffect, useRef, useState } from 'react';
import { verifyPredictionAgainstRustc } from '../../utils/masteryEngine';
import { executeRustWithFallback } from '../../utils/rustExecuteClient';
import { isEditableKeyboardTarget } from '../../components/mastery/masteryShared';
import type {
  PredictChoice,
  PredictOutcomeCategory,
  RustExecuteResult,
} from '../../types/workbench';

export interface PredictRustcProof {
  result: RustExecuteResult;
  verification: ReturnType<typeof verifyPredictionAgainstRustc>;
}

/**
 * Shared rustc proof runner for interactive Predict & Mastery sessions.
 * Handles request-id cancellation on question change and fallback execution.
 */
export function useRustcProofRunner() {
  const [isVerifyingRustc, setIsVerifyingRustc] = useState<boolean>(false);
  const [rustcProof, setRustcProof] = useState<PredictRustcProof | null>(null);
  const [rustcProofError, setRustcProofError] = useState<string | null>(null);
  const verifyReqIdRef = useRef<number>(0);

  const resetRustcProof = useCallback(() => {
    verifyReqIdRef.current += 1;
    setIsVerifyingRustc(false);
    setRustcProof(null);
    setRustcProofError(null);
  }, []);

  const verifyCodeWithRustc = useCallback(
    async (
      target: { code: string; expectedOutcome: PredictOutcomeCategory } | null
    ) => {
      if (!target || isVerifyingRustc) return;
      const reqId = ++verifyReqIdRef.current;
      setIsVerifyingRustc(true);
      setRustcProofError(null);
      try {
        const data = await executeRustWithFallback(target.code);
        if (verifyReqIdRef.current !== reqId) return;
        if (data.error) {
          setRustcProofError(data.error);
          return;
        }
        const verification = verifyPredictionAgainstRustc(target.expectedOutcome, data);
        setRustcProof({ result: data, verification });
      } catch (err) {
        if (verifyReqIdRef.current !== reqId) return;
        setRustcProofError(
          err instanceof Error ? err.message : 'Unable to contact Rust compiler.'
        );
      } finally {
        if (verifyReqIdRef.current === reqId) {
          setIsVerifyingRustc(false);
        }
      }
    },
    [isVerifyingRustc]
  );

  return {
    isVerifyingRustc,
    rustcProof,
    rustcProofError,
    resetRustcProof,
    verifyCodeWithRustc,
  };
}

/**
 * Shared "Load into Editor" flash indicator state used by Predict and Timed Sprint sessions.
 */
export function useLoadedSnippetFlash(
  onLoadPracticeCode: (code: string, title: string) => void
) {
  const [loadedSnippetId, setLoadedSnippetId] = useState<string | null>(null);
  const loadFlashRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (loadFlashRef.current) window.clearTimeout(loadFlashRef.current);
    };
  }, []);

  const handleLoadIntoEditor = useCallback(
    (code: string, title: string, id: string) => {
      onLoadPracticeCode(code, title);
      setLoadedSnippetId(id);
      if (loadFlashRef.current) window.clearTimeout(loadFlashRef.current);
      loadFlashRef.current = window.setTimeout(() => setLoadedSnippetId(null), 1100);
    },
    [onLoadPracticeCode]
  );

  return {
    loadedSnippetId,
    handleLoadIntoEditor,
  };
}

export interface UseChoiceKeyboardShortcutsParams {
  enabled: boolean;
  choices: readonly PredictChoice[] | null;
  canSelectChoices: boolean;
  onSelectChoiceId: (choiceId: string) => void;
  onPressEnter: (e: KeyboardEvent) => void;
}

/**
 * Shared 1-4 radio choice + Enter keyboard shortcut handler for Predict & Sprint sessions.
 */
export function useChoiceKeyboardShortcuts({
  enabled,
  choices,
  canSelectChoices,
  onSelectChoiceId,
  onPressEnter,
}: UseChoiceKeyboardShortcutsParams) {
  const latestRef = useRef({
    enabled,
    choices,
    canSelectChoices,
    onSelectChoiceId,
    onPressEnter,
  });
  latestRef.current = {
    enabled,
    choices,
    canSelectChoices,
    onSelectChoiceId,
    onPressEnter,
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = latestRef.current;
      if (
        !state.enabled ||
        !state.choices ||
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      if (isEditableKeyboardTarget(e.target)) return;

      if (e.key >= '1' && e.key <= '4' && state.canSelectChoices) {
        const choice = state.choices[Number(e.key) - 1];
        if (choice) {
          e.preventDefault();
          state.onSelectChoiceId(choice.id);
        }
        return;
      }

      if (e.key === 'Enter') {
        const el = e.target as HTMLElement | null;
        if (
          el &&
          (el.tagName === 'A' ||
            (el.tagName === 'BUTTON' && el.getAttribute('role') !== 'radio'))
        ) {
          return;
        }
        state.onPressEnter(e);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
