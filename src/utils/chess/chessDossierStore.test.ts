import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHESS_DOSSIER_STORE_KEY,
  clearChessDossiers,
  completeChessDossierDrillByOpening,
  deleteChessDossier,
  evaluateDossierFreshness,
  listChessDossiers,
  loadLatestChessDossier,
  parseDossierDrills,
  saveChessDossier,
  toggleChessDossierDrill,
  type ChessDossierRecord,
} from './chessDossierStore.ts';

function installMemoryLocalStorage() {
  const data = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return mockStorage;
}

function makeRecord(id: string, playerKey: string, createdAtIso: string): ChessDossierRecord {
  return {
    id,
    playerKey,
    createdAtIso,
    modelLabel: 'gemma4:e4b',
    goalSummary: 'Tactics & Calculation',
    targetRating: 1600,
    weeklyHours: 4,
    snapshot: { totalGames: 20, winRatePct: 50, whiteWinRatePct: 55, blackWinRatePct: 45 },
    markdown: [
      '### Executive Diagnosis',
      'Sharp diagnosis.',
      '### 3 Priority Training Drills',
      '1. **Endgame Rook Activity**: Practice 15 rook endgames.',
      '2. **Blunder Check Routine**: Scan checks and captures before moving.',
      '3. **Sicilian Counterplay**: Review 10 key lines.',
    ].join('\n'),
    drills: [
      { id: 'drill-1', title: 'Endgame Rook Activity', detail: 'Practice 15 rook endgames.', completed: false },
      { id: 'drill-2', title: 'Blunder Check Routine', detail: 'Scan checks and captures.', completed: false },
    ],
  };
}

test('parseDossierDrills extracts up to 3 bold and plain drills under priority section', () => {
  const md = [
    '### Executive Diagnosis',
    '1. Not a drill.',
    '### 3 Priority Training Drills',
    '1. **Opening Check**: Review 10 Sicilian lines.',
    '2. **Tactics Sprint** - 20 puzzles daily.',
    '3. Endgame Conversion Basics',
    '4. **Extra Item**: Should be ignored.',
    '### In-Game Checklist',
    '1. **Check clocks**: Never flag.',
  ].join('\n');

  const drills = parseDossierDrills(md);
  assert.equal(drills.length, 3);
  assert.deepEqual(drills[0], {
    id: 'drill-1',
    title: 'Opening Check',
    detail: 'Review 10 Sicilian lines.',
    completed: false,
  });
  assert.equal(drills[1].title, 'Tactics Sprint');
  assert.equal(drills[1].detail, '20 puzzles daily.');
  assert.equal(drills[2].title, 'Endgame Conversion Basics');
  assert.equal(drills[2].detail, '');
});

test('parseDossierDrills handles colon inside bold markers without leaking markdown', () => {
  const md = [
    '### 3 Priority Training Drills',
    '1. **Central Tension Maintenance (White Focus):** Because you struggle when Black challenges e4 early, practice keeping pawn tension for 3 moves.',
    '2. **Rook Lift Timing (Black Focus):** Convert active files before trading.',
  ].join('\n');

  const drills = parseDossierDrills(md);
  assert.equal(drills.length, 2);
  assert.equal(drills[0].title, 'Central Tension Maintenance (White Focus)');
  assert.ok(drills[0].detail.startsWith('Because you struggle'));
  assert.ok(!drills[0].title.includes('**'));
  assert.ok(!drills[0].detail.includes('**'));
});

test('saveChessDossier persists round-trip and caps history at 5 per player', () => {
  const storage = installMemoryLocalStorage();
  assert.equal(CHESS_DOSSIER_STORE_KEY, 'rbw_chess_dossiers_v1');

  for (let i = 1; i <= 7; i += 1) {
    saveChessDossier(makeRecord(`d-${i}`, 'Magnus', `2026-12-0${i}T10:00:00.000Z`));
  }

  const list = listChessDossiers('magnus');
  assert.equal(list.length, 5);
  assert.equal(list[0].id, 'd-7');
  assert.equal(list[4].id, 'd-3');
  assert.equal(loadLatestChessDossier('MAGNUS')?.id, 'd-7');
  assert.ok(storage.getItem(CHESS_DOSSIER_STORE_KEY));
});

