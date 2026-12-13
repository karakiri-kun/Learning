export interface CramDrillChoice {
  readonly id: string;
  readonly label: string;
}

export interface CramDrillCard {
  readonly id: string;
  readonly kind: 'intuition' | 'trap' | 'mental-math';
  readonly tag: string;
  readonly prompt: string;
  readonly choices: readonly CramDrillChoice[];
  readonly correctId: string;
  readonly why: string;
  readonly glossaryTip?: string;
  /** Present on spawned transfer-check variants; points back to the base card ID. */
  readonly transferForId?: string;
}
