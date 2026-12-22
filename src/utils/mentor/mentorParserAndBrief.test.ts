import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeterministicMentorFallback,
  cleanMentorStreamingPreview,
  normalizeMentorCitations,
  parseMentorStreamOutput,
  sanitizeStoredMentorMessages,
  validateMentorActions,
} from '../mentorEngine.ts';
import { validateProgressBackup } from '../progressBackup.ts';
import { clampOutputText, LruCache } from '../lruCache.ts';
import { hasBalancedRustDelimiters } from '../specGuard.ts';
import {
  maskStringAndCharInteriors,
  stripCommentsPreservingColumns,
  stripRustComments,
  tokenizeRust,
} from '../rustLexer.ts';
import { createRafTextFlusher } from '../sseParser.ts';
import {
  clampEditorSplitPct,
  clampLeftPanePct,
  clampLeftPaneWidthPx,
  clampMentorWidthPx,
  DEFAULT_LEFT_PANE_PCT,
  MIN_IDE_PANE_PX,
  MIN_LEFT_PANE_PX,
  resolveDesktopGridLayout,
} from '../workspaceLayout.ts';

test('parseMentorStreamOutput, cleanMentorStreamingPreview, and validateMentorActions enforce strict IDs, formatting, balanced delimiters, and Ch. 8 & 10 spec guard', () => {
  const raw = [
    'TITLE: Lock In Lesson 2 Overflow Rules',
    'You passed Step 1 independently—nice work. Before moving on, test debug overflow vs saturating casts.',
    '---CITATIONS---',
    '§10.1.2',
    '§8.2.9',
    '---ACTIONS---',
    JSON.stringify([
      { kind: 'load-task', label: 'Load L2 Step 2', taskId: 'l2-t2', reason: 'Practice numeric bounds' },
      { kind: 'load-task', label: 'Hallucinated Task', taskId: 'l99-t9' },
      {
        kind: 'load-code',
        label: 'Forbidden Vec Snippet',
        code: 'fn main() { let v = vec![1, 2, 3]; println!("{:?}", v); }',
      },
      {
        kind: 'load-code',
        label: 'Unbalanced Braces Snippet',
        code: 'fn main() { let x: u8 = 5; println!("{:?}", x);',
      },
      {
        kind: 'load-code',
        label: 'Test Saturating Cast',
        codeTitle: 'Float to u8 Cast',
        code: 'fn main () { let n: u8 = 300.0_f64 as u8; println!("{:?}", n); }',
      },
      {
        kind: 'generate-drill',
        label: 'Edge-Case Cast Drill',
        drillMode: 'scratch-challenge',
        lessonIds: [6],
        skillFocus: 'numeric-overflow-casts',
        difficulty: 'edge-case',
      },
    ]),
    '---FOLLOWUPS---',
    '- Why does 300.0 as u8 saturate instead of wrap?',
    '- Give me a harder tuple challenge',
  ].join('\n');

  const parsed = parseMentorStreamOutput(raw);
  assert.equal(parsed.title, 'Lock In Lesson 2 Overflow Rules');
  assert.ok(parsed.content.includes('You passed Step 1 independently'));
  assert.deepEqual(parsed.specCitations, ['§10.1.2', '§8.2.9']);
  // Invalid taskId l99-t9, unbalanced brace snippet, and forbidden vec! snippet must be stripped; 3 valid actions remain
  assert.equal(parsed.actions.length, 3);
  assert.equal(parsed.actions[0].kind, 'load-task');
  assert.equal(parsed.actions[0].lessonId, 2);
  assert.equal(parsed.actions[1].kind, 'load-code');
  assert.ok(
    parsed.actions[1].code?.includes('\n    let n: u8 = 300.0_f64 as u8;'),
    'Expected single-line fn main () snippet to be formatted into multi-line Rust'
  );
  assert.equal(parsed.actions[2].kind, 'generate-drill');
  assert.equal(parsed.followUpPrompts.length, 2);

  // Streaming preview hides partial delimiter markers
  const partialStream = 'TITLE: Heading\nGreat work on `bool`.\n---ACT';
  assert.equal(cleanMentorStreamingPreview(partialStream), 'Great work on `bool`.');

  // validateMentorActions rejects code without fn main()
  assert.deepEqual(
    validateMentorActions([{ kind: 'load-code', label: 'No main', code: 'let x = 1;' }]),
    []
  );
});