test('toggleChessDossierDrill toggles completion and persists state', () => {
  installMemoryLocalStorage();
  saveChessDossier(makeRecord('d-1', 'hikaru', '2026-12-01T10:00:00.000Z'));

  const afterOn = toggleChessDossierDrill('hikaru', 'd-1', 'drill-1');
  assert.equal(afterOn?.drills[0].completed, true);
  assert.equal(loadLatestChessDossier('hikaru')?.drills[0].completed, true);

  const afterOff = toggleChessDossierDrill('hikaru', 'd-1', 'drill-1');
  assert.equal(afterOff?.drills[0].completed, false);
});

test('evaluateDossierFreshness detects fresh, new-games, and early-completion states', () => {
  const base = makeRecord('d-1', 'hikaru', '2026-12-01T10:00:00.000Z');
  const fresh = evaluateDossierFreshness(base, 22);
  assert.equal(fresh.isStale, false);
  assert.equal(fresh.reason, null);
  assert.equal(fresh.gamesSinceDossier, 2);
  assert.equal(fresh.label, null);

  const newGames = evaluateDossierFreshness(base, 25);
  assert.equal(newGames.isStale, true);
  assert.equal(newGames.reason, 'new-games');
  assert.equal(newGames.gamesSinceDossier, 5);
  assert.match(newGames.label ?? '', /\+5 new games/);

  const earlyDone = evaluateDossierFreshness(
    { ...base, drills: base.drills.map((d) => ({ ...d, completed: true })) },
    20
  );
  assert.equal(earlyDone.isStale, true);
  assert.equal(earlyDone.reason, 'early-completion');
  assert.match(earlyDone.label ?? '', /completed early/i);
});

test('evaluateDossierFreshness detects goal-met, weakness-resolved, and exposure-decayed', () => {
  const base: ChessDossierRecord = {
    ...makeRecord('d-retire', 'rezap14', '2026-12-01T10:00:00.000Z'),
    targetRating: 1100,
    snapshot: {
      totalGames: 20,
      winRatePct: 45,
      whiteWinRatePct: 50,
      blackWinRatePct: 40,
      estimatedRating: 1020,
      flaggedOpenings: [
        { key: 'D20:black', eco: 'D20', openingName: "Queen's Gambit Accepted", winRatePct: 33, games: 3, losses: 2 },
        { key: 'B23:black', eco: 'B23', openingName: 'Sicilian Closed', winRatePct: 25, games: 4, losses: 3 },
      ],
    },
  };

  const goalMet = evaluateDossierFreshness(base, {
    totalGames: 21,
    currentRating: 1120,
  });
  assert.equal(goalMet.isStale, true);
  assert.equal(goalMet.reason, 'goal-met');
  assert.match(goalMet.label ?? '', /1100/);

  const resolved = evaluateDossierFreshness(base, {
    totalGames: 22,
    currentRating: 1050,
    topOpenings: [
      { key: 'D20:black', eco: 'D20', openingName: "Queen's Gambit Accepted", color: 'black', games: 5, wins: 3, draws: 0, losses: 2, winRatePct: 60 },
    ],
  });
  assert.equal(resolved.isStale, true);
  assert.equal(resolved.reason, 'weakness-resolved');
  assert.match(resolved.label ?? '', /D20/);

  const decayed = evaluateDossierFreshness(base, {
    totalGames: 30,
    currentRating: 1050,
    topOpenings: [
      { key: 'C50:white', eco: 'C50', openingName: 'Italian Game', color: 'white', games: 10, wins: 4, draws: 0, losses: 6, winRatePct: 40 },
      { key: 'B01:black', eco: 'B01', openingName: 'Scandinavian', color: 'black', games: 8, wins: 3, draws: 0, losses: 5, winRatePct: 38 },
      { key: 'D00:white', eco: 'D00', openingName: 'Queen Pawn Game', color: 'white', games: 6, wins: 2, draws: 0, losses: 4, winRatePct: 33 },
      { key: 'B23:black', eco: 'B23', openingName: 'Sicilian Closed', color: 'black', games: 1, wins: 0, draws: 0, losses: 1, winRatePct: 0 },
    ],
  });
  assert.equal(decayed.isStale, true);
  assert.equal(decayed.reason, 'exposure-decayed');
  assert.match(decayed.label ?? '', /B23/);
});

