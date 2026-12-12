import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import http from 'node:http';
import https from 'node:https';

export const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';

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
  return execFileSync('playwright-cli', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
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
  assert.equal(typeof health.startedAt, 'string', 'Expected /api/health to expose startedAt timestamp');
  assert.equal(typeof health.startedAtMs, 'number', 'Expected /api/health to expose startedAtMs timestamp');

  const telemetryRes = await fetch(`${BASE_URL}/api/telemetry`);
  assert.equal(telemetryRes.status, 200, 'Expected loopback /api/telemetry HTTP 200');
  const telemetry = await telemetryRes.json();
  assert.equal(telemetry.ok, true);
  assert.equal(typeof telemetry.ai?.uptimeMs, 'number');

  const bankStatsRes = await fetch(`${BASE_URL}/api/problem-bank/stats`);
  assert.equal(bankStatsRes.status, 200, 'Expected /api/problem-bank/stats HTTP 200');
  assert.match(
    bankStatsRes.headers.get('cache-control') || '',
    /public,\s*max-age=300/,
    'Expected public Cache-Control on /api/problem-bank/stats'
  );
  const bankStatsEtag = bankStatsRes.headers.get('etag');
  assert.ok(bankStatsEtag && bankStatsEtag.startsWith('W/"pb-'), 'Expected weak ETag on /api/problem-bank/stats');
  const bankStatsPayload = await bankStatsRes.json();
  assert.equal(bankStatsPayload.ok, true);
  assert.equal(bankStatsPayload.stats?.totalMicroSkills, 42, 'Expected 42 atomic micro-skills');
  assert.equal(bankStatsPayload.stats?.totalProblems, 260, 'Expected 260 indexed problem bank records');
  assert.equal(bankStatsPayload.stats?.byModality?.['coding-drill'], 60, 'Expected 60 curated coding drills');

  const bankQueryRes = await fetch(`${BASE_URL}/api/problem-bank?lessonId=1&microSkillId=kc-l1-2`);
  assert.equal(bankQueryRes.status, 200, 'Expected /api/problem-bank query HTTP 200');
  const bankQueryEtag = bankQueryRes.headers.get('etag');
  assert.ok(bankQueryEtag && bankQueryEtag.startsWith('W/"pb-'), 'Expected weak ETag on /api/problem-bank');
  const bankQueryPayload = await bankQueryRes.json();
  assert.equal(bankQueryPayload.ok, true);
  assert.equal(bankQueryPayload.microSkills?.[0]?.code, 'KC 1.2');
  assert.equal('items' in bankQueryPayload, false, 'Expected duplicate items alias to be removed');
  assert.ok(bankQueryPayload.records?.length >= 2, 'Expected problem bank records for KC 1.2');

  const bankQuery304Res = await fetch(`${BASE_URL}/api/problem-bank?lessonId=1&microSkillId=kc-l1-2`, {
    headers: { 'If-None-Match': bankQueryEtag },
  });
  assert.equal(bankQuery304Res.status, 304, 'Expected HTTP 304 Not Modified for matching ETag');
}
