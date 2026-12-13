import type { CramDrillCard } from '../../types/cramDrill';
import { PROBABILITY_INTENSE_DRILLS } from '../courses/probability/intenseDrills';
import { LINALG_INTENSE_DRILLS } from '../courses/linalg/intenseDrills';
import { SIGNALS_INTENSE_DRILLS } from '../courses/signals/intenseDrills';

export const CRAM_INTENSE_DRILLS: Readonly<Record<string, readonly CramDrillCard[]>> = {
  ...PROBABILITY_INTENSE_DRILLS,
  ...LINALG_INTENSE_DRILLS,
  ...SIGNALS_INTENSE_DRILLS,
};
