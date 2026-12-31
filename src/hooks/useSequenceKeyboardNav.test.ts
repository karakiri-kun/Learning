import assert from 'node:assert/strict';
import test from 'node:test';
import {
  dispatchSequenceKeyboardNav,
  isEditableKeyboardTarget,
} from './useSequenceKeyboardNav.ts';

function makeEvent(key: string, target: EventTarget | null = null) {
  let prevented = false;
  return {
    event: {
      key,
      target,
      preventDefault: () => {
        prevented = true;
      },
    },
    wasPrevented: () => prevented,
  };
}

test('isEditableKeyboardTarget detects inputs, textareas, selects, and contenteditable', () => {
  assert.equal(isEditableKeyboardTarget(null), false);
  assert.equal(isEditableKeyboardTarget({ tagName: 'DIV' } as unknown as EventTarget), false);
  assert.equal(isEditableKeyboardTarget({ tagName: 'INPUT' } as unknown as EventTarget), true);
  assert.equal(isEditableKeyboardTarget({ tagName: 'textarea' } as unknown as EventTarget), true);
  assert.equal(isEditableKeyboardTarget({ tagName: 'SELECT' } as unknown as EventTarget), true);
  assert.equal(
    isEditableKeyboardTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget),
    true
  );
});

test('dispatchSequenceKeyboardNav routes ArrowLeft, ArrowRight, Home, and End', () => {
  const calls: string[] = [];
  const opts = {
    onPrev: () => calls.push('prev'),
    onNext: () => calls.push('next'),
    onStart: () => calls.push('start'),
    onEnd: () => calls.push('end'),
  };

  for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) {
    const { event, wasPrevented } = makeEvent(key);
    assert.equal(dispatchSequenceKeyboardNav(event, opts), true);
    assert.equal(wasPrevented(), true);
  }
  assert.deepEqual(calls, ['prev', 'next', 'start', 'end']);
});

test('dispatchSequenceKeyboardNav ignores editable targets and disabled state', () => {
  const calls: string[] = [];
  const opts = { onPrev: () => calls.push('prev'), onNext: () => calls.push('next') };

  const editable = makeEvent('ArrowLeft', { tagName: 'INPUT' } as unknown as EventTarget);
  assert.equal(dispatchSequenceKeyboardNav(editable.event, opts), false);
  assert.equal(editable.wasPrevented(), false);

  const disabled = makeEvent('ArrowRight');
  assert.equal(dispatchSequenceKeyboardNav(disabled.event, { ...opts, enabled: false }), false);
  assert.equal(disabled.wasPrevented(), false);

  assert.deepEqual(calls, []);
});
