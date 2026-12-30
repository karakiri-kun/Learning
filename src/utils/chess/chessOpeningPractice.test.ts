import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDeterministicDossierPlan } from './chessDossierCompiler.ts';
import {
  buildOpeningPracticeCoachMessages,
  extractPracticeTargetsFromStats,
  resolveDrillPracticeAction,
  type ChessOpeningPracticeTarget,
} from './chessOpeningPractice.ts';
import type { ChessAggregateStats } from './chessTypes.ts';

const BASE_STATS: ChessAggregateStats = {
  totalGames: 40,
  wins: 18,
  draws: 4,
  losses: 18,
  winRatePct: 45,
  white: { games: 20, wins: 10, draws: 2, losses: 8, winRatePct: 50 },
  black: { games: 20, wins: 8, draws: 2, losses: 10, winRatePct: 40 },
  terminations: { checkmate: 5, resignation: 10, timeout: 3, draw: 4, other: 0 },
  clockStats: {
    gamesWithClock: 40,
    timeoutLosses: 3,
    timeoutLossRatePct: 7.5,
    lowClockGames: 6,
  },
  topOpenings: [
    {
      key: 'B20-black',
      eco: 'B20',
      openingName: 'Sicilian Defense',
      color: 'black',
      games: 10,
      wins: 3,
      draws: 1,
      losses: 6,
      winRatePct: 30,
      sampleLineSans: ['e4', 'c5', 'Nf3', 'd6'],
    },
    {
      key: 'C50-white',
      eco: 'C50',
      openingName: 'Italian Game',
      color: 'white',
      games: 8,
      wins: 3,
      draws: 0,
      losses: 5,
      winRatePct: 38,
      sampleLineSans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
    },
    {
      key: 'A00-white',
      eco: 'A00',
      openingName: 'Short Line Opening',
      color: 'white',
      games: 5,
      wins: 0,
      draws: 0,
      losses: 5,
      winRatePct: 0,
      sampleLineSans: ['d4'],
    },
    {
      key: 'D00-black',
      eco: 'D00',
      openingName: 'Queen Pawn Game',
      color: 'black',
      games: 6,
      wins: 2,
      draws: 0,
      losses: 4,
      winRatePct: 33,
      sampleLineSans: ['d4', 'd5', 'Bf4'],
    },
    {
      key: 'C00-black',
      eco: 'C00',
      openingName: 'French Defense',
      color: 'black',
      games: 7,
      wins: 5,
      draws: 0,
      losses: 2,
      winRatePct: 71,
      sampleLineSans: ['e4', 'e6', 'd4', 'd5'],
    },
  ],
};

test('extractPracticeTargetsFromStats ranks leaky openings with >= 2 plies and caps at 3', () => {
  const targets = extractPracticeTargetsFromStats(BASE_STATS, 'Fix opening leaks');
  assert.equal(targets.length, 3);
  assert.equal(targets[0]?.eco, 'B20');
  assert.equal(targets[0]?.userColor, 'black');
  assert.equal(targets[0]?.goalSummary, 'Fix opening leaks');
  assert.equal(targets[1]?.eco, 'C50');
  assert.equal(targets[2]?.eco, 'D00');
  assert.ok(targets.every((t) => t.targetLineSans.length >= 2));
});

test('extractPracticeTargetsFromStats filters to openings cited in dossierMarkdown', () => {
  const dossierStats: ChessAggregateStats = {
    ...BASE_STATS,
    topOpenings: [
      ...BASE_STATS.topOpenings,
      {
        key: 'B23-white',
        eco: 'B23',
        openingName: 'Closed Sicilian',
        color: 'white',
        games: 9,
        wins: 3,
        draws: 1,
        losses: 5,
        winRatePct: 33,
        sampleLineSans: ['e4', 'c5', 'Nc3', 'Nc6'],
      },
    ],
  };
  const dossierMarkdown =
    'Your biggest leak is the Closed Sicilian (B23) as White. Focus on Nc3 plans.';
  const matched = extractPracticeTargetsFromStats(
    dossierStats,
    'Fix opening leaks',
    dossierMarkdown
  );
  assert.equal(matched.length, 1);
  assert.equal(matched[0]?.eco, 'B23');
});

test('extractPracticeTargetsFromStats expands QGA abbreviation and avoids generic gambit false matches', () => {
  const dossierStats: ChessAggregateStats = {
    ...BASE_STATS,
    topOpenings: [
      {
        key: 'D20-white',
        eco: 'D20',
        openingName: "Queen's Gambit Accepted",
        color: 'white',
        games: 8,
        wins: 2,
        draws: 1,
        losses: 5,
        winRatePct: 25,
        sampleLineSans: ['d4', 'd5', 'c4', 'dxc4'],
      },
      {
        key: 'B23-white',
        eco: 'B23',
        openingName: 'Closed Sicilian',
        color: 'white',
        games: 7,
        wins: 2,
        draws: 0,
        losses: 5,
        winRatePct: 29,
        sampleLineSans: ['e4', 'c5', 'Nc3', 'Nc6'],
      },
      {
        key: 'A40-white',
        eco: 'A40',
        openingName: 'Englund Gambit',
        color: 'white',
        games: 6,
        wins: 1,
        draws: 0,
        losses: 5,
        winRatePct: 17,
        sampleLineSans: ['d4', 'e5', 'dxe5', 'Nc6'],
      },
    ],
  };
  const dossierMarkdown =
    'Prioritize repairing the QGA Central Variation and the Closed Sicilian this week.';
  const matched = extractPracticeTargetsFromStats(
    dossierStats,
    'Fix opening leaks',
    dossierMarkdown
  );
  assert.deepEqual(
    matched.map((t) => t.eco).sort(),
    ['B23', 'D20']
  );
});

