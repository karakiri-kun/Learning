import { memo, useMemo, useState } from 'react';
import { CheckCircle2, GitBranch } from 'lucide-react';
import { RUST_DESIGN_FLOWCHART_LABS } from '../../data/lessons/rustDesignFlowchartLabs';
import {
  verifyMathProblemAnswer,
  type MathVerificationResult,
} from '../../utils/math/mathAnswerVerifier';
import { MathProblemFeedbackBanner } from '../math/MathProblemFeedbackBanner';
import { MathProblemPromptForm } from '../math/MathProblemPromptForm';

interface RustDesignFlowchartTabProps {
  activeLessonId: number;
}

/**
 * Shared modality adapter bringing the 0ms Design & Flowchart engines into Rust's MasteryView
 * (Lessons 6, 8, and 10) for full 6-course parity.
 */
export const RustDesignFlowchartTab = memo(function RustDesignFlowchartTab({
  activeLessonId,
}: RustDesignFlowchartTabProps) {
  const defaultIdx = useMemo(() => {
    const exact = RUST_DESIGN_FLOWCHART_LABS.findIndex((l) => l.lessonId === activeLessonId);
    return exact >= 0 ? exact : 0;
  }, [activeLessonId]);

  const [selectedIdx, setSelectedIdx] = useState(defaultIdx);
  const [draftById, setDraftById] = useState<Record<string, string>>({});
  const [verificationById, setVerificationById] = useState<
    Record<string, MathVerificationResult | null>
  >({});
  const [solvedIds, setSolvedIds] = useState<ReadonlySet<string>>(() => new Set());

  const activeSpec = RUST_DESIGN_FLOWCHART_LABS[selectedIdx] ?? RUST_DESIGN_FLOWCHART_LABS[0];
  const problem = activeSpec.problem;
  const draft = draftById[problem.id] ?? '';
  const verification = verificationById[problem.id] ?? null;

  const handleSubmit = () => {
    const res = verifyMathProblemAnswer(problem, draft);
    setVerificationById((prev) => ({ ...prev, [problem.id]: res }));
    if (res.passed) {
      setSolvedIds((prev) => new Set(prev).add(problem.id));
    }
  };

  return (
    <div data-testid="rust-design-flowchart-tab" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
        <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-sky-300 font-semibold">
          <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Rust Design &amp; Flowchart Labs ({solvedIds.size}/{RUST_DESIGN_FLOWCHART_LABS.length})</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {RUST_DESIGN_FLOWCHART_LABS.map((lab, idx) => {
            const isSelected = idx === selectedIdx;
            const isDone = solvedIds.has(lab.problem.id);
            return (
              <button
                key={lab.problem.id}
                type="button"
                data-testid={`rust-df-select-${lab.problem.id}`}
                onClick={() => setSelectedIdx(idx)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono border inline-flex items-center gap-1.5 transition-colors ${
                  isSelected
                    ? 'bg-sky-500/20 border-sky-400 text-sky-100 font-semibold'
                    : 'bg-white/[0.03] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-white/[0.07]'
                }`}
              >
                {isDone && <CheckCircle2 className="w-3 h-3 text-emerald-400" aria-hidden="true" />}
                <span>{lab.badge}</span>
              </button>
            );
          })}
        </div>
      </div>

      <MathProblemPromptForm
        problem={problem}
        answerText={draft}
        selectedChoiceId={null}
        isVerified={Boolean(verification?.passed)}
        onChangeAnswerText={(next) => {
          setDraftById((prev) => ({ ...prev, [problem.id]: next }));
          setVerificationById((prev) => ({ ...prev, [problem.id]: null }));
        }}
        onSelectChoice={() => undefined}
        onSubmit={handleSubmit}
      />

      {verification && (
        <MathProblemFeedbackBanner
          verification={verification}
          itemId={problem.id}
          itemTitle={problem.title}
          tier="verified"
          hasProceduralFamily={false}
          hasNextItem={selectedIdx < RUST_DESIGN_FLOWCHART_LABS.length - 1}
          onGenerateVariation={() => undefined}
          onNextItem={() =>
            setSelectedIdx((i) => Math.min(RUST_DESIGN_FLOWCHART_LABS.length - 1, i + 1))
          }
          onSoloRetry={() => {
            setDraftById((prev) => ({ ...prev, [problem.id]: '' }));
            setVerificationById((prev) => ({ ...prev, [problem.id]: null }));
          }}
        />
      )}
    </div>
  );
});
