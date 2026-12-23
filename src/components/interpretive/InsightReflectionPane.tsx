import { useState } from 'react';
import type {
  InterpretiveTopicProgress,
  InterpretiveTopicSpec,
  OrganicUnderstandingState,
} from '../../types/interpretive.ts';
import { buildSocraticMirrorPrompt } from '../../utils/interpretive/interpretiveProgress.ts';
import { Button } from '../ui/Button';
import { SegmentedControl, type SegmentedControlOption } from '../ui/SegmentedControl';
import { SurfaceCard } from '../ui/SurfaceCard';

export interface InsightReflectionPaneProps {
  topic: InterpretiveTopicSpec;
  progress: InterpretiveTopicProgress;
  onChangeReflection: (value: string) => void;
  onChangeState: (state: Exclude<OrganicUnderstandingState, 'unseen'>) => void;
  onChangeBreakthroughSummary: (value: string) => void;
  onAskSocraticMirror?: (prompt: string) => void | Promise<void>;
  socraticMirrorResponse?: string | null;
  isSocraticMirrorLoading?: boolean;
}

const UNDERSTANDING_OPTIONS: readonly SegmentedControlOption<
  Exclude<OrganicUnderstandingState, 'unseen'>
>[] = [
  { value: 'foggy', label: 'Still Foggy', testId: 'understanding-state-foggy' },
  { value: 'unpacking', label: 'Unpacking', testId: 'understanding-state-unpacking' },
  { value: 'breakthrough', label: 'Breakthrough', testId: 'understanding-state-breakthrough' },
];

export function InsightReflectionPane({
  topic,
  progress,
  onChangeReflection,
  onChangeState,
  onChangeBreakthroughSummary,
  onAskSocraticMirror,
  socraticMirrorResponse,
  isSocraticMirrorLoading = false,
}: InsightReflectionPaneProps) {
  const [promptIndex, setPromptIndex] = useState(0);

  const prompts = topic.socraticPrompts;
  const activePrompt = prompts.length > 0 ? prompts[promptIndex % prompts.length] : null;
  const selectedState: Exclude<OrganicUnderstandingState, 'unseen'> =
    progress.state === 'unseen' ? 'unpacking' : progress.state;

  const handleCyclePrompt = () => {
    if (prompts.length <= 1) return;
    setPromptIndex((prev) => (prev + 1) % prompts.length);
  };

  const handleAskMirror = () => {
    if (!onAskSocraticMirror) return;
    const prompt = buildSocraticMirrorPrompt(
      topic,
      progress.beforeIntuition,
      progress.reflectionNote
    );
    void onAskSocraticMirror(prompt);
  };

  return (
    <SurfaceCard elevation="panel" padding="lg" className="space-y-5">
      <div>
        <p className="text-[11px] uppercase tracking-wider text-ink-muted font-medium">
          Reflection &amp; Shift
        </p>
        <p className="text-xs text-ink-secondary mt-0.5">
          Notice how your reading moved from your opening intuition to your current synthesis.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SurfaceCard elevation="inset" padding="md" className="space-y-2">
          <p className="text-[11px] uppercase tracking-wider text-ink-muted font-medium">
            Before Reading
          </p>
          <p
            data-testid="reflection-before-intuition"
            className="text-sm leading-relaxed text-ink-secondary whitespace-pre-wrap"
          >
            {progress.beforeIntuition.trim() ||
              'No opening intuition recorded yet. Jot one above before revisiting.'}
          </p>
        </SurfaceCard>

        <div className="space-y-1.5">
          <label
            htmlFor={`reflection-note-${topic.id}`}
            className="block text-[11px] uppercase tracking-wider text-ink-muted font-medium"
          >
            After / Current Synthesis
          </label>
          <textarea
            id={`reflection-note-${topic.id}`}
            data-testid="reflection-after-input"
            value={progress.reflectionNote}
            onChange={(e) => onChangeReflection(e.target.value)}
            rows={4}
            placeholder="Write what shifted, what tension stayed open, or how you now hear this passage..."
            className="w-full rounded-xl bg-surface-canvas border border-subtle px-3 py-2.5 text-sm leading-relaxed text-ink-primary placeholder:text-ink-muted focus:border-strong"
          />
        </div>
      </div>

      {activePrompt && (
        <SurfaceCard elevation="elevated" padding="md" className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-ink-muted font-medium">
              Socratic Mirror Prompt ({(promptIndex % prompts.length) + 1}/{prompts.length})
            </span>
            <div className="flex items-center gap-1.5">
              {prompts.length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  data-testid="cycle-socratic-prompt-btn"
                  onClick={handleCyclePrompt}
                >
                  Next prompt
                </Button>
              )}
              {onAskSocraticMirror && (
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="ask-socratic-mirror-btn"
                  disabled={isSocraticMirrorLoading}
                  onClick={handleAskMirror}
                >
                  {isSocraticMirrorLoading ? 'Reflecting...' : 'Ask Socratic Mirror'}
                </Button>
              )}
            </div>
          </div>
          <p data-testid="active-socratic-prompt" className="text-sm leading-relaxed text-ink-primary">
            {activePrompt}
          </p>
          {socraticMirrorResponse && (
            <p className="text-xs leading-relaxed text-ink-secondary border-t border-subtle pt-2">
              {socraticMirrorResponse}
            </p>
          )}
        </SurfaceCard>
      )}

      <div className="space-y-3 border-t border-subtle pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-ink-primary">Where does this passage sit now?</p>
            <p className="text-xs text-ink-muted">
              Marking Still Foggy schedules a gentle second reading in 3 days.
            </p>
          </div>
          <SegmentedControl
            ariaLabel="Organic understanding state"
            options={UNDERSTANDING_OPTIONS}
            value={selectedState}
            onChange={onChangeState}
            size="sm"
          />
        </div>

        {progress.state === 'breakthrough' && (
          <div className="space-y-1.5">
            <label
              htmlFor={`breakthrough-summary-${topic.id}`}
              className="block text-xs font-medium text-ink-secondary"
            >
              One-sentence breakthrough takeaway (optional)
            </label>
            <input
              id={`breakthrough-summary-${topic.id}`}
              type="text"
              data-testid="breakthrough-summary-input"
              value={progress.breakthroughSummary}
              onChange={(e) => onChangeBreakthroughSummary(e.target.value)}
              placeholder="Distill the shift that clicked for you in one sentence..."
              className="w-full rounded-lg bg-surface-canvas border border-subtle px-3 py-2 text-sm text-ink-primary placeholder:text-ink-muted focus:border-strong"
            />
          </div>
        )}
      </div>
    </SurfaceCard>
  );
}
