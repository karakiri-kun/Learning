import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AI_CAPABILITY_METRICS_KEY,
  MAX_CAPABILITY_SAMPLES,
  auditDossierOutputQuality,
  clearAiCapabilitySamples,
  loadAiCapabilitySamples,
  recordAiCapabilitySample,
  summarizeAiCapabilities,
} from './aiCapabilityMetrics.ts';

function installMockLocalStorage(): void {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, String(value));
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
      clear: () => {
        store.clear();
      },
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() {
        return store.size;
      },
    } satisfies Storage,
  });
}

const CLEAN_DOSSIER_MD = [
  '### Executive Diagnosis',
  'Focus on tactical alertness before committing moves.',
  '### 3 Priority Training Drills',
  '1. **Opening lines:** 20 min/day',
  '2. **Tactics:** 10 puzzles/day',
  '3. **Endgames:** 30 min twice a week',
  '### Opening Focus',
  'Review Sicilian Najdorf structures.',
  '### In-Game Checklist',
  'Check forcing moves before playing.',
].join('\n');

test('auditDossierOutputQuality scores 100% with 0 flags on a clean dossier', () => {
  const drills = [
    { timeEstimate: { sessionMinutes: 20, sessionsPerWeek: 7, weeklyMinutes: 140, cadenceLabel: '20m × 7/wk' } },
    { timeEstimate: { sessionMinutes: 15, sessionsPerWeek: 7, weeklyMinutes: 105, cadenceLabel: '15m × 7/wk' } },
    { timeEstimate: { sessionMinutes: 30, sessionsPerWeek: 2, weeklyMinutes: 60, cadenceLabel: '30m × 2/wk' } },
  ];
  const audit = auditDossierOutputQuality(CLEAN_DOSSIER_MD, 6, drills);
  assert.equal(audit.structureScorePct, 100);
  assert.deepEqual(audit.groundingFlags, []);
});

test('auditDossierOutputQuality flags post-move blunder check, missing cadence, and over-budget', () => {
  const badMd = '### Executive Diagnosis\nAsk: after I move, did I blunder?';
  const unscheduled = [{ timeEstimate: null }];
  const missingAudit = auditDossierOutputQuality(badMd, 5, unscheduled);
  assert.ok(missingAudit.groundingFlags.includes('post-move-blunder-check'));
  assert.ok(missingAudit.groundingFlags.includes('missing-drill-cadence'));

  const overBudgetDrills = [
    { timeEstimate: { sessionMinutes: 90, sessionsPerWeek: 7, weeklyMinutes: 630, cadenceLabel: '90m × 7/wk' } },
  ];
  const overAudit = auditDossierOutputQuality(CLEAN_DOSSIER_MD, 5, overBudgetDrills);
  assert.ok(overAudit.groundingFlags.includes('over-weekly-budget'));
});

test('recordAiCapabilitySample enforces 30-sample rolling cap and summarizes per model', () => {
  installMockLocalStorage();
  clearAiCapabilitySamples();
  assert.equal(AI_CAPABILITY_METRICS_KEY, 'rbw_ai_capability_metrics_v1');

  for (let i = 0; i < MAX_CAPABILITY_SAMPLES + 5; i += 1) {
    recordAiCapabilitySample({
      modelLabel: 'Gemma 4 Edge',
      ok: i % 5 !== 0,
      truncated: false,
      ttftMs: 100,
      totalMs: 1000,
      outputChars: 400,
      structureScorePct: 80,
      groundingFlags: i % 2 === 0 ? [] : ['missing-drill-cadence'],
    });
  }

  const loaded = loadAiCapabilitySamples();
  assert.equal(loaded.length, MAX_CAPABILITY_SAMPLES);

  const summary = summarizeAiCapabilities(loaded);
  assert.equal(summary.length, 1);
  assert.equal(summary[0].modelLabel, 'Gemma 4 Edge');
  assert.equal(summary[0].samples, MAX_CAPABILITY_SAMPLES);
  assert.equal(summary[0].avgTtftMs, 100);
  assert.equal(summary[0].avgTotalMs, 1000);
  assert.equal(summary[0].successRatePct, 80);
  assert.equal(summary[0].groundingPassRatePct, 50);
});
