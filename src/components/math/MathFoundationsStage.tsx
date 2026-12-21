import { memo, useCallback, useEffect } from 'react';
import type {
  FoundationsChapterId,
  LessonChapterId,
} from '../../utils/math/foundationsEngine';
import { useFoundationMission } from '../../hooks/useFoundationMission';
import { CourseFoundationsPrimer } from './CourseFoundationsPrimer';
import {
  getFoundationLabEntry,
  type FoundationLabRegistryEntry,
} from './foundationLabRegistry';
import { LessonDiscoveryBar } from './LessonDiscoveryBar';

export type { FoundationsChapterId };

interface MathFoundationsStageProps {
  moduleId: string;
  chapterId: FoundationsChapterId;
  onChapterComplete: (id: LessonChapterId) => void;
  onPendingChange?: (pending: boolean) => void;
}

interface ActiveFoundationLabRunnerProps {
  entry: FoundationLabRegistryEntry<unknown>;
  moduleId: string;
  onChapterComplete: (id: LessonChapterId) => void;
  onPendingChange?: (pending: boolean) => void;
}

/**
 * Mounts a single active `useFoundationMission` state machine for whichever
 * declarative registry entry is currently displayed, keyed by `${moduleId}:${entry.id}`.
 */
const ActiveFoundationLabRunner = memo(function ActiveFoundationLabRunner({
  entry,
  moduleId,
  onChapterComplete,
  onPendingChange,
}: ActiveFoundationLabRunnerProps) {
  const handleComplete = useCallback(
    () => onChapterComplete(entry.id),
    [entry.id, onChapterComplete]
  );

  const ctrl = useFoundationMission({
    resetKey: `${moduleId}:${entry.id}`,
    initialValue: entry.initialValue,
    missions: entry.missions,
    onAllComplete: handleComplete,
    generateEndlessMission: entry.generateEndless,
  });

  useEffect(() => {
    onPendingChange?.(!ctrl.allComplete);
  }, [ctrl.allComplete, onPendingChange]);

  const LabComponent = entry.Component;

  return (
    <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5 space-y-4">
      <LabComponent ctrl={ctrl} moduleId={moduleId} />
      <LessonDiscoveryBar
        totalMissions={ctrl.totalMissions}
        missionIdx={ctrl.missionIdx}
        missionSolved={ctrl.missionSolved}
        allComplete={ctrl.allComplete}
        prompt={ctrl.prompt}
        ahaText={ctrl.ahaText}
        completeText={entry.completeText}
        endlessMode={ctrl.endlessMode}
        endlessStreak={ctrl.endlessStreak}
        canStartEndless={ctrl.canStartEndless}
        onReveal={ctrl.onReveal}
        onAdvance={ctrl.onAdvance}
        onReplay={ctrl.onReplay}
        onStartEndless={ctrl.onStartEndless}
      />
    </div>
  );
});

/**
 * Self-contained interactive Foundations stage for ground-zero chapters across all courses.
 * Driven entirely by `FOUNDATION_LAB_REGISTRY` so only 1 mission hook mounts at a time
 * and new courses plug in with a single registry entry.
 */
export const MathFoundationsStage = memo(function MathFoundationsStage({
  moduleId,
  chapterId,
  onChapterComplete,
  onPendingChange,
}: MathFoundationsStageProps) {
  useEffect(() => {
    if (chapterId === 'found-primer') {
      onPendingChange?.(false);
    }
  }, [chapterId, onPendingChange]);

  if (chapterId === 'found-primer') {
    return (
      <div className="rounded-2xl bg-[#0D1119] border border-white/[0.08] p-3.5 sm:p-5">
        <CourseFoundationsPrimer
          moduleId={moduleId}
          onPrimerExplored={() => onChapterComplete('found-primer')}
        />
      </div>
    );
  }

  const entry = getFoundationLabEntry(chapterId);
  if (!entry) {
    return null;
  }

  return (
    <ActiveFoundationLabRunner
      key={`${moduleId}:${entry.id}`}
      entry={entry}
      moduleId={moduleId}
      onChapterComplete={onChapterComplete}
      onPendingChange={onPendingChange}
    />
  );
});
