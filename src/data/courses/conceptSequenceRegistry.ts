import type { ModuleConceptSequence } from '../../components/math/conceptEngine/types';
import type { LessonChapterSpec } from '../../utils/math/foundationsEngine';
import { IEEE_M2_TO_M5_CONCEPT_SEQUENCES } from './ieee754/ieeeM2ToM5Concepts';
import { IEEE_M6_TO_M10_CONCEPT_SEQUENCES } from './ieee754/ieeeM6ToM10Concepts';
import { PROB_M1_TO_M5_CONCEPT_SEQUENCES } from './probability/probM1ToM5Concepts';
import { PROB_M6_TO_M10_CONCEPT_SEQUENCES } from './probability/probM6ToM10Concepts';
import { MP_M1_TO_M5_CONCEPT_SEQUENCES } from './microprocessor/mpM1ToM5Concepts';
import { MP_M6_TO_M9_CONCEPT_SEQUENCES } from './microprocessor/mpM6ToM9Concepts';
import { SNS_M1_TO_M6_CONCEPT_SEQUENCES } from './signals/snsM1ToM6Concepts';
import { SNS_M7_TO_M11_CONCEPT_SEQUENCES } from './signals/snsM7ToM11Concepts';
import { LA_M1_TO_M5_CONCEPT_SEQUENCES } from './linalg/laM1ToM5Concepts';
import { LA_M6_TO_M10_CONCEPT_SEQUENCES } from './linalg/laM6ToM10Concepts';
import { EM_M1_TO_M6_CONCEPT_SEQUENCES } from './engMath/emM1ToM6Concepts';
import { EM_M7_TO_M12_CONCEPT_SEQUENCES } from './engMath/emM7ToM12Concepts';

export const CONCEPT_SEQUENCE_REGISTRY: readonly ModuleConceptSequence[] = [
  ...IEEE_M2_TO_M5_CONCEPT_SEQUENCES,
  ...IEEE_M6_TO_M10_CONCEPT_SEQUENCES,
  ...PROB_M1_TO_M5_CONCEPT_SEQUENCES,
  ...PROB_M6_TO_M10_CONCEPT_SEQUENCES,
  ...MP_M1_TO_M5_CONCEPT_SEQUENCES,
  ...MP_M6_TO_M9_CONCEPT_SEQUENCES,
  ...SNS_M1_TO_M6_CONCEPT_SEQUENCES,
  ...SNS_M7_TO_M11_CONCEPT_SEQUENCES,
  ...LA_M1_TO_M5_CONCEPT_SEQUENCES,
  ...LA_M6_TO_M10_CONCEPT_SEQUENCES,
  ...EM_M1_TO_M6_CONCEPT_SEQUENCES,
  ...EM_M7_TO_M12_CONCEPT_SEQUENCES,
];

const SEQUENCE_BY_MODULE = new Map<string, ModuleConceptSequence>(
  CONCEPT_SEQUENCE_REGISTRY.map((seq) => [seq.moduleId, seq])
);

export function getConceptSequenceForModule(moduleId: string): ModuleConceptSequence | null {
  return SEQUENCE_BY_MODULE.get(moduleId) ?? null;
}

export function getConceptSequenceBridgeChapter(moduleId: string): LessonChapterSpec | null {
  const seq = SEQUENCE_BY_MODULE.get(moduleId);
  if (!seq) return null;
  return {
    id: 'bridge',
    label: seq.shortLabel,
    shortLabel: seq.shortLabel,
    headline: seq.headline,
    subtitle: seq.subtitle,
    nextCtaLabel: 'Continue to Lab',
  };
}

/**
 * Merges a module's static bridge chapters with its declarative visual concept sequence,
 * upgrading existing `bridge` headlines to plain English and injecting a `bridge` chapter
 * for modules (such as `ieee-m3` and `ieee-m4`) that previously had none.
 */
export function mergeBridgeChaptersWithConceptSequence(
  moduleId: string,
  existingChapters: readonly LessonChapterSpec[]
): readonly LessonChapterSpec[] {
  const seq = SEQUENCE_BY_MODULE.get(moduleId);
  if (!seq) return existingChapters;
  if (existingChapters.length > 0) {
    return existingChapters.map((ch) =>
      ch.id === 'bridge'
        ? { ...ch, shortLabel: seq.shortLabel, headline: seq.headline, subtitle: seq.subtitle }
        : ch
    );
  }
  const injected = getConceptSequenceBridgeChapter(moduleId);
  return injected ? [injected] : existingChapters;
}
