import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildChessDossierMarkdown,
  CHESS_TRAINING_GOAL_STORAGE_KEY,
  DEFAULT_CHESS_TRAINING_GOAL,
  formatChessGoalSummary,
  loadChessTrainingGoal,
  resolveCustomNoteDraftCommit,
  resolveTargetRatingDraftCommit,
  sanitizeChessTrainingGoal,
  saveChessTrainingGoal,
} from './chessGoals.ts';

function withMockLocalStorage(fn: () => void): void {
  const store = new Map<string, string>();
  const prev = (globalThis as { localStorage?: unknown }).localStorage;
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
  try {
    fn();
  } finally {
    (globalThis as { localStorage?: unknown }).localStorage = prev;
  }
}

test('sanitizeChessTrainingGoal clamps targetRating and trims customNote', () => {
  const low = sanitizeChessTrainingGoal({
    focus: 'fix-openings',
    targetRating: 120,
    weeklyHours: 10,
    customNote: '   Stop losing to Closed Sicilian   ',
  });
  assert.equal(low.focus, 'fix-openings');
  assert.equal(low.targetRating, 400);
  assert.equal(low.weeklyHours, 10);
  assert.equal(low.customNote, 'Stop losing to Closed Sicilian');

  const high = sanitizeChessTrainingGoal({
    focus: 'invalid-focus',
    targetRating: 4500.7,
    weeklyHours: 99,
    customNote: 'a'.repeat(200),
  });
  assert.equal(high.focus, DEFAULT_CHESS_TRAINING_GOAL.focus);
  assert.equal(high.targetRating, 3000);
  assert.equal(high.weeklyHours, DEFAULT_CHESS_TRAINING_GOAL.weeklyHours);
  assert.equal(high.customNote.length, 120);
});

test('saveChessTrainingGoal and loadChessTrainingGoal round-trip through localStorage', () => {
  withMockLocalStorage(() => {
    assert.deepEqual(loadChessTrainingGoal(), DEFAULT_CHESS_TRAINING_GOAL);

    const saved = saveChessTrainingGoal({
      focus: 'tactics-blunders',
      targetRating: 1450,
      weeklyHours: 2,
      customNote: 'Check forcing moves first',
    });
    assert.equal(saved.focus, 'tactics-blunders');
    assert.ok(globalThis.localStorage.getItem(CHESS_TRAINING_GOAL_STORAGE_KEY));

    const loaded = loadChessTrainingGoal();
    assert.deepEqual(loaded, saved);
  });
});

test('formatChessGoalSummary formats with and without target rating', () => {
  assert.equal(
    formatChessGoalSummary({
      focus: 'climb-rating',
      targetRating: null,
      weeklyHours: 5,
      customNote: '',
    }),
    'Climb Rating · 5h/wk'
  );
  assert.equal(
    formatChessGoalSummary({
      focus: 'endgame-conversion',
      targetRating: 1600,
      weeklyHours: 10,
      customNote: '',
    }),
    'Convert Endgames · Target 1600 · 10h/wk'
  );
});

test('buildChessDossierMarkdown produces structured markdown with metadata', () => {
  const md = buildChessDossierMarkdown({
    title: 'Gemma Training Dossier',
    modelLabel: 'Gemma 4 E4B',
    generatedAt: new Date('2026-12-29T12:00:00Z'),
    metadata: [
      { label: 'Goal', value: 'Climb Rating · 5h/wk' },
      { label: 'Games', value: '42' },
    ],
    body: '### Executive Diagnosis\nSolid tactics.\n',
  });
  assert.match(md, /^# Gemma Training Dossier/);
  assert.match(md, /- \*\*Generated:\*\* 2026-12-29/);
  assert.match(md, /- \*\*Model:\*\* Gemma 4 E4B/);
  assert.match(md, /- \*\*Goal:\*\* Climb Rating · 5h\/wk/);
  assert.match(md, /- \*\*Games:\*\* 42/);
  assert.match(md, /### Executive Diagnosis\nSolid tactics\./);
});

test('resolveTargetRatingDraftCommit clamps on commit and leaves empty drafts null', () => {
  assert.deepEqual(resolveTargetRatingDraftCommit('1500'), {
    targetRating: 1500,
    normalizedDraft: '1500',
  });
  assert.deepEqual(resolveTargetRatingDraftCommit('200'), {
    targetRating: 400,
    normalizedDraft: '400',
  });
  assert.deepEqual(resolveTargetRatingDraftCommit('9999'), {
    targetRating: 3000,
    normalizedDraft: '3000',
  });
  assert.deepEqual(resolveTargetRatingDraftCommit(''), {
    targetRating: null,
    normalizedDraft: '',
  });
  assert.deepEqual(resolveTargetRatingDraftCommit('   '), {
    targetRating: null,
    normalizedDraft: '',
  });
  // Intermediate typing drafts clamp only when committed, never mutating external state
  for (const draft of ['1', '15', '150']) {
    assert.deepEqual(resolveTargetRatingDraftCommit(draft), {
      targetRating: 400,
      normalizedDraft: '400',
    });
  }
});

test('resolveCustomNoteDraftCommit preserves internal spaces and trims edges only on commit', () => {
  assert.equal(
    resolveCustomNoteDraftCommit('  Stop losing to Closed Sicilian  '),
    'Stop losing to Closed Sicilian'
  );
  assert.equal(resolveCustomNoteDraftCommit('   '), '');
  assert.equal(resolveCustomNoteDraftCommit('a'.repeat(150)).length, 120);
});
