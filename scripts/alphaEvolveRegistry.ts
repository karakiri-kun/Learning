export interface EvolveBlockSpec {
  id: 'predict-question-ranker' | 'camp-kc-selector' | 'preflight-fast-checks' | 'quirk-rustc-trigger' | 'vite-chunk-topology';
  filePath: string;
  axis: 'pedagogical-scheduler' | 'preflight-linter' | 'candidate-verifier' | 'bundle-topology';
  objective: string;
}

export const EVOLVE_BLOCK_REGISTRY: readonly EvolveBlockSpec[] = [
  {
    id: 'predict-question-ranker',
    filePath: 'src/utils/mastery/predictFilters.ts',
    axis: 'pedagogical-scheduler',
    objective: 'Maximize atomic micro-skill (KC) diversity in top-3 ranked Predict questions per lesson while prioritizing unproven KCs over already-passed items.',
  },
  {
    id: 'camp-kc-selector',
    filePath: 'src/utils/mastery/camp/campRoundPlanner.ts',
    axis: 'pedagogical-scheduler',
    objective: 'Strictly align Training Camp challenge selection with the target atomic microSkillId (and same-lesson sibling KCs when a format pool lacks that exact KC).',
  },
  {
    id: 'preflight-fast-checks',
    filePath: 'src/utils/rustPreFlight.ts',
    axis: 'preflight-linter',
    objective: 'Maximize median ops/sec throughput of 0ms keystroke pre-flight linting while maintaining 1.000 F1 across both training and held-out validation corpora.',
  },
  {
    id: 'quirk-rustc-trigger',
    filePath: 'scripts/alphaEvolveCandidateChecks.ts',
    axis: 'candidate-verifier',
    objective: 'Maximize true F1 on both training and held-out quirk questions when deciding whether a learner query warrants a 1-turn empirical rustc verification.',
  },
  {
    id: 'vite-chunk-topology',
    filePath: 'vite.config.ts',
    axis: 'bundle-topology',
    objective: 'Keep every production JS chunk under 500 kB and the entry index chunk under 450 kB while preserving 100% lazy SDK quarantine.',
  },
];
