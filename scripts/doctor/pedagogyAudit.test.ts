import assert from 'node:assert/strict';
import test from 'node:test';
import type { ModuleConceptSequence } from '../../src/components/math/conceptEngine/types.ts';
import {
  auditInterpretiveCourses,
  auditPedagogicalReadiness,
  auditPedagogySequences,
  getPedagogyAuditSummary,
  MIN_ASSEMBLY_PIPELINE_STAGES,
  REQUIRED_MATH_COURSE_COUNT,
  REQUIRED_RUST_MODULE_IDS,
  REQUIRED_TOPIC1_SYNTHESIS_IDS,
  REQUIRED_TOTAL_COURSE_COUNT,
  REQUIRED_VISUAL_MODULE_IDS,
} from './pedagogyAudit.ts';
import { ALL_MATH_COURSES } from '../../src/data/courses/mathCourses.ts';
import { getFadedExampleCheck } from '../../src/utils/math/fadedExampleChecks.ts';

function makeValidStage(id: string, overrides?: Partial<ModuleConceptSequence['stages'][number]>) {
  return {
    id,
    shortLabel: '1. Visual',
    headline: 'How the Boxes Line Up',
    subtitle: 'Tap each box to see what plain role it plays before introducing any symbol.',
    prompt: 'Tap a box to explore.',
    ahaText: 'Each box holds one simple job.',
    visual: {
      kind: 'symbol-overlay' as const,
      items: [
        {
          id: 'item-1',
          visualChip: 'Sign',
          tone: 'sky' as const,
          plainMeaning: 'Decides plus or minus.',
          formalSymbol: 's',
        },
      ],
    },
    ...overrides,
  };
}

test('pedagogy audit passes on the live repository (88/88 visual coverage across all 8 courses; 0 jargon leaks)', () => {
  assert.equal(REQUIRED_MATH_COURSE_COUNT, 7);
  assert.equal(REQUIRED_TOTAL_COURSE_COUNT, 8);
  assert.equal(REQUIRED_RUST_MODULE_IDS.length, 14);
  assert.equal(REQUIRED_VISUAL_MODULE_IDS.length, 88);
  assert.deepEqual(auditPedagogicalReadiness(), []);
  const summary = getPedagogyAuditSummary();
  assert.equal(summary.checkedModules, 88);
  assert.equal(summary.requiredModules, 88);
  assert.equal(summary.assemblyPipelineStages, 88, `Expected 88/88 assembly-pipeline stages, got ${summary.assemblyPipelineStages}`);
  assert.equal(summary.rustModules, 14);
  assert.equal(summary.courseCount, 8);
  assert.ok(summary.manipulableStages / summary.totalStages >= 0.65);
  assert.ok(summary.manipulablePct >= 65);
  assert.deepEqual(summary.issues, []);
});

test('pedagogy audit catches raw formula tokens in sequence and stage-1 headlines/subtitles', () => {
  const seq: ModuleConceptSequence = {
    moduleId: 'ieee-m2',
    shortLabel: 'Test',
    headline: 'Scaling by 2^e across e_max',
    subtitle: 'Watch 2^(E−127) and ∫ f(x) change Σ_i values.',
    stages: [
      makeValidStage('s1', {
        headline: 'Understanding e_min',
        subtitle: 'Compute 2^k directly.',
      }),
    ],
  };

  const issues = auditPedagogySequences({
    sequences: [seq],
    ieeeM1Stages: [makeValidStage('m1-s1')],
    requiredIeeeModuleIds: ['ieee-m1', 'ieee-m2'],
  });

  assert.ok(issues.some((i) => i.includes('sequence headline') && i.includes('2^')));
  assert.ok(issues.some((i) => i.includes('sequence subtitle') && i.includes('2^')));
  assert.ok(issues.some((i) => i.includes('stage 1 headline') && i.includes('e_min')));
  assert.ok(issues.some((i) => i.includes('stage 1 subtitle') && i.includes('2^')));
});

test('pedagogy audit catches missing visual coverage across courses and empty stage fields', () => {
  const issues = auditPedagogySequences({
    sequences: [
      {
        moduleId: 'ieee-m2',
        shortLabel: 'Test',
        headline: 'Plain English Headline',
        subtitle: 'Plain English Subtitle',
        stages: [makeValidStage('s1', { ahaText: '   ' })],
      },
    ],
    ieeeM1Stages: [makeValidStage('m1-s1')],
    requiredModuleIds: ['ieee-m1', 'ieee-m2', 'prob-m1', 'mp-m1'],
  });

  assert.ok(issues.some((i) => i.includes('empty ahaText')));
  assert.ok(issues.some((i) => i.includes('prob-m1') && i.includes('missing a visual concept sequence')));
  assert.ok(issues.some((i) => i.includes('mp-m1') && i.includes('missing a visual concept sequence')));
});

