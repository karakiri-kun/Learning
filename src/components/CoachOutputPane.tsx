import { memo, useMemo } from 'react';
import { ClipboardCheck, Loader2, MessageSquare, Terminal } from 'lucide-react';
import { useTutorStream } from '../context/WorkbenchContext';
import { cleanStreamingPreview } from '../utils/sseParser';
import { CompilerOutputView } from './CompilerOutputView';
import type {
  ActiveDrillContext,
  LessonSpec,
  RustcDiagnostic,
  RustExecuteResult,
  RustRuntimeInfo,
  TaskVerificationResult,
  TutorMode,
  TutorResponse,
} from '../types/workbench';

interface CoachOutputPaneProps {
  lesson: LessonSpec;
  rustRuntime?: RustRuntimeInfo;
  isRunningRust: boolean;
  runSeq?: number;
  executeResult: RustExecuteResult | null;
  isOutputStale?: boolean;
  diagnostics: RustcDiagnostic[];
  taskVerification: TaskVerificationResult | null;
  hasNextTaskInLesson: boolean;
  onLoadNextTask: () => void;
  onVerifyLessonMastery?: () => void;
  isTutorLoading: boolean;
  tutorLoadingMode: TutorMode | null;
  tutorError: string | null;
  errorExplanation: TutorResponse | null;
  drillCheckResult: TutorResponse | null;
  activeDrill: ActiveDrillContext | null;
  onExplainError: () => void;
  onCheckDrillCode: () => void;
  onOpenQuirkChat: (prefillQuestion: string) => void;
  onCancelTutor?: () => void;
  onJumpToLine: (line: number) => void;
}

export const CoachOutputPane = memo(function CoachOutputPane({
  lesson,
  rustRuntime,
  isRunningRust,
  runSeq = 0,
  executeResult,
  isOutputStale = false,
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
}: CoachOutputPaneProps) {
  const { streamingText, tutorStatusText } = useTutorStream();
  const liveStreamBody = useMemo(
    () => (streamingText ? cleanStreamingPreview(streamingText) : ''),
    [streamingText]
  );

  const isCheckingCode = isTutorLoading && tutorLoadingMode === 'check-code';

  return (
    <section
      aria-label="Compiler Output and Spec Verifier"
      className="h-full w-full flex flex-col bg-[#16181D] min-w-0 min-h-0 overflow-hidden"
    >
      {/* Streamlined Compiler Output Header */}
      <div className="h-11 px-4 border-b border-[#24272E] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F3F4F6] whitespace-nowrap shrink-0">
            <Terminal className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
            <span>Compiler Output</span>
          </div>
          {activeDrill && (
            <>
              <span aria-hidden="true" className="text-[#525866] text-xs">
                ·
              </span>
              <span className="text-[11px] font-mono text-[#E05A2B] truncate">
                {activeDrill.mode === 'fix-bug' ? 'Bug Drill' : 'Scratch Drill'}:{' '}
                {activeDrill.title}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCheckDrillCode}
            disabled={isTutorLoading}
            className="tactile-surface px-2.5 py-1 text-xs font-medium text-[#ECEEF2] hover:text-white bg-[#1D2028] hover:bg-[#262A35] disabled:opacity-50 border border-[#2C313E] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            {isCheckingCode ? (
              <Loader2 className="w-3.5 h-3.5 text-[#E05A2B] animate-spin" aria-hidden="true" />
            ) : (
              <ClipboardCheck className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            )}
            <span>Check My Code</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenQuirkChat('')}
            className="tactile-surface px-2.5 py-1 text-xs font-medium text-[#CBD1DC] hover:text-white bg-[#1D2028] hover:bg-[#262A35] border border-[#2C313E] rounded-[4px] flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#E05A2B]" aria-hidden="true" />
            <span>Ask Quirk Chat</span>
          </button>

          <span className="text-[11px] font-mono text-[#8B92A0] whitespace-nowrap shrink-0 hidden sm:inline">
            {lesson.sections.join(', ')}
          </span>
        </div>
      </div>

      {/* Pane Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <CompilerOutputView
          lessonId={lesson.id}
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
          onAskWhy={onOpenQuirkChat}
          onCancelTutor={onCancelTutor}
          onJumpToLine={onJumpToLine}
        />
      </div>
    </section>
  );
});

