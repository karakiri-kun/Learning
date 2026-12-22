import { memo, useEffect, useState } from 'react';
import { SurfaceCard } from '../../ui/SurfaceCard';
import { ConceptSequenceRunner } from './ConceptSequenceRunner';
import type { ModuleConceptSequence } from './types';

interface ConceptSequenceBridgeCardProps {
  sequence: ModuleConceptSequence;
  onComplete?: () => void;
  onPendingChange?: (pending: boolean) => void;
}

/**
 * Stateful card wrapper that mounts a module's declarative visual concept sequence
 * inside the calm lesson canvas and marks the chapter complete once the learner
 * visits the final stage.
 */
export const ConceptSequenceBridgeCard = memo(function ConceptSequenceBridgeCard({
  sequence,
  onComplete,
  onPendingChange,
}: ConceptSequenceBridgeCardProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const lastIdx = Math.max(0, sequence.stages.length - 1);

  useEffect(() => {
    if (sequence.stages.length <= 1) {
      onComplete?.();
    }
  }, [onComplete, sequence.stages.length]);

  useEffect(() => {
    onPendingChange?.(activeIdx < sequence.stages.length - 1);
  }, [activeIdx, onPendingChange, sequence.stages.length]);

  const handleChangeIdx = (nextIdx: number) => {
    const clamped = Math.min(Math.max(0, nextIdx), lastIdx);
    setActiveIdx(clamped);
    if (clamped >= lastIdx) {
      onComplete?.();
    }
  };

  return (
    <SurfaceCard
      elevation="panel"
      padding="none"
      data-testid={`concept-sequence-bridge-${sequence.moduleId}`}
      className="p-3.5 sm:p-5"
    >
      <ConceptSequenceRunner
        stages={sequence.stages}
        activeIdx={activeIdx}
        onChangeIdx={handleChangeIdx}
      />
    </SurfaceCard>
  );
});