test('buildDeterministicMentorFallback produces progress-aware guidance and valid MentorAction items', () => {
  const errFallback = buildDeterministicMentorFallback(
    {
      activeLessonId: 2,
      activeTask: {
        id: 'l2-t1',
        stepNumber: 1,
        title: 'Declare u8 and i32',
        goal: 'Bind u8 and i32 values',
        attempts: 2,
        usedSyntaxHint: false,
        completed: false,
      },
      latestRunSummary: {
        status: 'error',
        errorCodes: ['E0308'],
      },
    },
    'Help me with E0308'
  );
  assert.equal(errFallback.fallback, true);
  assert.ok(errFallback.title.includes('E0308'));
  assert.ok(errFallback.actions.some((a) => a.kind === 'load-task' && a.taskId === 'l2-t1'));
});

test('Shared primitives: LruCache, clampOutputText, and hasBalancedRustDelimiters behave deterministically', () => {
  // 1. LruCache eviction + TTL expiration
  const cache = new LruCache<string, number>({ maxSize: 2, ttlMs: 1_000 });
  cache.set('a', 1, 100);
  cache.set('b', 2, 100);
  // Touch 'a' so 'b' becomes LRU
  assert.equal(cache.get('a', 200), 1);
  cache.set('c', 3, 200);
  assert.equal(cache.has('b', 250), false);
  assert.equal(cache.get('a', 250), 1);
  assert.equal(cache.get('c', 250), 3);
  // TTL expiry
  assert.equal(cache.get('a', 1_500), null);

  // 2. clampOutputText
  assert.equal(clampOutputText('hello', 10), 'hello');
  assert.ok(clampOutputText('0123456789abcdef', 10).includes('[output truncated]'));

  // 3. hasBalancedRustDelimiters ignores braces inside string literals and comments
  assert.equal(
    hasBalancedRustDelimiters('fn main() { let s = "{ not a brace"; /* ] */ println!("{}", s); }'),
    true
  );
  assert.equal(hasBalancedRustDelimiters('fn main() { let x = [1, 2; }'), false);
});

test('normalizeMentorCitations, sanitizeStoredMentorMessages, and validateProgressBackup compact verbose citations and persist mentorHistory across backups', () => {
  // 1. Verbose citations with section titles compact cleanly to canonical §X.Y.Z tags
  assert.deepEqual(
    normalizeMentorCitations([
      '§8.2.4 Logical Operators',
      '§8.2.8 Comparison Operators',
      'Section 10.1.2 Tuple Types',
    ]),
    ['§8.2.4', '§8.2.8', '§10.1.2']
  );

  const parsedVerbose = parseMentorStreamOutput(
    [
      'TITLE: Transitioning from Guided to Mastery',
      'You have conquered the guided path!',
      '---CITATIONS---',
      '§8.2.4 Logical Operators · §8.2.8 Comparison Operators',
    ].join('\n')
  );
  assert.deepEqual(parsedVerbose.specCitations, ['§8.2.4', '§8.2.8']);

  // 2. Stored messages in localStorage or backup JSON have verbose citations repaired and invalid actions stripped
  const repaired = sanitizeStoredMentorMessages([
    {
      id: 'user-1',
      role: 'user',
      content: 'what to do now, I finished all the lessons',
      createdAt: 1700000000000,
    },
    {
      id: 'mentor-1',
      role: 'mentor',
      title: 'Transitioning from Guided to Mastery',
      content: 'Completing all 24 tasks is a strong start, but true Rust mastery lies in independent recall.',
      specCitations: ['§8.2.4 Logical Operators', '§8.2.8 Comparison Operators'],
      actions: [
        { kind: 'open-predict', label: 'Test Lesson 1 Cold', lessonId: 1, missedOnly: false },
        { kind: 'load-task', label: 'Bogus Task', lessonId: 99, taskId: 'bad-id' },
      ],
      followUpPrompts: ['What should I push next?', 'Test Lesson 1 cold'],
      createdAt: 1700000001000,
    },
  ]);

  assert.equal(repaired.length, 2);
  assert.deepEqual(repaired[1].specCitations, ['§8.2.4', '§8.2.8']);
  assert.equal(repaired[1].actions?.length, 1);
  assert.equal(repaired[1].actions?.[0].kind, 'open-predict');

  // 3. Progress backup JSON preserves and sanitizes mentorHistory
  const backupResult = validateProgressBackup(
    JSON.stringify({
      schema: 'rust-workbench-progress.v1',
      exportedAt: '2026-11-26T00:00:00.000Z',
      activeLessonId: 8,
      completedLessons: [1, 2, 3, 4, 5, 6, 7, 8],
      completedTaskIds: ['l1-t1'],
      codeByLesson: {},
      quirkHistoryByLesson: {},
      mentorHistory: repaired,
    })
  );
  assert.equal(backupResult.ok, true);
  if (backupResult.ok) {
    assert.equal(backupResult.data.mentorHistory?.length, 2);
    assert.deepEqual(backupResult.data.mentorHistory?.[1].specCitations, ['§8.2.4', '§8.2.8']);
  }
});