test('buildOpeningPracticeCoachMessages grounds prompts and bounds chat history to 6 messages', () => {
  const target: ChessOpeningPracticeTarget = {
    eco: 'B20',
    openingName: 'Sicilian Defense',
    userColor: 'black',
    targetLineSans: ['e4', 'c5', 'Nf3', 'd6'],
    winRatePct: 30,
    games: 10,
    losses: 6,
  };
  const longHistory = Array.from({ length: 10 }, (_, idx) => ({
    role: (idx % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
    content: `msg-${idx}`,
  }));

  const messages = buildOpeningPracticeCoachMessages({
    target,
    currentFen: 'rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2',
    playedSans: ['e4', 'c5', 'Nf3'],
    evalCp: 35,
    repCount: 1,
    targetReps: 3,
    chatHistory: longHistory,
    userQuestion: 'What is my main plan here?',
  });

  // 2 system messages + 6 bounded history + 1 user question = 9
  assert.equal(messages.length, 9);
  assert.match(String(messages[0]?.content ?? ''), /PERSPECTIVE LOCK/);
  assert.match(String(messages[0]?.content ?? ''), /ORACLE GROUNDING/);
  assert.match(String(messages[0]?.content ?? ''), /Black/);
  assert.match(String(messages[1]?.content ?? ''), /Rep 1\/3/);
  assert.match(String(messages[1]?.content ?? ''), /\+0\.35/);
  assert.equal(messages[2]?.content, 'msg-4');
  assert.equal(messages[7]?.content, 'msg-9');
  assert.equal(messages[8]?.content, 'What is my main plan here?');
});

test('resolveDrillPracticeAction maps exact opening drills, tactical drills, and avoids Englund false match', () => {
  const candidates: ChessOpeningPracticeTarget[] = [
    {
      eco: 'A40',
      openingName: 'Englund Gambit',
      userColor: 'white',
      targetLineSans: ['d4', 'e5', 'dxe5', 'Nc6'],
      winRatePct: 17,
      games: 6,
      losses: 5,
    },
    {
      eco: 'D20',
      openingName: "Queen's Gambit Accepted",
      userColor: 'white',
      targetLineSans: ['d4', 'd5', 'c4', 'dxc4'],
      winRatePct: 25,
      games: 8,
      losses: 5,
    },
    {
      eco: 'B23',
      openingName: 'Closed Sicilian',
      userColor: 'white',
      targetLineSans: ['e4', 'c5', 'Nc3', 'Nc6'],
      winRatePct: 29,
      games: 7,
      losses: 5,
    },
  ];

  const qgaAction = resolveDrillPracticeAction(
    { title: 'Central Tension Maintenance', detail: 'QGA Central Variation' },
    candidates
  );
  assert.equal(qgaAction?.kind, 'opening');
  assert.equal(qgaAction?.target.eco, 'D20');

  const sicilianAction = resolveDrillPracticeAction(
    { title: 'Sicilian Structural Defense', detail: 'Closed Sicilian' },
    candidates
  );
  assert.equal(sicilianAction?.kind, 'opening');
  assert.equal(sicilianAction?.target.eco, 'B23');

  const tacticalAction = resolveDrillPracticeAction(
    { title: 'Tactical Pattern Recognition', detail: 'Daily blunder check and motifs' },
    candidates
  );
  assert.deepEqual(tacticalAction, { kind: 'puzzles' });

  const unrelatedAction = resolveDrillPracticeAction(
    { title: 'Gambit Mental Reset', detail: 'Stay calm after move 1' },
    candidates
  );
  assert.equal(unrelatedAction, null);

  const kingSafetyWithTargets = resolveDrillPracticeAction(
    { title: 'King Safety & Early Castling', detail: 'Castle before move 10' },
    candidates
  );
  assert.equal(kingSafetyWithTargets?.kind, 'opening');
  assert.equal(kingSafetyWithTargets?.target.eco, 'A40');

  const kingSafetyNoTargets = resolveDrillPracticeAction(
    { title: 'King Safety & Early Castling', detail: 'Castle before move 10' },
    []
  );
  assert.deepEqual(kingSafetyNoTargets, { kind: 'puzzles' });

  const clockAction = resolveDrillPracticeAction(
    { title: 'Clock & Time-Management Discipline', detail: 'Avoid <30s scrambles' },
    candidates
  );
  assert.deepEqual(clockAction, { kind: 'puzzles' });

  const conversionAction = resolveDrillPracticeAction(
    { title: 'Middlegame Conversion', detail: 'Convert winning positions cleanly' },
    candidates
  );
  assert.deepEqual(conversionAction, { kind: 'puzzles' });
});

test('every drill from buildDeterministicDossierPlan resolves to a non-null interactive action', () => {
  const candidates = extractPracticeTargetsFromStats(BASE_STATS, 'Fix opening leaks');
  const plan = buildDeterministicDossierPlan({ stats: BASE_STATS });
  assert.ok(plan.drills.length >= 3);
  for (const drill of plan.drills) {
    const action = resolveDrillPracticeAction(
      { title: drill.title, detail: drill.rationale },
      candidates
    );
    assert.notEqual(action, null, `Expected non-null action for drill "${drill.title}"`);
  }
});
