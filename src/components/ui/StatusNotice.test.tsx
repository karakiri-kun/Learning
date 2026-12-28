import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { StatusNotice } from './StatusNotice';

describe('StatusNotice', () => {
  it('renders transient ok notices with status role and dismiss button', () => {
    const html = renderToStaticMarkup(
      <StatusNotice tone="ok" message="Imported 5 games." onDismiss={() => {}} />
    );

    assert.ok(html.includes('data-feedback-surface="transient"'));
    assert.ok(html.includes('role="status"'));
    assert.ok(html.includes('aria-label="Dismiss notice"'));
    assert.ok(html.includes('Imported 5 games.'));
  });

  it('renders persistent error notices with alert role and dismiss button', () => {
    const html = renderToStaticMarkup(
      <StatusNotice tone="error" message="Sync failed." onDismiss={() => {}} />
    );

    assert.ok(html.includes('data-feedback-surface="persistent-error"'));
    assert.ok(html.includes('role="alert"'));
    assert.ok(html.includes('aria-label="Dismiss notice"'));
    assert.ok(html.includes('Sync failed.'));
  });
});
