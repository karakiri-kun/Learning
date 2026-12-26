import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCommandPaletteItems,
  filterCommandPaletteItems,
} from './commandPaletteIndex.ts';
import { CommandPaletteModal } from '../components/navigation/CommandPaletteModal.tsx';
import { noop, renderHtml } from '../testUtils/ssrRender.ts';

test('buildCommandPaletteItems covers all 8 courses, 88 topics, Rust errors, and global actions', () => {
  const items = buildCommandPaletteItems();

  const courses = items.filter((item) => item.kind === 'course');
  const topics = items.filter((item) => item.kind === 'topic');
  const rustErrors = items.filter((item) => item.kind === 'rust-error');
  const actions = items.filter((item) => item.kind === 'action');

  assert.equal(courses.length, 8, 'Expected all 8 courses');
  assert.equal(topics.length, 88, 'Expected 74 Math/German topics + 14 Rust lessons = 88 topics');
  assert.equal(rustErrors.length, 8, 'Expected 8 Rust compiler error codes');
  assert.equal(actions.length, 9, 'Expected 9 global quick actions');

  const courseIds = new Set(courses.map((c) => c.courseId));
  for (const expectedId of [
    'rust',
    'ieee754',
    'probability',
    'linear-algebra',
    'engineering-math',
    'signals-systems',
    'microprocessor',
    'german-reading',
  ] as const) {
    assert.ok(courseIds.has(expectedId), `Missing course ${expectedId}`);
  }

  const errorIds = new Set(rustErrors.map((e) => e.badge));
  assert.ok(errorIds.has('E0308'));
  assert.ok(errorIds.has('E0384'));
  assert.ok(errorIds.has('E0277'));
});

test('filterCommandPaletteItems ranks exact Rust error codes, courses, topics, and actions', () => {
  const items = buildCommandPaletteItems();

  const e0308 = filterCommandPaletteItems(items, 'E0308');
  assert.ok(e0308.length >= 1);
  assert.equal(e0308[0].badge, 'E0308');
  assert.equal(e0308[0].lessonId, 2);

  const german = filterCommandPaletteItems(items, 'german');
  assert.ok(german.length >= 1);
  assert.equal(german[0].kind, 'course');
  assert.equal(german[0].courseId, 'german-reading');

  const bayes = filterCommandPaletteItems(items, 'bayes');
  assert.ok(bayes.length >= 1);
  assert.equal(bayes[0].kind, 'topic');
  assert.equal(bayes[0].courseId, 'probability');
  assert.equal(bayes[0].moduleId, 'prob-m1');

  const planner = filterCommandPaletteItems(items, 'planner');
  assert.ok(planner.length >= 1);
  assert.equal(planner[0].kind, 'action');
  assert.equal(planner[0].actionId, 'open-planner');

  const shortcuts = filterCommandPaletteItems(items, 'shortcuts');
  assert.ok(shortcuts.length >= 1);
  assert.equal(shortcuts[0].kind, 'action');
  assert.equal(shortcuts[0].actionId, 'open-shortcuts');

  const methodDrill = filterCommandPaletteItems(items, 'method discrimination');
  assert.ok(methodDrill.length >= 1);
  assert.equal(methodDrill[0].kind, 'action');
  assert.equal(methodDrill[0].actionId, 'open-method-discrimination');

  const observatory = filterCommandPaletteItems(items, 'observatory');
  assert.ok(observatory.length >= 1);
  assert.equal(observatory[0].kind, 'action');
  assert.equal(observatory[0].actionId, 'open-observatory');
});

test('filterCommandPaletteItems handles empty and multi-word queries cleanly', () => {
  const items = buildCommandPaletteItems();

  const empty = filterCommandPaletteItems(items, '   ', 10);
  assert.equal(empty.length, 10);
  assert.equal(empty[0].kind, 'course');

  const multiWord = filterCommandPaletteItems(items, 'rust bitwise');
  assert.ok(multiWord.length >= 1);
  assert.ok(
    multiWord.some((item) => item.courseId === 'rust' && item.lessonId === 10),
    'Expected Rust Lesson 10 or E0369 for multi-word query "rust bitwise"'
  );

  const noMatch = filterCommandPaletteItems(items, 'xyznonexistenttoken123');
  assert.equal(noMatch.length, 0);
});

test('CommandPaletteModal renders cleanly via SSR when open and returns empty when closed', () => {
  const closedHtml = renderHtml(
    <CommandPaletteModal isOpen={false} onClose={noop} onSelectItem={noop} />
  );
  assert.equal(closedHtml, '');

  const openHtml = renderHtml(
    <CommandPaletteModal isOpen onClose={noop} onSelectItem={noop} />
  );
  assert.ok(openHtml.includes('data-testid="command-palette-input"'));
  assert.ok(openHtml.includes('data-testid="command-palette-modal"'));
  assert.ok(openHtml.includes('Command &amp; Knowledge Palette'));
  assert.ok(openHtml.includes('Rust Language'));
  assert.ok(openHtml.includes('German for Reading'));
});
