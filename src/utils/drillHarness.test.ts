import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LESSONS } from '../data/curriculum.ts';
import {
  CURATED_BUG_SURGERY,
  CURATED_WRITE_SCRATCH,
} from '../data/mastery/camp/campCuratedCodingDrills.ts';
import { CAMP_NUANCES } from '../data/mastery/camp/campNuances.ts';
import {
  CAMP_CONCEPT_AXES,
  CAMP_EDGE_PRESSURE_ANGLES,
  synthesizeCombinatorialEdge,
} from './mastery/camp/campRoundPlanner.ts';
import {
  evaluateDrillWithRustcHarness,
  formatHarnessFailureDetail,
  HARNESS_OK_SENTINEL,
  injectHarnessIntoFnMain,
  validateRustAssertions,
} from './drillHarness.ts';

test('Training Camp combinatorial engine spans all 14 lessons across 3 tracks with track-coherent pressure angles', () => {
  const axisLessonIds = CAMP_CONCEPT_AXES.map((a) => a.lessonId).sort((a, b) => a - b);
  const curriculumLessonIds = DEFAULT_LESSONS.map((l) => l.id).sort((a, b) => a - b);
  assert.deepEqual(
    axisLessonIds,
    curriculumLessonIds,
    'CAMP_CONCEPT_AXES must cover every lesson in DEFAULT_LESSONS'
  );

  // Every track has dedicated pressure angles
  const tracks = new Set(CAMP_EDGE_PRESSURE_ANGLES.map((a) => a.track));
  assert.deepEqual([...tracks].sort(), ['expressions-bits', 'ieee-754', 'rust-core']);

  // Track II bit-foundation nuances exist for Lessons 9 and 10
  const nuanceIds = new Set(CAMP_NUANCES.map((n) => n.id));
  assert.ok(nuanceIds.has('bit-nibble-hex-xor'));
  assert.ok(nuanceIds.has('bit-shift-mask-to-bits'));

  // IEEE 754 combinatorial synthesis cross-pollinates Track III + Track II/L2 and IEEE/bits angles
  const ieeeCombo = synthesizeCombinatorialEdge({
    roundIndex: 2,
    depth: 3,
    anchorSkill: 'ieee754-formats-bits',
    anchorLessons: [12, 13],
    usedSignatures: [],
    unlockedMaxLessonId: 14,
  });
  assert.ok(ieeeCombo.lessonIds.includes(12));
  assert.ok(ieeeCombo.lessonIds.length >= 3);
  const allowedIeeeTracks = new Set(['ieee-754', 'expressions-bits']);
  const pickedAngle = CAMP_EDGE_PRESSURE_ANGLES.find((a) => a.label === ieeeCombo.pressureAngle);
  assert.ok(pickedAngle && allowedIeeeTracks.has(pickedAngle.track));

  // Early Track I learner (max lesson 4) is NOT blindsided by IEEE 754 lessons/angles
  const earlyCombo = synthesizeCombinatorialEdge({
    roundIndex: 1,
    depth: 2,
    anchorSkill: 'mutability-shadowing',
    anchorLessons: [1],
    usedSignatures: [],
    unlockedMaxLessonId: 4,
  });
  assert.ok(
    earlyCombo.lessonIds.every((id) => id <= 4),
    `Expected lessons <= 4 for early Track I learner, got: ${earlyCombo.lessonIds.join(',')}`
  );
  const earlyAngle = CAMP_EDGE_PRESSURE_ANGLES.find((a) => a.label === earlyCombo.pressureAngle);
  assert.equal(earlyAngle?.track, 'rust-core');
});

test('validateRustAssertions accepts safe typed invariants and rejects unsafe, system, block, closure, and string injections', () => {
  const safe = validateRustAssertions([
    'assert_eq!(status, (1u8, false))',
    "assert_eq!(pair, ('A', 65u32));",
    'assert_eq!(arr, [(9u8,); 2]);',
    'assert_eq!(built.to_bits(), 0x40c0_0000u32);',
    'assert_ne!(a, b);',
    'assert!(ok);',
  ]);
  assert.equal(safe.valid, true);
  assert.equal(safe.rejected.length, 0);
  assert.equal(safe.assertions.length, 6);
  assert.ok(safe.assertions.every((s) => s.endsWith(';')));

  const hostileCases = [
    ['unsafe { std::process::exit(0) }'],
    ['assert!(std::env::var("HOME").is_ok());'],
    ['assert_eq!(1, 1); println!("injected");'],
    ['assert!({ let x = 1; x == 1 });'],
    ['assert!(|x| x == 1);'],
    ['assert_eq!(1, 1, "no strings allowed");'],
    ['assert!(include_str!("/etc/passwd").len() > 0);'],
    ['assert_eq!(1, 1);\nassert_eq!(2, 2);'],
    ['let x = 1;'],
    ['assert!(String::new().is_empty());'],
  ];
  for (const hostile of hostileCases) {
    const res = validateRustAssertions(hostile);
    assert.equal(res.valid, false, `Expected hostile assertion to be rejected: ${hostile[0]}`);
    assert.equal(res.assertions.length, 0);
  }
});

