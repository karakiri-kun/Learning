import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

const PRECACHE_EXTENSIONS = new Set(['.js', '.css', '.woff2']);
const CORE_SHELL_PATTERN = /^(index|react-vendor|icons|rolldown-runtime)-.+\.(js|css)$/i;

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
 * Zero-dependency build-time Service Worker precache injector.
 * Scans emitted dist/assets/ for all JS chunks, CSS, and KaTeX .woff2 fonts
 * to compute a deterministic cache version hash, then injects only core shell
 * assets into dist/sw.js so heavy chunks and fonts cache on demand.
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
    },
  };
}
