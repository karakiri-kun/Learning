import { lazy, memo, Suspense } from 'react';
import type { MathProblem } from '../../types/course';
import { MathInlineText } from './MathInlineText';
import { MathExpressionInput } from './MathExpressionInput';
import { MathProblemGivenData } from './MathProblemGivenData';
import { MathCheckpointsPanel } from './MathCheckpointsPanel';

const LazyDesignWorkbenchForm = lazy(() =>
  import('./DesignWorkbenchForm').then((m) => ({ default: m.DesignWorkbenchForm }))
);
const LazyFlowchartBuilderForm = lazy(() =>
  import('./FlowchartBuilderForm').then((m) => ({ default: m.FlowchartBuilderForm }))
);
const LazyDiagramWorkbenchForm = lazy(() =>
  import('./DiagramWorkbenchForm').then((m) => ({ default: m.DiagramWorkbenchForm }))
);

function WorkbenchFormFallback({ label }: { label: string }) {
  return (
    <div
      data-testid="math-workbench-form-loading"
      className="py-5 px-4 rounded-xl bg-surface-panel border border-subtle text-xs font-mono text-ink-muted"
    >
      Loading {label}…
    </div>
  );
}

interface MathProblemPromptFormProps {
  problem: MathProblem;
  answerText: string;
  selectedChoiceId: string | null;
  isVerified?: boolean;
  bktMasteryP?: number | null;
  priorAttempts?: number;
  noHintsMode?: boolean;
  onChangeAnswerText: (value: string) => void;
  onSelectChoice: (choiceId: string) => void;
  onSubmit: () => void;
}

export const MathProblemPromptForm = memo(function MathProblemPromptForm({
  problem,
  answerText,
  selectedChoiceId,
  isVerified = false,
  bktMasteryP = null,
  priorAttempts = 0,
  noHintsMode = false,
  onChangeAnswerText,
  onSelectChoice,
  onSubmit,
}: MathProblemPromptFormProps) {
  return (
    <>
      <div className="space-y-3">
        {problem.caseStudyTitle && (
          <div className="text-xs font-mono text-sky-300">
            Case Study · {problem.caseStudyTitle}
          </div>
        )}
        <h2 className="text-xl sm:text-[24px] font-semibold text-ink-primary tracking-tight leading-snug text-balance">
          <MathInlineText text={problem.title} />
        </h2>
        <p
          data-testid="math-problem-prompt"
          className="text-[15px] leading-[1.7] text-ink-secondary"
        >
          <MathInlineText text={problem.prompt} />
        </p>
      </div>

      <MathProblemGivenData problem={problem} />

      {problem.checkpoints && problem.checkpoints.length > 0 && (
        <MathCheckpointsPanel
          key={problem.id}
          problem={problem}
          bktMasteryP={bktMasteryP}
          priorAttempts={priorAttempts}
          noHintsMode={noHintsMode}
        />
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="pt-4 border-t border-subtle space-y-3.5"
      >
        <label
          htmlFor="math-answer-input"
          className="text-xs font-semibold text-ink-primary block"
        >
          <MathInlineText text={problem.inputLabel} />
        </label>

        {problem.answerSpec.kind === 'design' ? (
          <Suspense fallback={<WorkbenchFormFallback label="parametric design workbench" />}>
            <LazyDesignWorkbenchForm
              spec={problem.answerSpec}
              serializedValues={answerText}
              isVerified={isVerified}
              onChangeSerialized={onChangeAnswerText}
            />
          </Suspense>
        ) : problem.answerSpec.kind === 'flowchart' ? (
          <Suspense fallback={<WorkbenchFormFallback label="flowchart & FSM builder" />}>
            <LazyFlowchartBuilderForm
              spec={problem.answerSpec}
              serializedPayload={answerText}
              isVerified={isVerified}
              onChangeSerialized={onChangeAnswerText}
            />
          </Suspense>
        ) : problem.answerSpec.kind === 'diagram' ? (
          <Suspense fallback={<WorkbenchFormFallback label="structural diagram workbench" />}>
            <LazyDiagramWorkbenchForm
              spec={problem.answerSpec}
              serializedValues={answerText}
              isVerified={isVerified}
              onChangeSerialized={onChangeAnswerText}
            />
          </Suspense>
        ) : problem.answerSpec.kind === 'choice' ? (
          <div className="space-y-2">
            {problem.answerSpec.choices.map((choice) => {
              const isSelected = selectedChoiceId === choice.id;
              return (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => onSelectChoice(choice.id)}
                  style={
                    isSelected
                      ? {
                          borderColor: 'var(--course-accent)',
                          backgroundColor:
                            'color-mix(in srgb, var(--course-accent) 14%, transparent)',
                        }
                      : undefined
                  }
                  className={`w-full text-left px-4 py-2.5 rounded-lg border text-xs transition-colors ${
                    isSelected
                      ? 'text-ink-primary'
                      : 'bg-transparent border-subtle text-ink-secondary hover:border-white/25 hover:bg-white/[0.03]'
                  }`}
                >
                  <MathInlineText text={choice.label} />
                </button>
              );
            })}
            <div className="pt-1">
              <button
                type="submit"
                data-testid="math-verify-btn"
                disabled={!selectedChoiceId || isVerified}
                style={
                  isVerified
                    ? undefined
                    : {
                        backgroundColor: 'var(--course-accent)',
                        color: 'var(--course-accent-fg)',
                      }
                }
                className={
                  isVerified
                    ? 'px-4 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium whitespace-nowrap'
                    : 'tactile-primary px-5 py-2.5 rounded-lg hover:brightness-110 disabled:opacity-45 text-xs font-semibold whitespace-nowrap transition-all'
                }
              >
                {isVerified ? 'Verified ✓' : 'Verify Answer'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-start gap-2.5">
            <MathExpressionInput
              id="math-answer-input"
              testId="math-answer-input"
              value={answerText}
              onChange={onChangeAnswerText}
              placeholder={problem.inputPlaceholder}
            />
            <button
              type="submit"
              data-testid="math-verify-btn"
              disabled={!answerText.trim() || isVerified}
              style={
                isVerified
                  ? undefined
                  : {
                      backgroundColor: 'var(--course-accent)',
                      color: 'var(--course-accent-fg)',
                    }
              }
              className={
                isVerified
                  ? 'px-4 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium whitespace-nowrap shrink-0'
                  : 'tactile-primary px-5 py-2.5 rounded-lg hover:brightness-110 disabled:opacity-45 text-xs font-semibold whitespace-nowrap shrink-0 transition-all'
              }
            >
              {isVerified ? 'Verified ✓' : 'Verify Answer'}
            </button>
          </div>
        )}

        {problem.unitHint && (
          <p className="text-xs text-ink-muted">{problem.unitHint}</p>
        )}
      </form>
    </>
  );
});
