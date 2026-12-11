import type {
  DecisionTreeNode,
  ProbabilityCramStage,
} from '../data/courses/probability/cramData';
import type {
  DistributionBlitzItem,
  GuidedStageLessonSpec,
} from '../data/courses/probability/cramLessonsData';
import type { MathModuleSpec } from './course';

export interface CramBreakTakeaway {
  readonly headline: string;
  readonly takeaway: string;
  readonly nextLabel: string;
}

export interface CramFeynmanPrompt {
  readonly question: string;
  readonly keywords: readonly string[];
  readonly modelAnswer: string;
}

export interface CramMockSetupCopy {
  readonly recognitionScope: string;
  readonly quickBlitzStages: string;
  readonly fullSimTitle: string;
}

export type MathCramCourseId = 'probability' | 'signals-systems' | 'linear-algebra' | 'ieee754';

export interface MathCramPack {
  readonly courseId: MathCramCourseId;
  readonly shortLabel: string;
  readonly courseCodeLabel: string;
  readonly accentColor: string;
  readonly storagePrefix: string;
  readonly planTitle: string;
  readonly courseRangeLabel: string;
  readonly subtitle: string;
  readonly fastTrackBannerCopy: string;
  readonly mockSetupCopy: CramMockSetupCopy;
  readonly finderTitle: string;
  readonly finderDescription: string;
  readonly blitzTitle: string;
  readonly blitzDescription: string;
  readonly stageShortNames: Readonly<Record<number, string>>;
  readonly modules: readonly MathModuleSpec[];
  readonly stages: readonly ProbabilityCramStage[];
  readonly guidedLessons: Readonly<Record<string, GuidedStageLessonSpec>>;
  readonly decisionTreeRootId: string;
  readonly decisionTree: Readonly<Record<string, DecisionTreeNode>>;
  readonly blitzItems: readonly DistributionBlitzItem[];
  readonly breakTakeaways: Readonly<Record<number, CramBreakTakeaway>>;
  readonly feynmanPrompts: Readonly<Record<number, CramFeynmanPrompt>>;
}