test('createRafTextFlusher coalesces bursty streaming chunks into a single frame and supports synchronous flush/cancel', () => {
  const flushed: string[] = [];
  const scheduled = new Map<number, () => void>();
  let nextId = 1;

  const flusher = createRafTextFlusher(
    (v) => flushed.push(v),
    (cb) => {
      const id = nextId++;
      scheduled.set(id, cb);
      return id;
    },
    (id) => {
      scheduled.delete(id);
    }
  );

  // Rapid burst of 4 chunks should schedule only 1 frame and emit only the latest text
  flusher.schedule('Hel');
  flusher.schedule('Hello');
  flusher.schedule('Hello, ');
  flusher.schedule('Hello, Rust!');
  assert.equal(scheduled.size, 1);
  assert.equal(flushed.length, 0);

  for (const cb of [...scheduled.values()]) cb();
  scheduled.clear();
  assert.deepEqual(flushed, ['Hello, Rust!']);

  // flushNow cancels pending frame and emits immediately
  flusher.schedule('stale chunk');
  assert.equal(scheduled.size, 1);
  flusher.flushNow('');
  assert.equal(scheduled.size, 0);
  assert.deepEqual(flushed, ['Hello, Rust!', '']);

  // cancel drops pending frame cleanly
  flusher.schedule('aborted chunk');
  assert.equal(scheduled.size, 1);
  flusher.cancel();
  assert.equal(scheduled.size, 0);
  assert.deepEqual(flushed, ['Hello, Rust!', '']);
});

test('rustLexer handles nested block comments, raw/byte strings, Unicode chars, column preservation, and delimiter balance', () => {
  const sample = [
    'fn main() {',
    '    /* outer /* inner { [ */ still comment */',
    '    let raw = r#"{ unbalanced [ raw "quote" }#"#;',
    '    let bytes = br#"hello ) world"#;',
    "    let crab: char = '🦀';",
    '    let n: u8 = 255u8; // trailing comment }',
    '    println!("{} {} {}", raw, crab, n);',
    '}',
  ].join('\n');

  const tokens = tokenizeRust(sample);
  assert.equal(tokens.map((t) => t.value).join(''), sample, 'tokens must reconstruct input losslessly');
  assert.ok(tokens.some((t) => t.type === 'comment' && t.value.includes('still comment')));
  assert.ok(tokens.some((t) => t.type === 'string' && t.value.startsWith('r#"')));
  assert.ok(tokens.some((t) => t.type === 'string' && t.value.startsWith('br#"')));
  assert.ok(tokens.some((t) => t.type === 'char' && t.value === "'🦀'"));

  assert.equal(hasBalancedRustDelimiters(sample), true);
  assert.equal(
    hasBalancedRustDelimiters('fn main() { /* outer /* inner */ still comment }'),
    false
  );

  const stripped = stripRustComments(sample);
  assert.equal(stripped.includes('still comment'), false);
  assert.equal(stripped.includes('trailing comment'), false);
  assert.ok(stripped.includes('let crab: char ='));

  const line1 = '    /* outer /* inner { [ */ still comment */ let a = 1;';
  const preserved = stripCommentsPreservingColumns(line1, {
    blockCommentDepth: 0,
    inRawStringHashes: null,
  });
  assert.equal(preserved.state.blockCommentDepth, 0);
  assert.equal(preserved.cleaned.length, line1.length);
  assert.equal(preserved.cleaned.indexOf('let a = 1;'), line1.indexOf('let a = 1;'));

  const maskedRes = maskStringAndCharInteriors('let s = "let x = 1;"; let c = \'a\';');
  assert.equal(maskedRes.endRawHashes, null);
  assert.equal(maskedRes.masked.includes('let x = 1;'), false);
  assert.equal(maskedRes.masked.length, 'let s = "let x = 1;"; let c = \'a\';'.length);
});