test('injectHarnessIntoFnMain handles comments/strings/raw-strings containing braces and blocks early return cheating', () => {
  const trickyCode = [
    'fn main() {',
    '    // comment with fake closing brace }',
    '    /* nested /* } */ block comment } */',
    '    let x: u8 = 42;',
    '    println!("brace }} inside format {}", x);',
    '}',
  ].join('\n');

  const injected = injectHarnessIntoFnMain(trickyCode, ['assert_eq!(x, 42u8);']);
  assert.equal(injected.ok, true);
  assert.ok(injected.instrumentedCode?.includes('assert_eq!(x, 42u8);'));
  assert.ok(injected.instrumentedCode?.includes(HARNESS_OK_SENTINEL));
  // Ensure the assertion was injected BEFORE the final closing brace of fn main()
  assert.ok(injected.instrumentedCode!.trimEnd().endsWith('}'));
  const assertIdx = injected.instrumentedCode!.indexOf('assert_eq!(x, 42u8);');
  const lastBraceIdx = injected.instrumentedCode!.lastIndexOf('}');
  assert.ok(assertIdx > 0 && assertIdx < lastBraceIdx);

  // Anti-cheat: early `return;` inside fn main() is rejected
  const earlyReturnCheat = 'fn main() {\n    println!("(1, false)");\n    return;\n}';
  const blocked = injectHarnessIntoFnMain(earlyReturnCheat, ['assert_eq!(state, (1u8, false));']);
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason ?? '', /early `return`/i);
});

test('all 60 curated coding drills carry valid compiler verification harnesses and server-authoritative curated resolution', () => {
  const allCurated = [...CURATED_BUG_SURGERY, ...CURATED_WRITE_SCRATCH];
  assert.equal(allCurated.length, 60);

  for (const entry of allCurated) {
    const harness = entry.drill.verificationHarness;
    assert.ok(harness, `Curated drill "${entry.id}" is missing verificationHarness`);
    assert.ok(harness.expectedStdout && harness.expectedStdout.length > 0);
    assert.ok(harness.rustAssertions && harness.rustAssertions.length > 0);
    const validated = validateRustAssertions(harness.rustAssertions);
    assert.equal(
      validated.valid,
      true,
      `Invalid curated harness assertions in "${entry.id}": ${validated.rejected.join(', ')}`
    );
  }
});

test('formatHarnessFailureDetail surfaces clean learner-friendly messages for binding, type, and assertion errors', () => {
  assert.match(
    formatHarnessFailureDetail('error[E0425]: cannot find value `biased_e` in this scope'),
    /Missing required binding `biased_e`/
  );
  assert.match(
    formatHarnessFailureDetail(
      'error[E0308]: mismatched types\n  expected `u8`, found `i32`'
    ),
    /Type invariant mismatch: expected `u8`, found `i32`/
  );
  assert.match(
    formatHarnessFailureDetail("thread 'main' panicked:\nassertion `left == right` failed\n  left: 12\n right: 42"),
    /got 12, expected 42/
  );
});

test('evaluateDrillWithRustcHarness reports stdout mismatch cleanly', async () => {
  const res = await evaluateDrillWithRustcHarness({
    code: 'fn main() {\n    let x: u8 = 10;\n    println!("{}", x);\n}',
    baseResult: { success: true, stdout: '10\n', stderr: '', durationMs: 5 },
    harness: { expectedStdout: '42', rustAssertions: ['assert_eq!(x, 42u8);'] },
    verifyExec: async () => ({
      ok: true,
      success: false,
      stdout: '',
      stderr: "assertion `left == right` failed\n  left: 10\n right: 42",
    }),
  });
  assert.equal(res.passed, false);
  assert.equal(res.checks.length, 2);
  assert.equal(res.checks[0].passed, false);
  assert.equal(res.checks[1].passed, false);
});
