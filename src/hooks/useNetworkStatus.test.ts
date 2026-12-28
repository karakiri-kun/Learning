import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { isBrowserOffline } from './useNetworkStatus.ts';

describe('isBrowserOffline', () => {
  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  afterEach(() => {
    if (originalNavigator) {
      Object.defineProperty(globalThis, 'navigator', originalNavigator);
    }
  });

  it('returns false when navigator.onLine is true', () => {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { onLine: true },
    });
    assert.equal(isBrowserOffline(), false);
  });

  it('returns true when navigator.onLine is false', () => {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { onLine: false },
    });
    assert.equal(isBrowserOffline(), true);
  });

  it('returns false when navigator.onLine is undefined', () => {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { onLine: undefined },
    });
    assert.equal(isBrowserOffline(), false);
  });
});
