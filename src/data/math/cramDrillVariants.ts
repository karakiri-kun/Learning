import type { CramDrillCard } from '../../types/cramDrill';

export interface CramDrillVariantSpec {
  readonly relatedItemId: string;
  readonly conceptLabel: string;
  readonly transferCard: CramDrillCard;
}

import { PROBABILITY_DRILL_VARIANTS } from '../courses/probability/drillVariants';
import { LINALG_DRILL_VARIANTS } from '../courses/linalg/drillVariants';
import { SIGNALS_DRILL_VARIANTS } from '../courses/signals/drillVariants';

export const CRAM_DRILL_VARIANTS: Readonly<Record<string, CramDrillVariantSpec>> = {
  ...PROBABILITY_DRILL_VARIANTS,
  ...LINALG_DRILL_VARIANTS,
  ...SIGNALS_DRILL_VARIANTS,
};
