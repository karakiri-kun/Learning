import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

const PRECACHE_EXTENSIONS = new Set(['.js', '.css', '.woff2']);
const CORE_SHELL_PATTERN = /^(index|react-vendor|icons|rolldown-runtime)-.+\.(js|css)$/i;

export type OfflineCourseId =
  | 'rust'
  | 'ieee754'
  | 'probability'
  | 'linear-algebra'
  | 'engineering-math'
  | 'signals-systems'
  | 'microprocessor'
  | 'german-reading';

export const OFFLINE_COURSE_IDS: readonly OfflineCourseId[] = [
  'rust',
  'ieee754',
  'probability',
  'linear-algebra',
  'engineering-math',
  'signals-systems',
  'microprocessor',
  'german-reading',
];

export interface AssetSizeEntry {
  name: string;
  bytes: number;
}

export interface OfflineAssetPack {
  urls: string[];
  totalBytes: number;
}

export interface OfflineCourseManifest {
  cacheName: string;
  sharedAssets: OfflineAssetPack;
  courses: Record<OfflineCourseId, OfflineAssetPack>;
}

const SHARED_OFFLINE_PATTERNS: readonly RegExp[] = [
  /^KaTeX_.+\.woff2$/i,
  /^katex-vendor-.+\.(js|css)$/i,
  /^codemirror-(core|lang|view)-.+\.js$/i,
  /^math-(engine|eval-core|simulators|cram-engine|cram-data|faded-checks|topic-intuition|mentor-fallback)-.+\.js$/i,
  /^(MathWorkbenchWorkspace|MathTopicLessonStage|MathProblemLab|MathProblemPromptForm|MathScratchEngine|MathVisualizerWidget|MathInlineText|MathBankSection|mathCourses|mathCramPacks|mathLessonFlow|mathItemHealth|ProbabilityCramStudio|FormulaSheetModal|retention-engine|courseModuleCatalog|HomeDashboardView)-.+\.js$/i,
];

const COURSE_ASSET_PATTERNS: Readonly<Record<OfflineCourseId, readonly RegExp[]>> = {
  rust: [
    /^curriculum-(lessons|meta)-.+\.js$/i,
    /^mastery-(problem-bank|engine)-.+\.js$/i,
    /^(masteryEngine|MasteryView|CodeLabWorkspace|LessonChapterRail|lessonMissions)-.+\.js$/i,
    /^rust-(procedural|reference-cards|toolchain|verifiers)-.+\.js$/i,
    /^(RustBitwiseLab|RustCourseLobbyView|rustKcGraphData|rustKcIndex|RustTraceInspectorPanel|RustWorkbenchRuntime)-.+\.js$/i,
  ],
  ieee754: [
    /^math-ieee754-data-.+\.js$/i,
    /^(Ieee754VisualizerBundle|Ieee754BitLab)-.+\.js$/i,
  ],
  probability: [
    /^math-probability-data-.+\.js$/i,
    /^ProbabilityVisualizerBundle-.+\.js$/i,
  ],
  'linear-algebra': [
    /^math-linalg-data-.+\.js$/i,
    /^(LinearAlgebraVisualizerBundle|EigenSvdCanvasLab)-.+\.js$/i,
  ],
  'engineering-math': [
    /^math-engmath-data-.+\.js$/i,
    /^EngineeringMathVisualizerBundle-.+\.js$/i,
  ],
  'signals-systems': [
    /^math-signals-data-.+\.js$/i,
    /^(SignalsVisualizerBundle|PoleZeroStepLab)-.+\.js$/i,
  ],
  microprocessor: [
    /^math-microprocessor-data-.+\.js$/i,
    /^(MicroprocessorVisualizerBundle|CpuPipelineCacheLab)-.+\.js$/i,
  ],
  'german-reading': [
    /^math-german-reading-data-.+\.js$/i,
    /^(GermanReadingVisualizerBundle|GermanCustomReaderModal|GermanDeclensionMatrixLab|GermanShadowingPanel|germanSpeech)-.+\.js$/i,
  ],
};

function matchesAny(name: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(name));
}

