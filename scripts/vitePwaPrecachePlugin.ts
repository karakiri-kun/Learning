import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

const PRECACHE_EXTENSIONS = new Set(['.js', '.css', '.woff2']);

/**
 * Zero-dependency build-time Service Worker precache injector.
 * Scans emitted dist/assets/ for all JS chunks, CSS, and KaTeX .woff2 fonts,
 * computes a deterministic cache version hash, and injects them into dist/sw.js.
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
      const precacheUrls = assetFiles.map((name) => `/assets/${name}`);
      const hash = crypto
        .createHash('sha256')
        .update(precacheUrls.join('\n'))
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
