import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {createPwaPrecachePlugin} from './scripts/vitePwaPrecachePlugin.ts';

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
      createPwaPrecachePlugin(import.meta.dirname),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          // # EVOLVE-BLOCK-START: vite-chunk-topology
          codeSplitting: {
            includeDependenciesRecursively: false,
            groups: [
              {
                name(rawId) {
                  const id = rawId.replace(/\\/g, '/');
                  if (id.includes('node_modules/@codemirror/view')) {
                    return 'codemirror-view';
                  }
                  if (
                    id.includes('node_modules/@codemirror/state') ||
                    id.includes('node_modules/@codemirror/commands')
                  ) {
                    return 'codemirror-core';
                  }
                  if (id.includes('node_modules/@codemirror') || id.includes('node_modules/@lezer')) {
                    return 'codemirror-lang';
                  }
                  if (
                    id.includes('node_modules/@firebase/firestore') ||
                    id.includes('node_modules/firebase/firestore')
                  ) {
                    return 'firebase-firestore';
                  }
                  if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
                    return 'firebase-auth';
                  }
                  if (id.includes('node_modules/katex')) {
                    return 'katex-vendor';
                  }
                  if (id.includes('node_modules/lucide-react')) {
                    return 'icons';
                  }
                  if (
                    id.includes('node_modules/react-dom') ||
                    id.includes('node_modules/react/') ||
                    id.includes('node_modules/scheduler')
                  ) {
                    return 'react-vendor';
                  }
                  // Keep lazy-quarantined modules in their own natural dynamic-import chunks
                  if (
                    id.includes('/src/utils/googleCalendarClient') ||
                    id.includes('/src/utils/cloudSyncClient') ||
                    id.includes('/src/utils/governance/governanceCloudClient') ||
                    id.includes('/src/components/governance/GovernanceConsoleModal') ||
                    id.includes('/src/components/CurriculumRulesModal')
                  ) {
                    return null;
                  }
                  if (
                    id.includes('/src/data/lessons/') ||
                    id.includes('/src/data/curriculum') ||
                    id.includes('/src/data/lessonRegistry') ||
                    id.includes('/src/data/rustcQuickCards') ||
                    id.includes('/src/data/rustQuirks')
                  ) {
                    return 'curriculum-lessons';
                  }
                  if (
                    id.includes('/src/data/mastery/') ||
                    id.includes('/src/data/microSkillGraph') ||
                    id.includes('/src/data/problemBankDb') ||
                    id.includes('/src/data/unifiedProblemBankDb') ||
                    id.includes('/src/data/masteryBank')
                  ) {
                    return 'mastery-problem-bank';
                  }
                  if (
                    id.includes('/src/utils/mastery/') ||
                    id.includes('/src/utils/verifiers/') ||
                    id.includes('/src/utils/drillHarness') ||
                    id.includes('/src/utils/curriculumIntegrity') ||
                    id.includes('/src/utils/migration/')
                  ) {
                    return 'mastery-engine';
                  }
                  if (id.includes('/src/utils/rust/')) {
                    return 'rust-procedural';
                  }
                  if (
                    id.includes('/src/utils/rustPreFlight') ||
                    id.includes('/src/utils/rustFormatter') ||
                    id.includes('/src/utils/rustLexer') ||
                    id.includes('/src/utils/rustLineMasker') ||
                    id.includes('/src/utils/preflight/')
                  ) {
                    return 'rust-toolchain';
                  }
                  if (
                    id.includes('/src/utils/mentor/') ||
                    id.includes('/src/utils/interactiveGuideEngine') ||
                    id.includes('/src/utils/guide')
                  ) {
                    return 'mentor-guide';
                  }
                  if (id.includes('/src/data/courses/probability/')) {
                    return 'math-probability-data';
                  }
                  if (id.includes('/src/data/courses/signals/')) {
                    return 'math-signals-data';
                  }
                  if (id.includes('/src/data/courses/linalg/')) {
                    return 'math-linalg-data';
                  }
                  if (
                    id.includes('/src/data/courses/ieee754/') ||
                    id.includes('/src/utils/math/cramGenerators/ieee754') ||
                    id.includes('/src/utils/math/proceduralBlitzTemplatesIeee')
                  ) {
                    return 'math-ieee754-data';
                  }
                  if (
                    id.includes('/src/data/courses/microprocessor/') ||
                    id.includes('/src/utils/math/cramGenerators/microprocessor') ||
                    id.includes('/src/utils/math/proceduralBlitzTemplatesMicroprocessor')
                  ) {
                    return 'math-microprocessor-data';
                  }
                  if (
                    id.includes('/src/data/courses/engMath/') ||
                    id.includes('/src/utils/math/cramGenerators/engMath') ||
                    id.includes('/src/utils/math/proceduralBlitzTemplatesEngMath')
                  ) {
                    return 'math-engmath-data';
                  }
                  if (
                    id.includes('/src/data/math/') ||
                    id.includes('/src/utils/math/cramGenerators/')
                  ) {
                    return 'math-cram-data';
                  }
                  if (
                    id.includes('/src/utils/fsrs/') ||
                    id.includes('/src/utils/diagnostics/')
                  ) {
                    return 'retention-engine';
                  }
                  if (id.includes('/src/utils/math/')) {
                    return 'math-engine';
                  }
                  if (id.includes('/src/components/mastery/camp/')) {
                    return 'mastery-camp-ui';
                  }
                  if (id.includes('/src/context/') || id.includes('/src/hooks/')) {
                    return 'workbench-state';
                  }
                  if (
                    id.includes('/src/components/planner/') ||
                    id.includes('/src/hooks/planner/') ||
                    id.includes('/src/utils/studyPlannerEngine') ||
                    id.includes('/src/utils/googleCalendarSync') ||
                    id.includes('/src/utils/plannerBackup') ||
                    id.includes('/src/utils/idempotentSyncEngine')
                  ) {
                    return 'planner-engine';
                  }
                  return null;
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
