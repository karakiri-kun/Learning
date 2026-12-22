import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';

export const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';
export const PLAYWRIGHT_BROWSER = process.env.E2E_PLAYWRIGHT_BROWSER || 'chromium';

function resolvePlaywrightBin() {
  if (process.platform !== 'win32') {
    return { file: 'playwright-cli', prefixArgs: [], useShell: false };
  }
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathDirs) {
    const cmdPath = path.join(dir, 'playwright-cli.cmd');
    if (fs.existsSync(cmdPath)) {
      const jsPath = path.join(dir, 'node_modules', '@playwright', 'cli', 'playwright-cli.js');
      if (fs.existsSync(jsPath)) {
        return { file: process.execPath, prefixArgs: [jsPath], useShell: false };
      }
      return { file: cmdPath, prefixArgs: [], useShell: true };
    }
  }
  return { file: 'playwright-cli.cmd', prefixArgs: [], useShell: true };
}

const PLAYWRIGHT_BIN = resolvePlaywrightBin();

export function fetchHeadersFresh(urlString) {
  const url = new URL(urlString);
  const mod = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const req = mod.request(url, { method: 'GET', agent: false }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.headers));
    });
    req.on('error', reject);
    req.end();
  });
}

export function pw(...args) {
  return execFileSync(PLAYWRIGHT_BIN.file, [...PLAYWRIGHT_BIN.prefixArgs, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: PLAYWRIGHT_BIN.useShell,
  });
}

export function pwEval(fnSource) {
  const out = pw('eval', fnSource);
  const match = out.match(/### Result\s*\n([\s\S]*?)(?:\n### |\s*$)/);
  if (!match) return out.trim();
  const raw = match[1].trim();
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export async function runSmokeApiChecks() {
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  assert.equal(healthRes.status, 200, 'Expected /api/health HTTP 200');
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.equal(health.aiProvider, 'local-only', 'Expected /api/health aiProvider to be local-only');
  assert.equal(typeof health.startedAt, 'string', 'Expected /api/health to expose startedAt timestamp');
  assert.equal(typeof health.startedAtMs, 'number', 'Expected /api/health to expose startedAtMs timestamp');

  const capsRes = await fetch(`${BASE_URL}/api/runtime/capabilities`);
  assert.equal(capsRes.status, 200, 'Expected /api/runtime/capabilities HTTP 200');
  assert.match(
    capsRes.headers.get('cache-control') || '',
    /no-store/,
    'Expected no-store Cache-Control on /api/runtime/capabilities'
  );
  const caps = await capsRes.json();
  assert.equal(caps.ok, true);
  assert.equal(caps.aiProvider, 'local-only', 'Expected /api/runtime/capabilities aiProvider to be local-only');

  const notFoundRes = await fetch(`${BASE_URL}/api/nonexistent-route`);
  assert.equal(notFoundRes.status, 404, 'Expected unknown /api/* route to return HTTP 404');
  assert.match(
    notFoundRes.headers.get('content-type') || '',
    /application\/json/,
    'Expected JSON 404 response on unknown /api/* route'
  );
  const notFound = await notFoundRes.json();
  assert.equal(notFound.error, 'API route not found.');
}