function finalizePack(entries: readonly AssetSizeEntry[]): OfflineAssetPack {
  const deduped = new Map<string, number>();
  for (const entry of entries) {
    const url = entry.name.startsWith('/assets/') ? entry.name : `/assets/${entry.name}`;
    if (!deduped.has(url)) {
      deduped.set(url, Math.max(0, Math.floor(entry.bytes)));
    }
  }
  const urls = Array.from(deduped.keys()).sort();
  let totalBytes = 0;
  for (const url of urls) {
    totalBytes += deduped.get(url) ?? 0;
  }
  return { urls, totalBytes };
}

/**
 * Pure helper that groups emitted dist/assets entries into shared offline assets
 * (KaTeX fonts, math/KaTeX/CodeMirror core chunks) and per-course offline packs.
 */
export function buildOfflineCourseManifest(
  cacheName: string,
  assetEntries: ReadonlyArray<AssetSizeEntry>
): OfflineCourseManifest {
  const sharedEntries = assetEntries.filter((entry) =>
    matchesAny(entry.name, SHARED_OFFLINE_PATTERNS)
  );
  const courses = {} as Record<OfflineCourseId, OfflineAssetPack>;
  for (const courseId of OFFLINE_COURSE_IDS) {
    const patterns = COURSE_ASSET_PATTERNS[courseId];
    const matched = assetEntries.filter((entry) => matchesAny(entry.name, patterns));
    courses[courseId] = finalizePack(matched);
  }
  return {
    cacheName,
    sharedAssets: finalizePack(sharedEntries),
    courses,
  };
}

/**
 * Selects only the core app shell assets for upfront Service Worker precaching.
 * Course chunks and KaTeX fonts are cached on demand via the fetch handler.
 */
export function selectCoreShellPrecacheUrls(assetFiles: readonly string[]): string[] {
  return assetFiles
    .filter((name) => CORE_SHELL_PATTERN.test(name))
    .sort()
    .map((name) => `/assets/${name}`);
}

/**
 * Zero-dependency build-time Service Worker precache & offline course manifest injector.
 * Scans emitted dist/assets/ for all JS chunks, CSS, and KaTeX .woff2 fonts
 * to compute a deterministic cache version hash, injects core shell assets into
 * dist/sw.js, and emits dist/offline-manifest.json with exact byte sizes.
 */
export function createPwaPrecachePlugin(rootDir: string): Plugin {
  return {
    name: 'mastery-pwa-precache-injector',
    apply: 'build',
    closeBundle(error?: Error): void {
      if (error) return;
      const distDir = path.resolve(rootDir, 'dist');
      const swPath = path.join(distDir, 'sw.js');
      const assetsDir = path.join(distDir, 'assets');
      if (!fs.existsSync(swPath) || !fs.existsSync(assetsDir)) return;

      const assetFiles = fs
        .readdirSync(assetsDir)
        .filter((name) => PRECACHE_EXTENSIONS.has(path.extname(name).toLowerCase()))
        .sort();
      const allAssetUrls = assetFiles.map((name) => `/assets/${name}`);
      const precacheUrls = selectCoreShellPrecacheUrls(assetFiles);
      const hash = crypto
        .createHash('sha256')
        .update(allAssetUrls.join('\n'))
        .digest('hex')
        .slice(0, 10);
      const cacheName = `mastery-workbench-${hash}`;

      const rawSw = fs.readFileSync(swPath, 'utf8');
      const updatedSw = rawSw
        .replace("'__PWA_CACHE_NAME__'", JSON.stringify(cacheName))
        .replace('/*__PWA_PRECACHE_ASSETS__*/ []', JSON.stringify(precacheUrls));
      fs.writeFileSync(swPath, updatedSw, 'utf8');

      const assetEntries: AssetSizeEntry[] = assetFiles.map((name) => ({
        name,
        bytes: fs.statSync(path.join(assetsDir, name)).size,
      }));
      const offlineManifest = buildOfflineCourseManifest(cacheName, assetEntries);
      fs.writeFileSync(
        path.join(distDir, 'offline-manifest.json'),
        `${JSON.stringify(offlineManifest, null, 2)}\n`,
        'utf8'
      );
    },
  };
}
