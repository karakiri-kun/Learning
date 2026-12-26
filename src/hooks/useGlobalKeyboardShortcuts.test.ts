import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import {
  createGlobalShortcutDispatcher,
  GLOBAL_CHORD_TIMEOUT_MS,
  GLOBAL_SHORTCUT_GROUPS,
  isEditableKeyboardTarget,
  type GlobalShortcutHandlers,
  type KeyboardEventLike,
} from './useGlobalKeyboardShortcuts.ts';
import { KeyboardShortcutsModal } from '../components/navigation/KeyboardShortcutsModal.tsx';
import { noop, renderHtml } from '../testUtils/ssrRender.ts';

function makeKeyEvent(
  key: string,
  overrides: Partial<KeyboardEventLike> = {}
): { event: KeyboardEventLike; wasPrevented: () => boolean } {
  let prevented = false;
  const event: KeyboardEventLike = {
    key,
    target: { tagName: 'BODY' } as unknown as EventTarget,
    preventDefault: () => {
      prevented = true;
    },
    ...overrides,
  };
  return { event, wasPrevented: () => prevented };
}

function createHarness(startTime = 1_000) {
  let currentTime = startTime;
  const calls: string[] = [];
  const handlers: GlobalShortcutHandlers = {
    onToggleCommandPalette: () => calls.push('palette'),
    onToggleShortcutsModal: () => calls.push('shortcuts'),
    onGoHome: () => calls.push('home'),
    onOpenKnowledgeGraph: () => calls.push('graph'),
    onOpenObservatory: () => calls.push('observatory'),
    onOpenPlanner: () => calls.push('planner'),
    onToggleMentor: () => calls.push('mentor'),
    onOpenRules: () => calls.push('rules'),
  };
  const dispatcher = createGlobalShortcutDispatcher(() => handlers, {
    now: () => currentTime,
  });
  return {
    calls,
    dispatcher,
    advance: (ms: number) => {
      currentTime += ms;
    },
  };
}

test('isEditableKeyboardTarget blocks inputs, textareas, selects, contentEditable, and CodeMirror', () => {
  assert.equal(isEditableKeyboardTarget({ tagName: 'INPUT' } as unknown as EventTarget), true);
  assert.equal(isEditableKeyboardTarget({ tagName: 'TEXTAREA' } as unknown as EventTarget), true);
  assert.equal(isEditableKeyboardTarget({ tagName: 'SELECT' } as unknown as EventTarget), true);
  assert.equal(
    isEditableKeyboardTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget),
    true
  );
  assert.equal(
    isEditableKeyboardTarget({
      tagName: 'DIV',
      getAttribute: (name: string) => (name === 'contenteditable' ? 'true' : null),
    } as unknown as EventTarget),
    true
  );
  assert.equal(
    isEditableKeyboardTarget({
      tagName: 'DIV',
      closest: (selector: string) => (selector.includes('.cm-editor') ? {} : null),
    } as unknown as EventTarget),
    true
  );
  assert.equal(
    isEditableKeyboardTarget({
      tagName: 'DIV',
      classList: { contains: (token: string) => token === 'cm-editor' },
    } as unknown as EventTarget),
    true
  );

  assert.equal(isEditableKeyboardTarget({ tagName: 'DIV' } as unknown as EventTarget), false);
  assert.equal(isEditableKeyboardTarget({ tagName: 'BODY' } as unknown as EventTarget), false);
  assert.equal(isEditableKeyboardTarget(null), false);
});

