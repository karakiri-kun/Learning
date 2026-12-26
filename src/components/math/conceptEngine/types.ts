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
  readonly unitLabel?: string;
  readonly chamberUnit?: string;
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

export interface ZoneNumberLineCopy {
  readonly leftChip: string;
  readonly midChip: string;
  readonly rightChip: string;
  readonly leftTitle: string;
  readonly leftDetail: string;
  readonly midTitle: string;
  readonly midDetail: string;
  readonly rightTitle: string;
  readonly rightDetail: string;
  readonly hideLeadingBitPill?: boolean;
}

export interface ZoneNumberLineSpec {
  readonly kind: 'zone-number-line';
  readonly presets: readonly ZoneNumberLinePreset[];
  readonly defaultPresetId: string;
  readonly showBiasShift: boolean;
  readonly zoneCopy?: ZoneNumberLineCopy;
}

export interface SwitchBarItem {
  readonly id: string;
  readonly label: string;
  readonly denominator: number;
}

export interface SwitchBarCopy {
  readonly headerText: string;
  readonly anchorLabel?: string;
  readonly anchorSubLabel?: string;
  readonly hideAnchor?: boolean;
  readonly readoutLabel: string;
  readonly readoutAllOnNote: string;
  readonly readoutDefaultNote: string;
  readonly valueMultiplier?: number;
  readonly valueUnit?: string;
}

export interface SwitchBarBuilderSpec {
  readonly kind: 'switch-bar';
  readonly leadingBase: number;
  readonly targetCeiling: number;
  readonly switches: readonly SwitchBarItem[];
  readonly exponentPower: number;
  readonly finalProductLabel: string;
  readonly formulaReveal: string;
  readonly switchCopy?: SwitchBarCopy;
}

export interface DecisionFlowCase {
  readonly id: string;
  readonly inputLabel: string;
  readonly ruleHeadline: string;
  readonly outputValue: string;
  readonly tone: 'sky' | 'amber' | 'emerald' | 'rose';
  readonly plainWhy: string;
  readonly formalRule?: string;
}

export interface DecisionFlowSpec {
  readonly kind: 'decision-flow';
  readonly promptLabel?: string;
  readonly cases: readonly DecisionFlowCase[];
}

export interface SymbolOverlayItem {
  readonly id: string;
  readonly visualChip: string;
  readonly tone: 'sky' | 'amber' | 'emerald' | 'rose';
  readonly plainMeaning: string;
  readonly formalSymbol: string;
  readonly example?: string;
}

export interface SymbolOverlaySpec {
  readonly kind: 'symbol-overlay';
  readonly promptLabel?: string;
  readonly items: readonly SymbolOverlayItem[];
}

export interface OutcomeGridScenario {
  readonly id: string;
  readonly label: string;
  readonly totalCells: number;
  readonly cols: number;
  readonly highlightA: number;
  readonly highlightB: number;
  readonly overlapAB: number;
  readonly labelA: string;
  readonly labelB: string;
  readonly defaultZoomB?: boolean;
  readonly plainTakeaway: string;
  readonly formalOverlay?: string;
}

export interface OutcomeGridSpec {
  readonly kind: 'outcome-grid';
  readonly promptLabel?: string;
  readonly scenarios: readonly OutcomeGridScenario[];
}

export interface TransformPlotPreset {
  readonly id: string;
  readonly label: string;
  readonly mode: 'wave' | 'vector-2d';
  readonly transformKind:
    | 'shift'
    | 'scale-time'
    | 'scale-amp'
    | 'frequency'
    | 'damping'
    | 'sample'
    | 'scale'
    | 'rotate'
    | 'shear'
    | 'collapse';
  readonly paramLabel: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly defaultValue: number;
  readonly unit?: string;
  readonly plainTakeaway: string;
  readonly formalOverlay?: string;
}

export interface TransformPlotSpec {
  readonly kind: 'transform-plot';
  readonly promptLabel?: string;
  readonly presets: readonly TransformPlotPreset[];
}

export interface AssemblyPipelineChoice {
  readonly id: string;
  readonly label: string;
  readonly isCorrect: boolean;
  readonly feedback: string;
}

export interface AssemblyPipelineStep {
  readonly id: string;
  readonly stepLabel: string;
  readonly sourceCallback: string;
  readonly prompt: string;
  readonly choices: readonly AssemblyPipelineChoice[];
  readonly outputChip: string;
  readonly tone: 'sky' | 'amber' | 'emerald' | 'rose';
}

export interface AssemblyPipelineChamber {
  readonly label: string;
  readonly value: string;
  readonly tone: 'sky' | 'amber' | 'emerald' | 'rose';
  readonly stepId: string;
}

export interface AssemblyPipelinePreset {
  readonly id: string;
  readonly label: string;
  readonly inputLabel: string;
  readonly goalSummary: string;
  readonly steps: readonly AssemblyPipelineStep[];
  readonly finalArtifactLabel: string;
  readonly finalChambers: readonly AssemblyPipelineChamber[];
  readonly formalFormula?: string;
}

export interface AssemblyPipelineSpec {
  readonly kind: 'assembly-pipeline';
  readonly promptLabel?: string;
  readonly presets: readonly AssemblyPipelinePreset[];
}

export interface PoleZeroStepSpec {
  readonly kind: 'pole-zero-step';
  readonly promptLabel?: string;
  readonly defaultDomain?: 's' | 'z';
  readonly defaultSigma?: number;
  readonly defaultOmegaD?: number;
  readonly defaultRadius?: number;
  readonly defaultThetaDeg?: number;
  readonly focusCaption?: string;
}

export interface EigenSvdCanvasSpec {
  readonly kind: 'eigen-svd-canvas';
  readonly promptLabel?: string;
  readonly defaultMatrix?: readonly [number, number, number, number];
  readonly focusCaption?: string;
}

export interface CpuPipelineCacheSpec {
  readonly kind: 'cpu-pipeline-cache';
  readonly promptLabel?: string;
  readonly defaultTab?: 'pipeline' | 'cache';
  readonly defaultForwarding?: boolean;
  readonly defaultCacheMode?: 'direct' | '2-way';
  readonly focusCaption?: string;
}

export interface GermanDeclensionMatrixSpec {
  readonly kind: 'german-declension-matrix';
  readonly promptLabel?: string;
  readonly defaultDeterminer?: 'der-word' | 'ein-word' | 'strong-adj';
  readonly defaultHighlightForm?: string;
  readonly focusCaption?: string;
}

export type ConceptVisualScene =
  | BitPartitionStripSpec
  | ZoneNumberLineSpec
  | SwitchBarBuilderSpec
  | DecisionFlowSpec
  | SymbolOverlaySpec
  | OutcomeGridSpec
  | TransformPlotSpec
  | AssemblyPipelineSpec
  | PoleZeroStepSpec
  | EigenSvdCanvasSpec
  | CpuPipelineCacheSpec
  | GermanDeclensionMatrixSpec;

export interface ConceptStageSpec {
  readonly id: string;
  readonly shortLabel: string;
  readonly headline: string;
  readonly subtitle: string;
  readonly visual: ConceptVisualScene;
  readonly prompt: string;
  readonly ahaText: string;
}

export interface ModuleConceptSequence {
  readonly moduleId: string;
  readonly shortLabel: string;
  readonly headline: string;
  readonly subtitle: string;
  readonly stages: readonly ConceptStageSpec[];
}
