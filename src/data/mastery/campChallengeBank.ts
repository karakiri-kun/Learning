import {
  CAMP_NUANCE_BY_ID,
  CAMP_NUANCES,
  type CampChallengeBase,
  type CampExactRecallChallenge,
  type CampExplainWhyChallenge,
  type CampInteractiveChallenge,
  type CampInteractiveFormat,
  type CampNuanceSpec,
  type CampSpotFaultChallenge,
  type CampVerdictChallenge,
} from './camp/campNuances.ts';
import {
  SCALAR_EXACT_RECALL,
  SCALAR_EXPLAIN_WHY,
  SCALAR_SPOT_FAULT,
  SCALAR_VERDICT_BLITZ,
} from './camp/campScalarChallenges.ts';
import {
  COMPOUND_EXACT_RECALL,
  COMPOUND_EXPLAIN_WHY,
  COMPOUND_SPOT_FAULT,
  COMPOUND_VERDICT_BLITZ,
} from './camp/campCompoundChallenges.ts';
import {
  OPERATOR_EXACT_RECALL,
  OPERATOR_EXPLAIN_WHY,
  OPERATOR_SPOT_FAULT,
  OPERATOR_VERDICT_BLITZ,
} from './camp/campOperatorChallenges.ts';
import {
  IEEE754_EXACT_RECALL,
  IEEE754_EXPLAIN_WHY,
  IEEE754_SPOT_FAULT,
  IEEE754_VERDICT_BLITZ,
} from './camp/campIeee754Challenges.ts';
import {
  EXPANDED_EXACT_RECALL,
  EXPANDED_VERDICT_BLITZ,
} from './camp/expandedCampDiagnostics.ts';
import {
  CURATED_BUG_SURGERY,
  CURATED_WRITE_SCRATCH,
  pickFallbackCodingDrill,
  type CampCuratedCodingDrill,
} from './camp/campCuratedCodingDrills.ts';

export {
  CAMP_NUANCE_BY_ID,
  CAMP_NUANCES,
  CURATED_BUG_SURGERY,
  CURATED_WRITE_SCRATCH,
  pickFallbackCodingDrill,
  type CampChallengeBase,
  type CampCuratedCodingDrill,
  type CampExactRecallChallenge,
  type CampExplainWhyChallenge,
  type CampInteractiveChallenge,
  type CampInteractiveFormat,
  type CampNuanceSpec,
  type CampSpotFaultChallenge,
  type CampVerdictChallenge,
};

export const CURATED_VERDICT_BLITZ: readonly CampVerdictChallenge[] = [
  ...SCALAR_VERDICT_BLITZ,
  ...COMPOUND_VERDICT_BLITZ,
  ...OPERATOR_VERDICT_BLITZ,
  ...IEEE754_VERDICT_BLITZ,
  ...EXPANDED_VERDICT_BLITZ,
];

export const CURATED_EXACT_RECALL: readonly CampExactRecallChallenge[] = [
  ...SCALAR_EXACT_RECALL,
  ...COMPOUND_EXACT_RECALL,
  ...OPERATOR_EXACT_RECALL,
  ...IEEE754_EXACT_RECALL,
  ...EXPANDED_EXACT_RECALL,
];

export const CURATED_SPOT_FAULT: readonly CampSpotFaultChallenge[] = [
  ...SCALAR_SPOT_FAULT,
  ...COMPOUND_SPOT_FAULT,
  ...OPERATOR_SPOT_FAULT,
  ...IEEE754_SPOT_FAULT,
];

export const CURATED_EXPLAIN_WHY: readonly CampExplainWhyChallenge[] = [
  ...SCALAR_EXPLAIN_WHY,
  ...COMPOUND_EXPLAIN_WHY,
  ...OPERATOR_EXPLAIN_WHY,
  ...IEEE754_EXPLAIN_WHY,
];