test('pedagogy audit enforces causal reasoning on "Why ..." stage headlines', () => {
  const issues = auditPedagogySequences({
    sequences: [
      {
        moduleId: 'ieee-m2',
        shortLabel: 'Test',
        headline: 'Plain English Headline',
        subtitle: 'Plain English Subtitle',
        stages: [
          makeValidStage('weak-why', {
            headline: 'Why Two Slots Are Special',
            subtitle: 'Slide across the track to inspect both ends.',
            ahaText: 'Zero sits left and max sits right.',
          }),
          makeValidStage('strong-why', {
            headline: 'Why Two Slots Are Special',
            subtitle: 'Because regular numbers assume a hidden 1, zero needs a special slot.',
            ahaText: 'Otherwise 0 could not be represented.',
          }),
        ],
      },
    ],
    ieeeM1Stages: [makeValidStage('m1-s1')],
    requiredModuleIds: ['ieee-m1', 'ieee-m2'],
  });

  assert.ok(issues.some((i) => i.includes('weak-why') && i.includes('Causal guard failed')));
  assert.ok(!issues.some((i) => i.includes('strong-why')));
});

test('pedagogy audit requires zoneCopy on non-IEEE zone-number-line stages', () => {
  const zoneVisual = {
    kind: 'zone-number-line' as const,
    defaultPresetId: 'p',
    showBiasShift: false,
    presets: [
      {
        id: 'p',
        label: '8-bit',
        bitWidth: 8,
        maxCode: 255,
        bias: 128,
        defaultCode: 128,
        normalRangeLabel: '1..254',
      },
    ],
  };

  const issues = auditPedagogySequences({
    sequences: [
      {
        moduleId: 'rust-2',
        shortLabel: 'Test',
        headline: 'Plain English Headline',
        subtitle: 'Plain English Subtitle',
        stages: [makeValidStage('missing-copy', { visual: zoneVisual })],
      },
      {
        moduleId: 'rust-11',
        shortLabel: 'Test',
        headline: 'Plain English Headline',
        subtitle: 'Plain English Subtitle',
        stages: [makeValidStage('ieee-rust-ok', { visual: zoneVisual })],
      },
      {
        moduleId: 'mp-m4',
        shortLabel: 'Test',
        headline: 'Plain English Headline',
        subtitle: 'Plain English Subtitle',
        stages: [
          makeValidStage('custom-copy-ok', {
            visual: {
              ...zoneVisual,
              zoneCopy: {
                leftChip: '0 V Floor',
                midChip: 'Active Steps',
                rightChip: 'Ceiling',
                leftTitle: 'Floor',
                leftDetail: 'Lowest voltage bin.',
                midTitle: 'Active',
                midDetail: 'Linear quantization steps.',
                rightTitle: 'Ceiling',
                rightDetail: 'Clips above full scale.',
                hideLeadingBitPill: true,
              },
            },
          }),
        ],
      },
    ],
    ieeeM1Stages: [makeValidStage('m1-s1')],
    requiredModuleIds: ['ieee-m1', 'rust-2', 'rust-11', 'mp-m4'],
  });

  assert.ok(
    issues.some((i) => i.includes('rust-2:missing-copy') && i.includes('ZoneNumberLine guard failed'))
  );
  assert.ok(!issues.some((i) => i.includes('rust-11:ieee-rust-ok')));
  assert.ok(!issues.some((i) => i.includes('mp-m4:custom-copy-ok')));
});

