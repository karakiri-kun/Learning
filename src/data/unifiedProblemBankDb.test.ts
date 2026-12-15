import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCustomCodeDrillRecord,
  buildCustomMathProblemRecord,
  CURATED_BANK_BY_COURSE,
  extractCustomCodeDrill,
  extractCustomMathProblem,
  getUnifiedBankRecordById,
  getUnifiedBankSummaryByCourse,
  queryUnifiedProblemBank,
} from './unifiedProblemBankDb.ts';
import {
  mergeCloudAttemptRecords,
  mergeCloudCustomProblemRecords,
  mergeRestoredCloudCodeDrafts,
} from '../utils/cloudSyncMerge.ts';
import { verifyMathProblemAnswer } from '../utils/math/mathAnswerVerifier.ts';

test('Unified Problem Bank partitions dedicated curated banks and normalizes IEEE 754 KC codes', () => {
  const summary = getUnifiedBankSummaryByCourse();

  assert.equal(summary.rust.curatedCount, 260);
  assert.equal(summary.rust.totalCount, 260);

  // IEEE 754 pure-math bank contains 14 worked math problems + 8 exam traps = 22 curated items across ieee-m1..ieee-m4
  assert.equal(summary.ieee754.curatedCount, 22);
  assert.equal(summary.ieee754.byModality['math-problem'], 14);
  assert.equal(summary.ieee754.byModality['exam-trap'], 8);
  const ieeeItems = queryUnifiedProblemBank({ courseId: 'ieee754' });
  assert.ok(ieeeItems.every((r) => r.courseId === 'ieee754'));
  assert.ok(ieeeItems.every((r) => r.moduleId?.startsWith('ieee-m')));
  assert.ok(ieeeItems.every((r) => r.unitNumber >= 1 && r.unitNumber <= 4));

  // Probability dedicated bank contains all 39 math problems + 26 exam traps = 65 curated items
  assert.equal(summary.probability.curatedCount, 65);
  assert.equal(summary.probability.byModality['math-problem'], 39);
  assert.equal(summary.probability.byModality['exam-trap'], 26);
  const probItems = queryUnifiedProblemBank({ courseId: 'probability' });
  assert.ok(probItems.every((r) => r.courseId === 'probability'));
  assert.ok(probItems.every((r) => r.moduleId?.startsWith('prob-m')));

  // Signals & Systems dedicated bank contains all 43 worked problems + 25 exam traps = 68 curated items
  assert.equal(summary['signals-systems'].curatedCount, 68);
  assert.equal(summary['signals-systems'].byModality['math-problem'], 43);
  assert.equal(summary['signals-systems'].byModality['exam-trap'], 25);
  const snsItems = queryUnifiedProblemBank({ courseId: 'signals-systems' });
  assert.ok(snsItems.every((r) => r.courseId === 'signals-systems'));
  assert.ok(snsItems.every((r) => r.moduleId?.startsWith('sns-m')));
  const probIds = new Set(probItems.map((r) => r.id));
  assert.ok(snsItems.every((r) => !probIds.has(r.id)));

  // Engineering Mathematics IA (38 math problems + 24 exam traps = 62) & Microprocessor Systems (39 + 23 = 62)
  assert.equal(summary['engineering-math'].curatedCount, 62);
  assert.equal(summary['engineering-math'].byModality['math-problem'], 38);
  assert.equal(summary['engineering-math'].byModality['exam-trap'], 24);
  assert.equal(summary.microprocessor.curatedCount, 62);
  assert.equal(summary.microprocessor.byModality['math-problem'], 39);
  assert.equal(summary.microprocessor.byModality['exam-trap'], 23);

  // Custom Signals problem builds and stays strictly isolated inside signals-systems
  const customSns = buildCustomMathProblemRecord(
    {
      courseId: 'signals-systems',
      moduleId: 'sns-m6',
      title: '10-bit ADC Resolution',
      prompt: 'Compute quantization step q (in mV) for a 10-bit ADC over +-5 V.',
      expectedValue: 9.7656,
      scale: 'plain',
      canonicalDisplay: '10/1024 V = 9.77 mV',
    },
    1_700_000_099_000
  );
  assert.equal(customSns.cloudRecord.courseId, 'signals-systems');
  assert.ok(customSns.problem.id.startsWith('sns-custom-'));
  assert.equal(
    queryUnifiedProblemBank({ courseId: 'signals-systems', source: 'custom' }, [customSns.cloudRecord]).length,
    1
  );
  assert.equal(
    queryUnifiedProblemBank({ courseId: 'probability', source: 'custom' }, [customSns.cloudRecord]).length,
    0
  );
});