test('completeChessDossierDrillByOpening marks QGA drill completed and triggers early-completion', () => {
  installMemoryLocalStorage();
  saveChessDossier({
    ...makeRecord('d-qga', 'rezap14', '2026-12-01T10:00:00.000Z'),
    drills: [
      { id: 'drill-1', title: 'Drill the QGA Defense', detail: 'Play 3 clean reps vs Black.', completed: false },
    ],
  });

  const updated = completeChessDossierDrillByOpening('rezap14', 'D20', "Queen's Gambit Accepted");
  assert.equal(updated?.drills[0].completed, true);

  const freshness = evaluateDossierFreshness(updated!, { totalGames: 20 });
  assert.equal(freshness.isStale, true);
  assert.equal(freshness.reason, 'early-completion');
});

test('deleteChessDossier removes target record and preserves other records and players', () => {
  installMemoryLocalStorage();
  saveChessDossier(makeRecord('d-1', 'hikaru', '2026-12-01T10:00:00.000Z'));
  saveChessDossier(makeRecord('d-2', 'hikaru', '2026-12-02T10:00:00.000Z'));
  saveChessDossier(makeRecord('m-1', 'magnus', '2026-12-02T10:00:00.000Z'));

  const remaining = deleteChessDossier('hikaru', 'd-2');
  assert.deepEqual(remaining.map((d) => d.id), ['d-1']);
  assert.deepEqual(listChessDossiers('magnus').map((d) => d.id), ['m-1']);

  const empty = deleteChessDossier('hikaru', 'd-1');
  assert.deepEqual(empty, []);
  assert.equal(loadLatestChessDossier('hikaru'), null);
});

test('clearChessDossiers wipes target player without touching other players', () => {
  installMemoryLocalStorage();
  saveChessDossier(makeRecord('d-1', 'hikaru', '2026-12-01T10:00:00.000Z'));
  saveChessDossier(makeRecord('d-2', 'hikaru', '2026-12-02T10:00:00.000Z'));
  saveChessDossier(makeRecord('m-1', 'magnus', '2026-12-02T10:00:00.000Z'));

  assert.deepEqual(clearChessDossiers('hikaru'), []);
  assert.deepEqual(listChessDossiers('hikaru'), []);
  assert.deepEqual(listChessDossiers('magnus').map((d) => d.id), ['m-1']);
});

test('evaluateDossierFreshness rejects false-positive weakness-resolved when unchanged at 60%', () => {
  const unchanged: ChessDossierRecord = {
    ...makeRecord('d-false-pos', 'rezap14', '2026-12-30T08:00:00.000Z'),
    snapshot: {
      totalGames: 20,
      winRatePct: 50,
      whiteWinRatePct: 50,
      blackWinRatePct: 50,
      flaggedOpenings: [
        { key: 'B27:black', eco: 'B27', openingName: 'Sicilian Hyperaccelerated', winRatePct: 60, games: 5, losses: 2 },
      ],
    },
  };

  const freshness = evaluateDossierFreshness(unchanged, {
    totalGames: 20,
    topOpenings: [
      { key: 'B27:black', eco: 'B27', openingName: 'Sicilian Hyperaccelerated', color: 'black', games: 5, wins: 3, draws: 0, losses: 2, winRatePct: 60 },
    ],
  });
  assert.equal(freshness.isStale, false);
  assert.equal(freshness.reason, null);
  assert.equal(freshness.label, null);
});

test('listChessDossiers forward-migrates legacy flaggedOpenings with winRatePct >= 50', () => {
  installMemoryLocalStorage();
  saveChessDossier({
    ...makeRecord('d-legacy-mig', 'rezap14', '2026-12-30T08:00:00.000Z'),
    snapshot: {
      totalGames: 20,
      winRatePct: 50,
      whiteWinRatePct: 50,
      blackWinRatePct: 50,
      flaggedOpenings: [
        { key: 'B27:black', eco: 'B27', openingName: 'Sicilian Hyperaccelerated', winRatePct: 60, games: 5, losses: 2 },
        { key: 'D20:black', eco: 'D20', openingName: "Queen's Gambit Accepted", winRatePct: 33, games: 3, losses: 2 },
      ],
    },
  });

  const [loaded] = listChessDossiers('rezap14');
  assert.equal(loaded.snapshot.flaggedOpenings?.length, 1);
  assert.equal(loaded.snapshot.flaggedOpenings?.[0].eco, 'D20');
});