test('pedagogy audit requires unitLabel on non-hardware bit-partition stages', () => {
  const bitVisual = {
    kind: 'bit-partition' as const,
    defaultPresetId: 'p',
    presets: [
      {
        id: 'p',
        label: 'Sample',
        totalBits: 6,
        chambers: [
          { id: 'c1', label: 'A', bitCount: 3, tone: 'sky' as const, plainRole: 'First.', symbolReveal: 'A' },
          { id: 'c2', label: 'B', bitCount: 3, tone: 'amber' as const, plainRole: 'Second.', symbolReveal: 'B' },
        ],
      },
    ],
  };

  const issues = auditPedagogySequences({
    sequences: [
      {
        moduleId: 'ger-m2',
        shortLabel: 'Test',
        headline: 'Plain English Headline',
        subtitle: 'Plain English Subtitle',
        stages: [makeValidStage('missing-unit', { visual: bitVisual })],
      },
      {
        moduleId: 'ger-m3',
        shortLabel: 'Test',
        headline: 'Plain English Headline',
        subtitle: 'Plain English Subtitle',
        stages: [
          makeValidStage('with-unit', {
            visual: { ...bitVisual, unitLabel: 'clause slots', chamberUnit: 'slot' },
          }),
        ],
      },
      {
        moduleId: 'mp-m2',
        shortLabel: 'Test',
        headline: 'Plain English Headline',
        subtitle: 'Plain English Subtitle',
        stages: [makeValidStage('hardware-ok', { visual: bitVisual })],
      },
    ],
    ieeeM1Stages: [makeValidStage('m1-s1', { visual: bitVisual })],
    requiredModuleIds: ['ieee-m1', 'ger-m2', 'ger-m3', 'mp-m2'],
  });

  assert.ok(
    issues.some((i) => i.includes('ger-m2:missing-unit') && i.includes('BitPartitionStrip guard failed'))
  );
  assert.ok(!issues.some((i) => i.includes('ger-m3:with-unit')));
  assert.ok(!issues.some((i) => i.includes('mp-m2:hardware-ok')));
  assert.ok(!issues.some((i) => i.includes('ieee-m1:m1-s1')));
});

test('pedagogy audit enforces minimum manipulable visual ratio guard', () => {
  const passiveOnly = auditPedagogySequences({
    sequences: [
      {
        moduleId: 'ieee-m2',
        shortLabel: 'Test',
        headline: 'Plain English Headline',
        subtitle: 'Plain English Subtitle',
        stages: [makeValidStage('p1')],
      },
    ],
    ieeeM1Stages: [makeValidStage('p0')],
    requiredModuleIds: ['ieee-m1', 'ieee-m2'],
    minManipulableRatio: 0.5,
  });
  assert.ok(passiveOnly.some((i) => i.includes('Manipulable visual ratio gate failed')));

  const balanced = auditPedagogySequences({
    sequences: [
      {
        moduleId: 'ieee-m2',
        shortLabel: 'Test',
        headline: 'Plain English Headline',
        subtitle: 'Plain English Subtitle',
        stages: [
          makeValidStage('m1', {
            visual: {
              kind: 'outcome-grid',
              scenarios: [
                {
                  id: 's',
                  label: 'Test',
                  totalCells: 4,
                  cols: 2,
                  highlightA: 2,
                  highlightB: 2,
                  overlapAB: 1,
                  labelA: 'A',
                  labelB: 'B',
                  plainTakeaway: 'Half overlap.',
                },
              ],
            },
          }),
        ],
      },
    ],
    ieeeM1Stages: [makeValidStage('p0')],
    requiredModuleIds: ['ieee-m1', 'ieee-m2'],
    minManipulableRatio: 0.5,
  });
  assert.deepEqual(balanced, []);
});

