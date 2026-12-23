export type OrganicUnderstandingState = 'unseen' | 'foggy' | 'unpacking' | 'breakthrough';

export interface PassageGloss {
  readonly id: string;
  readonly phrase: string;
  readonly plainContext: string;
  readonly tensionNote: string;
}

export interface TensionLens {
  readonly id: string;
  readonly label: string;
  readonly question: string;
  readonly angle: string;
}

export interface InterpretivePassage {
  readonly id: string;
  readonly title: string;
  readonly sourceCitation: string;
  readonly paragraphs: readonly string[];
  readonly glosses: readonly PassageGloss[];
}

export interface InterpretiveTopicSpec {
  readonly id: string;
  readonly number: number;
  readonly title: string;
  readonly subtitle: string;
  readonly openingIntuitionPrompt: string;
  readonly passage: InterpretivePassage;
  readonly lenses: readonly TensionLens[];
  readonly socraticPrompts: readonly string[];
}

export interface InterpretiveCourseSpec {
  readonly courseId: string;
  readonly title: string;
  readonly epistemology: 'interpretive';
  readonly description: string;
  readonly topics: readonly InterpretiveTopicSpec[];
}

export interface InterpretiveTopicProgress {
  beforeIntuition: string;
  reflectionNote: string;
  breakthroughSummary: string;
  state: OrganicUnderstandingState;
  openedGlossIds: string[];
  updatedAtIso: string;
  revisitAfterIso: string | null;
}

export type InterpretiveCourseProgressMap = Record<string, InterpretiveTopicProgress>;
