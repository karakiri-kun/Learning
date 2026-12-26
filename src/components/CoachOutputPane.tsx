import { memo, useEffect, useMemo, useRef } from 'react';
import { ClipboardCheck, Loader2, MessageSquare, Terminal } from 'lucide-react';
import { useCoachOutputState, useEditorPaneState, useTutorStream } from '../context/WorkbenchContext';
import { cleanStreamingPreview } from '../utils/sseParser';
import { focusUnifiedGuideComposer } from '../utils/guideSpotlight';
import { CompilerOutputView } from './CompilerOutputView';
import { InlineGuideCue } from './guide/InlineGuideCue';

export const CoachOutputPane = memo(function CoachOutputPane() {
  const {
    lesson,
    rustRuntime,
    isRunningRust,
    runSeq,
    executeResult,
    isOutputStale,
    diagnostics,
    taskVerification,
    hasNextTaskInLesson,
    onLoadNextTask,
    onVerifyLessonMastery,
    isTutorLoading,
    tutorLoadingMode,
    tutorError,
    errorExplanation,
    drillCheckResult,
    activeDrill,
    onExplainError,
    onCheckDrillCode,
    onOpenQuirkChat,
    onCancelTutor,
    onJumpToLine,
  } = useCoachOutputState();
  const { code } = useEditorPaneState();
  const { streamingText, tutorStatusText } = useTutorStream();
  const liveStreamBody = useMemo(
    () => (streamingText ? cleanStreamingPreview(streamingText) : ''),
    [streamingText]
  );

  const isCheckingCode = isTutorLoading && tutorLoadingMode === 'check-code';
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  // Keep fresh compiler status and AI drill verification cards immediately visible
  useEffect(() => {
    if (runSeq > 0 || isCheckingCode || drillCheckResult) {
      scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [runSeq, isCheckingCode, drillCheckResult]);

  return (
    <section
      aria-label="Compiler Output and Spec Verifier"
      className="@container h-full w-full flex flex-col bg-surface-panel min-w-0 min-h-0 overflow-hidden"
    >
      {/* Streamlined Compiler Output Header */}
      <div className="h-10 px-3 @[520px]:px-4 border-b border-subtle flex items-center justify-between gap-2 shrink-0 overflow-hidden">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-primary whitespace-nowrap shrink-0">
            <Terminal
              className="w-3.5 h-3.5"
              style={{ color: 'var(--course-accent)' }}
              aria-hidden="true"
            />
            <span>Compiler Output</span>
          </div>
          {activeDrill && (
            <>
              <span aria-hidden="true" className="hidden @[380px]:inline text-ink-muted/60 text-xs">
                ·
              </span>
              <span
                title={`${activeDrill.mode === 'fix-bug' ? 'Bug Drill' : 'Scratch Drill'}: ${activeDrill.title}`}
                className="hidden @[380px]:inline text-xs font-mono truncate"
                style={{ color: 'var(--course-accent)' }}
              >
                {activeDrill.mode === 'fix-bug' ? 'Bug Drill' : 'Scratch Drill'}:{' '}
                {activeDrill.title}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {(activeDrill || isCheckingCode) && (
            <button
              type="button"
              data-testid="check-drill-code-btn"
              onClick={onCheckDrillCode}
              disabled={isTutorLoading}
              className="min-h-8 px-2.5 py-1 text-xs font-medium text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated disabled:opacity-50 rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
            >
              {isCheckingCode ? (
                <Loader2
                  className="w-3.5 h-3.5 animate-spin"
                  style={{ color: 'var(--course-accent)' }}
                  aria-hidden="true"
                />
              ) : (
                <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              )}
              <span>
                {isCheckingCode ? (
                  'Grading...'
                ) : (
                  <>
                    Check<span className="hidden @[480px]:inline"> My Code</span>
                  </>
                )}
              </span>
            </button>
          )}

          {diagnostics.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const firstError = diagnostics[0];
                focusUnifiedGuideComposer(
                  firstError
                    ? `Why did rustc report ${firstError.code ?? 'this error'}: "${firstError.message}"?`
                    : undefined
                );
              }}
              aria-label="Ask AI Guide about compiler error"
              className="min-h-8 px-2.5 py-1 text-xs font-medium text-ink-secondary hover:text-ink-primary hover:bg-surface-elevated rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
            >
              <MessageSquare
                className="w-3.5 h-3.5"
                style={{ color: 'var(--course-accent)' }}
                aria-hidden="true"
              />
              <span>Ask AI Guide</span>
            </button>
          )}

          <span className="text-xs font-mono text-ink-muted whitespace-nowrap shrink-0 hidden @[560px]:inline pl-1.5">
            {lesson.sections.join(', ')}
          </span>
        </div>
      </div>

      {/* Pane Body */}
      <div ref={scrollBodyRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        <InlineGuideCue surface="output" />
        <CompilerOutputView
          lessonId={lesson.id}
          code={code}
          rustRuntime={rustRuntime}
          isRunningRust={isRunningRust}
          runSeq={runSeq}
          executeResult={executeResult}
          isOutputStale={isOutputStale}
          diagnostics={diagnostics}
          taskVerification={taskVerification}
          activeDrill={activeDrill}
          drillCheckResult={drillCheckResult}
          hasNextTaskInLesson={hasNextTaskInLesson}
          onLoadNextTask={onLoadNextTask}
          onVerifyLessonMastery={onVerifyLessonMastery}
          isTutorLoading={isTutorLoading}
          tutorLoadingMode={tutorLoadingMode}
          liveStreamBody={liveStreamBody}
          tutorStatusText={tutorStatusText}
          tutorError={tutorError}
          errorExplanation={errorExplanation}
          onExplainError={onExplainError}
          onCheckDrillCode={onCheckDrillCode}
          onAskWhy={(question) => {
            if (question) {
              focusUnifiedGuideComposer(question);
            } else {
              onOpenQuirkChat('');
            }
          }}
          onCancelTutor={onCancelTutor}
          onJumpToLine={onJumpToLine}
        />
      </div>
    </section>
  );
});