test('Custom Probability problems build, edit in place, verify, and stay isolated to Probability bank', () => {
  const { problem, cloudRecord } = buildCustomMathProblemRecord(
    {
      moduleId: 'prob-m1',
      title: 'Redundant Sensor Failure Probability',
      prompt: 'Two independent sensors each fail with probability 0.5. What is P(both fail)?',
      expectedValue: 0.25,
      scale: 'probability',
      canonicalDisplay: '1/4',
      formulaHint: 'For independent events, P(A ∩ B) = P(A) · P(B).',
    },
    1_700_000_000_000
  );

  assert.equal(cloudRecord.courseId, 'probability');
  assert.equal(cloudRecord.modality, 'math-problem');
  assert.equal(verifyMathProblemAnswer(problem, '1/4').passed, true);
  assert.equal(verifyMathProblemAnswer(problem, '0.75').passed, false);

  // Edit in place preserves problemId and advances updatedAtMs
  const edited = buildCustomMathProblemRecord(
    {
      moduleId: 'prob-m1',
      title: 'Updated Sensor Redundancy Problem',
      prompt: 'Three independent sensors each fail with probability 0.5. Compute P(all fail).',
      expectedValue: 0.125,
      scale: 'probability',
      canonicalDisplay: '1/8',
    },
    1_700_000_005_000,
    problem.id
  );
  assert.equal(edited.problem.id, problem.id);

  // Merge prefers newer local edit over older cloud copy
  const mergedEdited = mergeCloudCustomProblemRecords([edited.cloudRecord], [cloudRecord]);
  assert.equal(mergedEdited.length, 1);
  assert.equal(mergedEdited[0].title, 'Updated Sensor Redundancy Problem');
  const extracted = extractCustomMathProblem(mergedEdited[0]);
  assert.ok(extracted);
  assert.equal(verifyMathProblemAnswer(extracted, '1/8').passed, true);

  // Isolation check
  assert.equal(queryUnifiedProblemBank({ courseId: 'probability', source: 'custom' }, mergedEdited).length, 1);
  assert.equal(queryUnifiedProblemBank({ courseId: 'rust', source: 'custom' }, mergedEdited).length, 0);
  assert.equal(queryUnifiedProblemBank({ courseId: 'ieee754', source: 'custom' }, mergedEdited).length, 0);
});

test('Custom Rust drills and IEEE 754 math problems isolate strictly by courseId and honor deletion tombstones', () => {
  const ieeeProb = buildCustomMathProblemRecord(
    {
      courseId: 'ieee754',
      moduleId: 'ieee-m2',
      title: 'Biased Exponent for 0.125 in binary32',
      prompt: 'Find the unsigned stored exponent E for 0.125 = 2^-3 in binary32 (bias 127).',
      expectedValue: 124,
      scale: 'plain',
      canonicalDisplay: '124',
    },
    1_700_000_010_000
  );
  const rustDrill = buildCustomCodeDrillRecord(
    {
      courseId: 'rust',
      lessonId: 2,
      title: 'Fix Integer Width Cast',
      prompt: 'Cast u8 to u16 cleanly before adding 300.',
      starterCode: 'fn main() {\n    let x: u8 = 200;\n    println!("{}", (x as u16) + 300);\n}',
    },
    1_700_000_020_000
  );

  const records = [ieeeProb.cloudRecord, rustDrill.cloudRecord];
  // Strict isolation: IEEE 754 custom problem NEVER leaks into Rust bank, and Rust drill NEVER leaks into IEEE 754
  const rustCustom = queryUnifiedProblemBank({ courseId: 'rust', source: 'custom' }, records);
  const ieeeCustom = queryUnifiedProblemBank({ courseId: 'ieee754', source: 'custom' }, records);
  assert.equal(rustCustom.length, 1);
  assert.equal(rustCustom[0].id, rustDrill.drill.id);
  assert.ok(extractCustomCodeDrill(rustDrill.cloudRecord));
  assert.equal(ieeeCustom.length, 1);
  assert.equal(ieeeCustom[0].id, ieeeProb.problem.id);
  assert.equal(ieeeCustom[0].moduleId, 'ieee-m2');
  assert.ok(extractCustomMathProblem(ieeeProb.cloudRecord));

  // O(1) lookup helper finds both curated and custom items
  assert.ok(getUnifiedBankRecordById('ieee754', ieeeProb.problem.id, records));
  assert.equal(getUnifiedBankRecordById('rust', ieeeProb.problem.id, records), null);

  // Tombstone prevents deleted item from resurrecting during cloud hydration
  const afterDelete = mergeCloudCustomProblemRecords(
    [rustDrill.cloudRecord],
    [ieeeProb.cloudRecord, rustDrill.cloudRecord],
    [ieeeProb.problem.id]
  );
  assert.equal(afterDelete.length, 1);
  assert.equal(afterDelete[0].problemId, rustDrill.drill.id);
});

test('Cloud draft restore preserves active local edits and attempt merge deduplicates newest-first', () => {
  const { mergedByTaskId, restoredPassingByTaskId } = mergeRestoredCloudCodeDrafts(
    { 'l1-t1': 'fn main() { /* active local edit */ }' },
    [
      { draftKey: 'task-l1-t1', lessonId: 1, taskId: 'l1-t1', code: 'fn main() { /* cloud old */ }', passed: true },
      { draftKey: 'task-l1-t2', lessonId: 1, taskId: 'l1-t2', code: 'fn main() { println!("restored"); }', passed: true },
    ]
  );
  assert.equal(mergedByTaskId['l1-t1'], 'fn main() { /* active local edit */ }');
  assert.equal(mergedByTaskId['l1-t2'], 'fn main() { println!("restored"); }');
  assert.equal(restoredPassingByTaskId['l1-t2'], 'fn main() { println!("restored"); }');

  const mergedAttempts = mergeCloudAttemptRecords(
    [{ id: 'l1', problemId: 'p1', microSkillId: 'kc1', modality: 'math-problem', lessonId: 1, passed: true, durationMs: 0, createdAtMs: 2000 }],
    [
      { id: 'c1', problemId: 'p1', microSkillId: 'kc1', modality: 'math-problem', lessonId: 1, passed: true, durationMs: 0, createdAtMs: 2050 },
      { id: 'c2', problemId: 'p2', microSkillId: 'kc2', modality: 'exam-trap', lessonId: 1, passed: false, durationMs: 0, createdAtMs: 5000 },
    ]
  );
  assert.equal(mergedAttempts.length, 2);
  assert.equal(mergedAttempts[0].problemId, 'p2');
  assert.equal(CURATED_BANK_BY_COURSE.rust.length, 260);
});