test('? and Shift+/ toggle the shortcuts modal, ignored in editable targets or with modifiers', () => {
  const { calls, dispatcher } = createHarness();

  const q1 = makeKeyEvent('?', { shiftKey: true });
  assert.equal(dispatcher.handleKeyDown(q1.event), 'toggle-shortcuts-modal');
  assert.equal(q1.wasPrevented(), true);

  const q2 = makeKeyEvent('/', { shiftKey: true });
  assert.equal(dispatcher.handleKeyDown(q2.event), 'toggle-shortcuts-modal');
  assert.equal(q2.wasPrevented(), true);

  const inInput = makeKeyEvent('?', { target: { tagName: 'INPUT' } as unknown as EventTarget });
  assert.equal(dispatcher.handleKeyDown(inInput.event), null);
  assert.equal(inInput.wasPrevented(), false);

  const withAlt = makeKeyEvent('?', { altKey: true });
  assert.equal(dispatcher.handleKeyDown(withAlt.event), null);

  assert.deepEqual(calls, ['shortcuts', 'shortcuts']);
});

test('G chords dispatch H, K, A, P, M, and , within 900ms and ignore editable targets', () => {
  const chordExpectations: ReadonlyArray<readonly [string, string, string]> = [
    ['h', 'go-home', 'home'],
    ['k', 'open-knowledge-graph', 'graph'],
    ['a', 'open-observatory', 'observatory'],
    ['p', 'open-planner', 'planner'],
    ['m', 'toggle-mentor', 'mentor'],
    [',', 'open-rules', 'rules'],
  ];

  for (const [secondKey, expectedAction, expectedCall] of chordExpectations) {
    const { calls, dispatcher, advance } = createHarness();
    assert.equal(dispatcher.handleKeyDown(makeKeyEvent('g').event), null);
    advance(400);
    const second = makeKeyEvent(secondKey);
    assert.equal(dispatcher.handleKeyDown(second.event), expectedAction);
    assert.equal(second.wasPrevented(), true);
    assert.deepEqual(calls, [expectedCall]);
  }

  const cmHarness = createHarness();
  const cmTarget = {
    tagName: 'DIV',
    closest: (selector: string) => (selector.includes('.cm-editor') ? {} : null),
  } as unknown as EventTarget;
  assert.equal(cmHarness.dispatcher.handleKeyDown(makeKeyEvent('g', { target: cmTarget }).event), null);
  assert.equal(cmHarness.dispatcher.handleKeyDown(makeKeyEvent('h', { target: cmTarget }).event), null);
  assert.deepEqual(cmHarness.calls, []);
});

test('G chord expires strictly after 900ms and Ctrl+K still works', () => {
  const { calls, dispatcher, advance } = createHarness();

  assert.equal(GLOBAL_CHORD_TIMEOUT_MS, 900);
  dispatcher.handleKeyDown(makeKeyEvent('g').event);
  advance(900);
  assert.equal(dispatcher.handleKeyDown(makeKeyEvent('h').event), 'go-home');

  dispatcher.handleKeyDown(makeKeyEvent('g').event);
  advance(901);
  assert.equal(dispatcher.handleKeyDown(makeKeyEvent('k').event), null);

  const ctrlK = makeKeyEvent('k', {
    ctrlKey: true,
    target: { tagName: 'INPUT' } as unknown as EventTarget,
  });
  assert.equal(dispatcher.handleKeyDown(ctrlK.event), 'toggle-command-palette');
  assert.equal(ctrlK.wasPrevented(), true);

  assert.deepEqual(calls, ['home', 'palette']);
});

test('KeyboardShortcutsModal SSR smoke render reflects GLOBAL_SHORTCUT_GROUPS', () => {
  const closedHtml = renderHtml(
    createElement(KeyboardShortcutsModal, { isOpen: false, onClose: noop })
  );
  assert.equal(closedHtml, '');

  const openHtml = renderHtml(
    createElement(KeyboardShortcutsModal, { isOpen: true, onClose: noop })
  );
  assert.ok(openHtml.includes('data-testid="keyboard-shortcuts-modal"'));
  assert.ok(openHtml.includes('Keyboard Shortcuts'));
  for (const group of GLOBAL_SHORTCUT_GROUPS) {
    assert.ok(openHtml.includes(group.title.replace('&', '&amp;')));
  }
  assert.ok(openHtml.includes('Go Home'));
  assert.ok(openHtml.includes('Open Knowledge Graph'));
  assert.ok(openHtml.includes('Rate FSRS Retention Card'));
});