test('pedagogy audit validates assembly-pipeline specs (presets, steps, sourceCallback, correct choice, finalChambers)', () => {
  const validPipeline = {
    kind: 'assembly-pipeline' as const,
    presets: [
      {
        id: 'demo',
        label: 'Demo',
        inputLabel: '−6.5',
        goalSummary: 'Pack −6.5.',
        finalArtifactLabel: '32-bit Row',
        steps: [
          {
            id: 's1',
            stepLabel: '1. Sign',
            sourceCallback: 'From: Bit Boxes',
            prompt: 'Pick sign.',
            choices: [
              { id: '0', label: '0', isCorrect: false, feedback: 'Positive.' },
              { id: '1', label: '1', isCorrect: true, feedback: 'Negative.' },
            ],
            outputChip: 's = 1',
            tone: 'rose' as const,
          },
          {
            id: 's2',
            stepLabel: '2. Binary',
            sourceCallback: 'From: Fractions',
            prompt: 'Pick binary.',
            choices: [{ id: 'a', label: '110.1₂', isCorrect: true, feedback: 'Right.' }],
            outputChip: '110.1₂',
            tone: 'sky' as const,
          },
          {
            id: 's3',
            stepLabel: '3. Bias',
            sourceCallback: 'From: Bias',
            prompt: 'Pick E.',
            choices: [{ id: 'a', label: '129', isCorrect: true, feedback: 'Right.' }],
            outputChip: 'E = 129',
            tone: 'amber' as const,
          },
        ],
        finalChambers: [
          { label: 'Sign', value: '1', tone: 'rose' as const, stepId: 's1' },
          { label: 'Exponent', value: '129', tone: 'amber' as const, stepId: 's3' },
        ],
      },
    ],
  };

  assert.deepEqual(
    auditPedagogySequences({
      sequences: [
        {
          moduleId: 'ieee-m1',
          shortLabel: 'Put It Together',
          headline: 'Assemble a Real Float',
          subtitle: 'Combine every piece step by step.',
          stages: [makeValidStage('assemble', { visual: validPipeline })],
        },
      ],
      ieeeM1Stages: [makeValidStage('m1-s1')],
      requiredModuleIds: ['ieee-m1'],
    }),
    []
  );

  const emptyPresets = auditPedagogySequences({
    sequences: [
      {
        moduleId: 'ieee-m1',
        shortLabel: 'Put It Together',
        headline: 'Assemble a Real Float',
        subtitle: 'Combine every piece step by step.',
        stages: [makeValidStage('bad-empty', { visual: { kind: 'assembly-pipeline', presets: [] } })],
      },
    ],
    ieeeM1Stages: [makeValidStage('m1-s1')],
    requiredModuleIds: ['ieee-m1'],
  });
  assert.ok(emptyPresets.some((i) => i.includes('at least 1 preset')));

  const badPreset = auditPedagogySequences({
    sequences: [
      {
        moduleId: 'ieee-m1',
        shortLabel: 'Put It Together',
        headline: 'Assemble a Real Float',
        subtitle: 'Combine every piece step by step.',
        stages: [
          makeValidStage('bad-detail', {
            visual: {
              kind: 'assembly-pipeline',
              presets: [
                {
                  ...validPipeline.presets[0],
                  steps: [
                    {
                      ...validPipeline.presets[0].steps[0],
                      sourceCallback: '   ',
                      choices: [{ id: 'w', label: '0', isCorrect: false, feedback: 'Nope.' }],
                    },
                  ],
                  finalChambers: [validPipeline.presets[0].finalChambers[0]],
                },
              ],
            },
          }),
        ],
      },
    ],
    ieeeM1Stages: [makeValidStage('m1-s1')],
    requiredModuleIds: ['ieee-m1'],
  });
  assert.ok(badPreset.some((i) => i.includes('at least 3 steps')));
  assert.ok(badPreset.some((i) => i.includes('at least 2 finalChambers')));
});

