export type ChamberTone = 'sky' | 'amber' | 'emerald';

export interface BitPartitionChamber {
  readonly id: string;
  readonly label: string;
  readonly bitCount: number;
  readonly tone: ChamberTone;
  readonly plainRole: string;
  readonly symbolReveal: string;
}

export interface BitPartitionPreset {
  readonly id: string;
  readonly label: string;
  readonly totalBits: number;
  readonly chambers: readonly BitPartitionChamber[];
}

export interface BitPartitionStripSpec {
  readonly kind: 'bit-partition';
  readonly presets: readonly BitPartitionPreset[];
  readonly defaultPresetId: string;
}

export interface ZoneNumberLinePreset {
  readonly id: string;
  readonly label: string;
  readonly bitWidth: number;
  readonly maxCode: number;
  readonly bias: number;
  readonly defaultCode: number;
  readonly normalRangeLabel: string;
  readonly formulaReveal?: string;
}

export interface ZoneNumberLineSpec {
  readonly kind: 'zone-number-line';
  readonly presets: readonly ZoneNumberLinePreset[];
  readonly defaultPresetId: string;
  readonly showBiasShift: boolean;
}

export interface SwitchBarItem {
  readonly id: string;
  readonly label: string;
  readonly denominator: number;
}

export interface SwitchBarBuilderSpec {
  readonly kind: 'switch-bar';
  readonly leadingBase: number;
  readonly targetCeiling: number;
  readonly switches: readonly SwitchBarItem[];
  readonly exponentPower: number;
  readonly finalProductLabel: string;
  readonly formulaReveal: string;
}

export type ConceptVisualScene =
  | BitPartitionStripSpec
  | ZoneNumberLineSpec
  | SwitchBarBuilderSpec;

export interface ConceptStageSpec {
  readonly id: string;
  readonly shortLabel: string;
  readonly headline: string;
  readonly subtitle: string;
  readonly visual: ConceptVisualScene;
  readonly prompt: string;
  readonly ahaText: string;
}
