import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {createPwaPrecachePlugin} from './scripts/vitePwaPrecachePlugin.ts';
import {circularChunkImportGuard} from './scripts/viteChunkCycleGuard.ts';
import {createKatexWoff2OnlyPlugin} from './scripts/viteKatexWoff2Plugin.ts';

export default defineConfig(({command}) => {
  if (command === 'build' && process.env.NODE_ENV !== 'production') {
    process.env.NODE_ENV = 'production';
  }
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'omit-oversized-ort-wasm',
        apply: 'build',
        generateBundle(_options, bundle) {
          for (const [fileName, asset] of Object.entries(bundle)) {
            if (
              asset.type === 'asset' &&
              /ort-wasm-.*\.wasm$/i.test(fileName) &&
              asset.source &&
              (typeof asset.source === 'string' ? asset.source.length : asset.source.byteLength) >
                20 * 1024 * 1024
            ) {
              delete bundle[fileName];
            }
          }
        },
      },
      createKatexWoff2OnlyPlugin(),
      createPwaPrecachePlugin(import.meta.dirname),
      circularChunkImportGuard(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    worker: {
      format: 'es',
    },
    build: {
      rollupOptions: {
        output: {
          // # EVOLVE-BLOCK-START: vite-chunk-topology
          codeSplitting: {
            groups: [
              // Keep lazy-quarantined modules in their own natural dynamic-import chunks
              {
                name: 'codemirror-view',
                priority: 30,
                test: (rawId) => rawId.replace(/\\/g, '/').includes('node_modules/@codemirror/view'),
              },
              {
                name: 'codemirror-core',
                priority: 29,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('node_modules/@codemirror/state') ||
                    id.includes('node_modules/@codemirror/commands')
                  );
                },
              },
              {
                name: 'codemirror-lang',
                priority: 28,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return id.includes('node_modules/@codemirror') || id.includes('node_modules/@lezer');
                },
              },
              {
                name: 'katex-vendor',
                priority: 25,
                test: (rawId) => rawId.replace(/\\/g, '/').includes('node_modules/katex'),
              },
              {
                name: 'icons',
                priority: 24,
                test: (rawId) => rawId.replace(/\\/g, '/').includes('node_modules/lucide-react'),
              },
              {
                name: 'react-vendor',
                priority: 23,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('node_modules/react-dom') ||
                    id.includes('node_modules/react/') ||
                    id.includes('node_modules/scheduler')
                  );
                },
              },
              {
                name: 'math-engmath-data',
                priority: 20,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/data/courses/engMath/') ||
                    id.includes('/src/utils/math/cramGenerators/engMath') ||
                    id.includes('/src/utils/math/proceduralBlitzTemplatesEngMath')
                  );
                },
              },
              {
                name: 'math-german-reading-data',
                priority: 20,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/data/courses/germanReading/') ||
                    id.includes('/src/utils/math/cramGenerators/germanReading') ||
                    id.includes('/src/utils/math/proceduralBlitzTemplatesGermanReading')
                  );
                },
              },
              {
                name: 'math-microprocessor-data',
                priority: 20,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/data/courses/microprocessor/') ||
                    id.includes('/src/utils/math/cramGenerators/microprocessor') ||
                    id.includes('/src/utils/math/proceduralBlitzTemplatesMicroprocessor')
                  );
                },
              },
              {
                name: 'math-ieee754-data',
                priority: 20,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    (id.includes('/src/data/courses/ieee754/') &&
                      !id.includes('/src/data/courses/ieee754/ieeeM1ConceptSequence')) ||
                    id.includes('/src/utils/math/cramGenerators/ieee754') ||
                    id.includes('/src/utils/math/proceduralBlitzTemplatesIeee')
                  );
                },
              },
              {
                name: 'math-probability-data',
                priority: 20,
                test: (rawId) => rawId.replace(/\\/g, '/').includes('/src/data/courses/probability/'),
              },
              {
                name: 'math-signals-data',
                priority: 20,
                test: (rawId) => rawId.replace(/\\/g, '/').includes('/src/data/courses/signals/'),
              },
              {
                name: 'math-linalg-data',
                priority: 20,
                test: (rawId) => rawId.replace(/\\/g, '/').includes('/src/data/courses/linalg/'),
              },
              {
                name: 'math-faded-checks',
                priority: 20,
                includeDependenciesRecursively: false,
                test: (rawId) =>
                  rawId.replace(/\\/g, '/').includes('/src/data/courses/fadedExampleChecksData'),
              },
              {
                name: 'math-topic-intuition',
                priority: 20,
                includeDependenciesRecursively: false,
                test: (rawId) =>
                  rawId.replace(/\\/g, '/').includes('/src/data/courses/mathTopicIntuitionData'),
              },
              {
                name: 'math-cram-data',
                priority: 18,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return id.includes('/src/data/math/') || id.includes('/src/utils/math/cramGenerators/');
                },
              },
              {
                name: 'rust-reference-cards',
                priority: 16,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/data/rustcQuickCards') ||
                    id.includes('/src/data/rustQuirks') ||
                    id.includes('/src/data/lessons/rustConceptRegistry') ||
                    id.includes('/src/data/lessons/rust1To7Concepts') ||
                    id.includes('/src/data/lessons/rust8To14Concepts')
                  );
                },
              },
              {
                name: 'curriculum-meta',
                priority: 16,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/data/lessonMetaIndex') ||
                    id.includes('/src/data/curriculumCache') ||
                    id.includes('/src/data/curriculumManifest') ||
                    id.includes('/src/data/lessons/rules') ||
                    id.includes('/src/data/lessons/forbiddenRules') ||
                    id.includes('/src/data/mastery/metadata') ||
                    id.includes('/src/data/mastery/problemBankIndex') ||
                    id.includes('/src/data/microSkillGraph') ||
                    id.includes('/src/utils/specGuard') ||
                    id.includes('/src/utils/rustcParser') ||
                    id.includes('/src/utils/mentorHistorySanitizer')
                  );
                },
              },
              {
                name: 'curriculum-lessons',
                priority: 15,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    (id.includes('/src/data/lessons/') &&
                      !id.includes('/src/data/lessons/rustConceptRegistry') &&
                      !id.includes('/src/data/lessons/rust1To7Concepts') &&
                      !id.includes('/src/data/lessons/rust8To14Concepts') &&
                      !id.includes('/src/data/lessons/rules') &&
                      !id.includes('/src/data/lessons/forbiddenRules')) ||
                    id.endsWith('/src/data/curriculum.ts') ||
                    id.endsWith('/src/data/lessonRegistry.ts')
                  );
                },
              },
              {
                name: 'mastery-problem-bank',
                priority: 15,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    (id.includes('/src/data/mastery/') &&
                      !id.includes('/src/data/mastery/metadata') &&
                      !id.includes('/src/data/mastery/problemBankIndex')) ||
                    id.includes('/src/data/problemBankDb') ||
                    id.includes('/src/data/masteryBank')
                  );
                },
              },
              {
                name: 'core-primitives',
                priority: 26,
                minSize: 0,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/utils/seededPrimitives') ||
                    id.includes('/src/utils/lruCache') ||
                    id.includes('/src/utils/codeCacheKey') ||
                    id.includes('/src/utils/rustLineLexical') ||
                    id.includes('/src/utils/rustLexer') ||
                    id.includes('/src/utils/rustFormatter') ||
                    id.includes('/src/data/courses/mathCourseMeta') ||
                    id.includes('/src/data/courseSummaryCatalog') ||
                    id.includes('/src/utils/i18n')
                  );
                },
              },
              {
                name: 'local-llm-client',
                priority: 26,
                minSize: 0,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/utils/ai/localLlmClient') ||
                    id.includes('/shared/openAiStream')
                  );
                },
              },
              {
                name: 'math-mentor-fallback',
                priority: 26,
                minSize: 0,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/utils/mentor/mathMentorFallback') ||
                    id.includes('/shared/mathMentorFallback')
                  );
                },
              },
              {
                name: 'rust-toolchain',
                priority: 14,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/utils/rustPreFlight') ||
                    id.includes('/src/utils/rustLineMasker') ||
                    id.includes('/src/utils/preflight/')
                  );
                },
              },
              {
                name: 'rust-procedural',
                priority: 14,
                includeDependenciesRecursively: false,
                test: (rawId) => rawId.replace(/\\/g, '/').includes('/src/utils/rust/'),
              },
              {
                name: 'rust-verifiers',
                priority: 14,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/utils/verifiers/') ||
                    id.includes('/src/utils/taskVerifier')
                  );
                },
              },
              {
                name: 'mastery-engine',
                priority: 13,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    (id.includes('/src/utils/mastery/') &&
                      !id.includes('/src/utils/mastery/sprintEngine') &&
                      (!id.includes('/src/utils/mastery/camp/') ||
                        id.includes('/src/utils/mastery/camp/campTypes') ||
                        id.includes('/src/utils/mastery/camp/campFrontierSanitizer'))) ||
                    id.includes('/src/utils/curriculumIntegrity') ||
                    id.includes('/src/utils/migration/')
                  );
                },
              },
              {
                name: 'mentor-guide',
                priority: 12,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    (id.includes('/src/utils/mentor/') &&
                      !id.includes('/src/utils/mentor/mathMentorFallback')) ||
                    id.includes('/src/utils/interactiveGuideEngine') ||
                    (id.includes('/src/utils/guide') && !id.includes('/src/utils/guideCalmCopy')) ||
                    id.includes('/src/utils/nextBestAction') ||
                    id.includes('/src/utils/masteryGateDirective')
                  );
                },
              },
              {
                name: 'math-progress-core',
                priority: 25,
                minSize: 0,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/utils/math/mathProgressMerge') ||
                    id.includes('/src/utils/math/cramBktMastery')
                  );
                },
              },
              {
                name: 'retention-engine',
                priority: 12,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/utils/fsrs/fsrsEngine') ||
                    id.includes('/src/utils/fsrs/fsrsGradeMapper') ||
                    id.includes('/src/utils/fsrs/fsrsRuntime') ||
                    id.includes('/src/utils/fsrs/fsrsStorage') ||
                    id.includes('/src/utils/fsrs/fsrsPlannerBridge') ||
                    id.includes('/src/utils/diagnostics/mockExamHistory')
                  );
                },
              },
              {
                name: 'math-eval-core',
                priority: 14,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/utils/math/mathComputePrimitives') ||
                    id.includes('/src/utils/math/mathFunctions') ||
                    id.includes('/src/utils/math/safeMathEvaluator') ||
                    id.includes('/src/utils/math/complexMathEvaluator')
                  );
                },
              },
              {
                name: 'math-simulators',
                priority: 13,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/utils/math/designConstraintVerifier') ||
                    id.includes('/src/utils/math/flowchartSimulator') ||
                    id.includes('/src/utils/math/signalFlowEvaluator') ||
                    id.includes('/src/utils/visualizers/') ||
                    id.includes('/src/utils/math/scratch/')
                  );
                },
              },
              {
                name: 'math-cram-engine',
                priority: 12,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/utils/math/proceduralBlitz') ||
                    id.includes('/src/utils/math/probabilityCramEngine') ||
                    id.includes('/src/utils/math/proceduralRetentionAdapter') ||
                    (id.includes('/src/utils/math/cram') &&
                      !id.includes('/src/utils/math/cramBktMastery') &&
                      !id.includes('/src/utils/math/cramGenerators/')) ||
                    (id.includes('/src/utils/diagnostics/') &&
                      !id.includes('/src/utils/diagnostics/mockExamHistory') &&
                      !id.includes('/src/utils/diagnostics/metacognitiveDiagnostics'))
                  );
                },
              },
              {
                name: 'math-engine',
                priority: 11,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/utils/math/') &&
                    !id.includes('/src/utils/math/mathProgressMerge') &&
                    !id.includes('/src/utils/math/cramBktMastery') &&
                    !id.includes('/src/utils/math/fadedExampleChecks') &&
                    !id.includes('/src/utils/math/mathTopicIntuition')
                  );
                },
              },
              {
                name: 'mastery-camp-ui',
                priority: 10,
                test: (rawId) => rawId.replace(/\\/g, '/').includes('/src/components/mastery/camp/'),
              },
              {
                name: 'gcal-sync-engine',
                priority: 12,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/utils/googleCalendarSync') ||
                    id.includes('/src/utils/idempotentSyncEngine')
                  );
                },
              },
              {
                name: 'progress-backup-engine',
                priority: 12,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/utils/progressBackup') ||
                    id.includes('/src/utils/plannerBackup')
                  );
                },
              },
              {
                name: 'planner-state',
                priority: 12,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/hooks/useStudyPlanner') ||
                    id.includes('/src/hooks/planner/') ||
                    id.includes('/src/utils/planner/') ||
                    id.includes('/src/utils/plannerProgressSync') ||
                    id.includes('/src/utils/studyPlannerEngine')
                  );
                },
              },
              {
                name: 'planner-ui',
                priority: 10,
                includeDependenciesRecursively: false,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/components/planner/') &&
                    !id.includes('/src/components/planner/NotificationCenterPopover') &&
                    !id.includes('/src/components/planner/NotificationToastStack')
                  );
                },
              },
              {
                name: 'workbench-state',
                priority: 9,
                test: (rawId) => {
                  const id = rawId.replace(/\\/g, '/');
                  return (
                    id.includes('/src/context/WorkbenchContext') ||
                    id.includes('/src/context/workbenchSlices') ||
                    id.includes('/src/context/workbenchStore') ||
                    id.includes('/src/context/workbenchLightShell') ||
                    id.includes('/src/context/workbenchLightSummary') ||
                    id.includes('/src/context/plannerAndCloudSlices') ||
                    id.includes('/src/context/courseHubContext') ||
                    id.includes('/src/context/governanceContext') ||
                    id.includes('/src/context/focusAudioContext') ||
                    id.includes('/src/context/useWorkbenchLayout') ||
                    id.includes('/src/context/useSplitBarDrag') ||
                    id.includes('/src/hooks/useCourseHub') ||
                    id.includes('/src/hooks/useCloudSync') ||
                    id.includes('/src/hooks/useCloudItemActions') ||
                    id.includes('/src/hooks/useGovernanceRuntime') ||
                    id.includes('/src/hooks/useWorkbenchUrlSync') ||
                    id.includes('/src/hooks/useDebouncedStorage') ||
                    id.includes('/src/hooks/useLanguage') ||
                    id.includes('/src/hooks/useAudioMute') ||
                    id.includes('/src/hooks/usePwaInstallUpdate') ||
                    id.includes('/src/hooks/progress/courseDisplayMeta')
                  );
                },
              },
            ],
          },
          // # EVOLVE-BLOCK-END: vite-chunk-topology
        },
      },
    },
    server: {
      // Allow AI Studio / Cloud Run reverse-proxy hostnames (e.g. ais-dev-*.run.app)
      allowedHosts: true,
      // HMR & stray WS port 24678 are disabled in AI Studio via DISABLE_HMR or behind the Nginx proxy container.
      hmr: !(
        process.env.DISABLE_HMR === 'true' ||
        (Boolean(process.env.NGINX_PORT) && process.env.ENABLE_HMR !== 'true')
      ),
      ws:
        process.env.DISABLE_HMR === 'true' ||
        (Boolean(process.env.NGINX_PORT) && process.env.ENABLE_HMR !== 'true')
          ? false
          : undefined,
      // Disable file watching in AI Studio containers to prevent RAM bloat and restart stalls.
      watch:
        process.env.DISABLE_HMR === 'true' ||
        (Boolean(process.env.NGINX_PORT) && process.env.ENABLE_HMR !== 'true')
          ? null
          : {},
    },
  };
});