test('workspaceLayout clamps left/mentor/editor proportions safely and resolves split vs focus modes', () => {
  // 1. Left pane pixel & percentage clamping protects both left min width and IDE min width
  assert.equal(clampLeftPaneWidthPx(120, 1440, 0), MIN_LEFT_PANE_PX);
  const maxLeft1440 = clampLeftPaneWidthPx(1300, 1440, 0);
  assert.ok(maxLeft1440 <= 1440 - MIN_IDE_PANE_PX);
  assert.ok(clampLeftPanePct(95, 1440, 380) <= 61);
  assert.equal(clampLeftPanePct(Number.NaN, 1440, 0), DEFAULT_LEFT_PANE_PCT);

  // 2. Mentor & editor clamps respect hard floor/ceiling while preserving MIN_IDE_PANE_PX
  assert.equal(clampMentorWidthPx(100, 1440, 420), 320);
  assert.equal(clampMentorWidthPx(900, 1440, 420), 560);
  assert.equal(clampEditorSplitPct(5), 28);
  assert.equal(clampEditorSplitPct(99), 76);

  // 3. Split mode with docked Mentor renders 5 grid tracks and scales left pane proportionally so IDE stays spacious
  const splitWithMentor = resolveDesktopGridLayout({
    viewportWidth: 1440,
    isDesktop: true,
    isLgDesktop: true,
    focusMode: 'split',
    leftPanePct: 40,
    isMentorOpen: true,
    mentorWidthPx: 380,
  });
  assert.equal(splitWithMentor.showLeftPane, true);
  assert.equal(splitWithMentor.showIdePane, true);
  assert.equal(splitWithMentor.showLeftSplitter, true);
  assert.equal(splitWithMentor.showMentorSplitter, true);
  assert.ok(splitWithMentor.resolvedLeftPx + splitWithMentor.resolvedMentorPx + MIN_IDE_PANE_PX <= 1440);
  assert.ok(1440 - splitWithMentor.resolvedLeftPx - splitWithMentor.resolvedMentorPx - 12 >= 600);

  // 4. Focus-left mode hides IDE pane and left splitter while keeping Mentor docked if open
  const focusLeft = resolveDesktopGridLayout({
    viewportWidth: 1440,
    isDesktop: true,
    isLgDesktop: true,
    focusMode: 'focus-left',
    leftPanePct: 40,
    isMentorOpen: true,
    mentorWidthPx: 380,
  });
  assert.equal(focusLeft.showLeftPane, true);
  assert.equal(focusLeft.showIdePane, false);
  assert.equal(focusLeft.showLeftSplitter, false);
  assert.equal(focusLeft.showMentorSplitter, true);

  // 5. Focus-editor mode hides Left pane and expands IDE to full width
  const focusEditor = resolveDesktopGridLayout({
    viewportWidth: 1440,
    isDesktop: true,
    isLgDesktop: true,
    focusMode: 'focus-editor',
    leftPanePct: 40,
    isMentorOpen: false,
    mentorWidthPx: 380,
  });
  assert.equal(focusEditor.showLeftPane, false);
  assert.equal(focusEditor.showIdePane, true);
  assert.equal(focusEditor.gridTemplateColumns, 'minmax(0, 1fr)');
});