test('pedagogy audit enforces 88/88 assembly-pipeline stages, >= 65% manipulable ratio, and 74/74 Math faded check parity', () => {
  assert.equal(REQUIRED_TOPIC1_SYNTHESIS_IDS.length, ALL_MATH_COURSES.length + 1);
  assert.equal(MIN_ASSEMBLY_PIPELINE_STAGES, REQUIRED_VISUAL_MODULE_IDS.length);
  const mathIds = REQUIRED_VISUAL_MODULE_IDS.filter((id) => !id.startsWith('rust-'));
  assert.equal(mathIds.length, 74);
  for (const mathId of mathIds) {
    const check = getFadedExampleCheck(mathId);
    assert.ok(check, `Missing Math faded completion check for ${mathId}`);
    assert.ok(check.choices.some((c) => c.isCorrect), `No correct choice in faded check for ${mathId}`);
  }

  const missing = auditPedagogySequences({
    sequences: [
      {
        moduleId: 'prob-m1',
        shortLabel: 'Shrinking World',
        headline: 'Plain English Headline',
        subtitle: 'Plain English Subtitle',
        stages: [makeValidStage('s1')],
      },
      {
        moduleId: 'la-m7',
        shortLabel: 'Least Squares',
        headline: 'Plain English Headline',
        subtitle: 'Plain English Subtitle',
        stages: [
          makeValidStage('p-la7', {
            visual: {
              kind: 'assembly-pipeline',
              presets: [
                {
                  id: 'demo',
                  label: 'Demo',
                  inputLabel: 'A, b',
                  goalSummary: 'Solve QR.',
                  finalArtifactLabel: 'x',
                  steps: [
                    {
                      id: 's1',
                      stepLabel: '1. Factor',
                      sourceCallback: 'From: QR',
                      prompt: 'Pick QR.',
                      choices: [{ id: 'a', label: 'A=QR', isCorrect: true, feedback: 'Ok.' }],
                      outputChip: 'A=QR',
                      tone: 'sky',
                    },
                    {
                      id: 's2',
                      stepLabel: '2. Project',
                      sourceCallback: 'From: QR',
                      prompt: 'Pick proj.',
                      choices: [{ id: 'a', label: 'Qᵀb', isCorrect: true, feedback: 'Ok.' }],
                      outputChip: 'Qᵀb',
                      tone: 'amber',
                    },
                    {
                      id: 's3',
                      stepLabel: '3. Solve',
                      sourceCallback: 'From: QR',
                      prompt: 'Pick solve.',
                      choices: [{ id: 'a', label: 'Rx=Qᵀb', isCorrect: true, feedback: 'Ok.' }],
                      outputChip: 'x',
                      tone: 'emerald',
                    },
                  ],
                  finalChambers: [
                    { label: 'Q', value: 'unit', tone: 'sky', stepId: 's1' },
                    { label: 'x', value: 'fit', tone: 'emerald', stepId: 's3' },
                  ],
                },
              ],
            },
          }),
        ],
      },
    ],
    ieeeM1Stages: [makeValidStage('m1-s1')],
    requiredModuleIds: ['ieee-m1', 'prob-m1', 'la-m7'],
    requiredTopic1SynthesisIds: ['prob-m1'],
    minAssemblyPipelineStages: MIN_ASSEMBLY_PIPELINE_STAGES,
    minManipulableRatio: 0.65,
    fadedExampleCheckLookup: () => null,
  });

  assert.ok(missing.some((i) => i.includes('Universal synthesis gate failed') && i.includes('prob-m1')));
  assert.ok(missing.some((i) => i.includes('Assembly pipeline synthesis gate failed')));
  assert.ok(missing.some((i) => i.includes('Manipulable visual ratio gate failed')));
  assert.ok(missing.some((i) => i.includes('Faded example parity gate failed') && i.includes('la-m7')));
});

test('auditInterpretiveCourses passes valid interpretive course and rejects missing pieces or quizmaster copy', () => {
  const validCourse = {
    courseId: 'test-interp',
    title: 'Close Reading Studio',
    epistemology: 'interpretive' as const,
    description: 'Practice holding open interpretive tensions.',
    topics: [
      {
        id: 't1',
        number: 1,
        title: 'Two Voices',
        subtitle: 'Read both sides without rushing to closure.',
        openingIntuitionPrompt: 'What tension catches your eye first?',
        passage: {
          id: 'p1',
          title: 'Excerpt One',
          sourceCitation: 'Reader p. 4',
          paragraphs: ['First paragraph of reflection.', 'Second paragraph of contrast.'],
          glosses: [
            { id: 'g1', phrase: 'First paragraph', plainContext: 'Sets tone.', tensionNote: 'Calm or distant.' },
            { id: 'g2', phrase: 'Second paragraph', plainContext: 'Turns mood.', tensionNote: 'Warm or guarded.' },
          ],
        },
        lenses: [
          { id: 'l1', label: 'Voice', question: 'Who speaks?', angle: 'Tracks narrator stance.' },
          { id: 'l2', label: 'Silence', question: 'What is omitted?', angle: 'Attends to pauses.' },
        ],
        socraticPrompts: [
          'Where did your reading shift?',
          'Which detail resists easy summary?',
        ],
      },
    ],
  };

  assert.deepEqual(auditInterpretiveCourses([]), []);
  assert.deepEqual(auditInterpretiveCourses([validCourse]), []);

  const badCourse = {
    ...validCourse,
    topics: [
      {
        ...validCourse.topics[0],
        passage: {
          ...validCourse.topics[0].passage,
          sourceCitation: '   ',
          glosses: [validCourse.topics[0].passage.glosses[0]],
        },
        lenses: [validCourse.topics[0].lenses[0]],
        socraticPrompts: ['Pick the Correct answer here.'],
      },
    ],
  };
  const issues = auditInterpretiveCourses([badCourse]);
  assert.ok(issues.some((i) => i.includes('sourceCitation')));
  assert.ok(issues.some((i) => i.includes('at least 2 glosses')));
  assert.ok(issues.some((i) => i.includes('at least 2 tension lenses')));
  assert.ok(issues.some((i) => i.includes('at least 2 socraticPrompts')));
  assert.ok(issues.some((i) => i.includes('quizmaster guard failed')));
});
