import assert from 'node:assert/strict';
import test from 'node:test';
import {
  openUtilityOverlay,
  subscribeUtilityOverlay,
  type UtilityOverlayId,
} from './utilityOverlayBus.ts';

test('openUtilityOverlay delivers every overlay id to active subscribers', () => {
  const received: UtilityOverlayId[] = [];
  const unsubscribe = subscribeUtilityOverlay((id) => {
    received.push(id);
  });

  try {
    const ids: UtilityOverlayId[] = [
      'knowledge-graph',
      'observatory',
      'shortcuts',
      'manage-courses',
    ];
    for (const id of ids) {
      openUtilityOverlay(id);
    }
    assert.deepEqual(received, ids);
  } finally {
    unsubscribe();
  }
});

test('subscribeUtilityOverlay supports multiple listeners and idempotent unsubscribe cleanup', () => {
  const first: UtilityOverlayId[] = [];
  const second: UtilityOverlayId[] = [];

  const unsubFirst = subscribeUtilityOverlay((id) => first.push(id));
  const unsubSecond = subscribeUtilityOverlay((id) => second.push(id));

  try {
    openUtilityOverlay('knowledge-graph');
    assert.deepEqual(first, ['knowledge-graph']);
    assert.deepEqual(second, ['knowledge-graph']);

    unsubFirst();
    unsubFirst(); // idempotent

    openUtilityOverlay('observatory');
    assert.deepEqual(first, ['knowledge-graph']);
    assert.deepEqual(second, ['knowledge-graph', 'observatory']);
  } finally {
    unsubFirst();
    unsubSecond();
  }
});

test('unsubscribing inside a listener does not disrupt sibling listeners', () => {
  const log: string[] = [];
  let unsubSelf: () => void = () => {};

  unsubSelf = subscribeUtilityOverlay((id) => {
    log.push(`self:${id}`);
    unsubSelf();
  });
  const unsubSibling = subscribeUtilityOverlay((id) => {
    log.push(`sibling:${id}`);
  });

  try {
    openUtilityOverlay('observatory');
    openUtilityOverlay('shortcuts');
    assert.deepEqual(log, [
      'self:observatory',
      'sibling:observatory',
      'sibling:shortcuts',
    ]);
  } finally {
    unsubSelf();
    unsubSibling();
  }
});
