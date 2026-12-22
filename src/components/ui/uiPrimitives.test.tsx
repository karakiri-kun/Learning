import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { noop, renderHtml } from '../../testUtils/ssrRender';
import { Button } from './Button';
import { OverlayShell } from './OverlayShell';
import { SegmentedControl } from './SegmentedControl';
import { StatusCallout } from './StatusCallout';
import { SurfaceCard } from './SurfaceCard';

test('Button renders primary, secondary, ghost, and danger variants with sizes and active state', () => {
  const primary = renderHtml(
    React.createElement(Button, { variant: 'primary', size: 'md' }, 'Continue')
  );
  assert.match(primary, /type="button"/);
  assert.match(primary, /rounded-lg/);
  assert.match(primary, /tactile-primary/);
  assert.match(primary, /var\(--course-accent\)/);
  assert.match(primary, /Continue/);

  const secondary = renderHtml(
    React.createElement(Button, { variant: 'secondary', size: 'sm', active: true }, 'Filter')
  );
  assert.match(secondary, /bg-surface-elevated/);
  assert.match(secondary, /border-strong/);
  assert.match(secondary, /data-active="true"/);

  const ghost = renderHtml(
    React.createElement(Button, { variant: 'ghost', size: 'icon', 'aria-label': 'Close' }, 'X')
  );
  assert.match(ghost, /text-ink-secondary/);
  assert.match(ghost, /h-7 w-7/);
  assert.match(ghost, /aria-label="Close"/);

  const danger = renderHtml(
    React.createElement(Button, { variant: 'danger' }, 'Delete')
  );
  assert.match(danger, /bg-rose-500\/12/);
  assert.match(danger, /text-rose-200/);
});

test('SurfaceCard renders panel, elevated, and inset elevations with padding scale', () => {
  const panel = renderHtml(React.createElement(SurfaceCard, null, 'Panel'));
  assert.match(panel, /bg-surface-panel/);
  assert.match(panel, /border-subtle/);
  assert.match(panel, /rounded-2xl/);
  assert.match(panel, /p-4/);

  const elevated = renderHtml(
    React.createElement(SurfaceCard, { elevation: 'elevated', padding: 'lg' }, 'Elevated')
  );
  assert.match(elevated, /bg-surface-elevated/);
  assert.match(elevated, /rounded-xl/);
  assert.match(elevated, /p-5/);

  const inset = renderHtml(
    React.createElement(SurfaceCard, { elevation: 'inset', padding: 'none' }, 'Inset')
  );
  assert.match(inset, /bg-surface-canvas\/70/);
  assert.doesNotMatch(inset, /\sp-[345]\b/);
});

test('SegmentedControl renders accessible tablist with active state, testIds, and badges', () => {
  const html = renderHtml(
    React.createElement(SegmentedControl<'lesson' | 'practice'>, {
      ariaLabel: 'View mode',
      value: 'practice',
      onChange: noop,
      size: 'md',
      options: [
        { value: 'lesson', label: 'Lesson', testId: 'seg-lesson' },
        {
          value: 'practice',
          label: 'Practice',
          testId: 'seg-practice',
          badge: React.createElement('span', null, '3/5'),
        },
      ],
    })
  );
  assert.match(html, /role="tablist"/);
  assert.match(html, /aria-label="View mode"/);
  assert.match(html, /data-testid="seg-lesson"[^>]*aria-selected="false"|aria-selected="false"[^>]*data-testid="seg-lesson"/);
  assert.match(html, /data-testid="seg-practice"[^>]*aria-selected="true"|aria-selected="true"[^>]*data-testid="seg-practice"/);
  assert.match(html, /bg-surface-elevated text-ink-primary border-strong/);
  assert.match(html, /3\/5/);
});

test('StatusCallout renders all four semantic tones with icon and right-pinned action', () => {
  const tones = [
    ['info', 'bg-sky-500/'],
    ['ok', 'bg-emerald-500/'],
    ['warn', 'bg-amber-500/'],
    ['error', 'bg-rose-500/'],
  ] as const;

  for (const [tone, expectedClass] of tones) {
    const html = renderHtml(
      React.createElement(StatusCallout, {
        tone,
        'data-testid': `callout-${tone}`,
        icon: React.createElement('span', null, '!'),
        action: React.createElement('button', { type: 'button' }, 'Act'),
        children: `Message for ${tone}`,
      })
    );
    assert.match(html, new RegExp(`data-testid="callout-${tone}"`));
    assert.ok(html.includes(expectedClass), `Expected ${expectedClass} for tone ${tone}`);
    assert.match(html, /flex-1 min-w-0/);
    assert.match(html, /shrink-0 self-end sm:self-center/);
    assert.match(html, /Act/);
  }
});

test('OverlayShell renders overlay surface, title, headerExtra, and close button', () => {
  const html = renderHtml(
    React.createElement(OverlayShell, {
      title: 'Focus Audio',
      'data-testid': 'overlay-test',
      icon: React.createElement('span', null, '*'),
      headerExtra: React.createElement('span', null, 'Live'),
      onClose: noop,
      closeAriaLabel: 'Close panel',
      children: React.createElement('div', null, 'Body content'),
    })
  );
  assert.match(html, /data-testid="overlay-test"/);
  assert.match(html, /bg-surface-overlay/);
  assert.match(html, /border-strong/);
  assert.match(html, /rounded-2xl/);
  assert.match(html, /Focus Audio/);
  assert.match(html, /Live/);
  assert.match(html, /aria-label="Close panel"/);
  assert.match(html, /Body content/);

  const noClose = renderHtml(
    React.createElement(OverlayShell, { title: 'Static', children: 'Content' })
  );
  assert.doesNotMatch(noClose, /aria-label="Close"/);
});
