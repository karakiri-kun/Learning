import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ActionInputRow } from './ActionInputRow';

describe('ActionInputRow', () => {
  it('omits the Clear input button and disables submit when value is empty', () => {
    const html = renderToStaticMarkup(
      <ActionInputRow
        value=""
        onChange={() => {}}
        onSubmit={() => {}}
        placeholder="Username"
        submitLabel="Sync"
        inputAriaLabel="Chess.com username"
      />
    );

    assert.equal(html.includes('aria-label="Clear input"'), false);
    assert.equal(html.includes('disabled=""'), true);
    assert.equal(html.includes('type="submit"'), true);
  });

  it('renders the Clear input button and enables submit when value is non-empty', () => {
    const html = renderToStaticMarkup(
      <ActionInputRow
        value="hikaru"
        onChange={() => {}}
        onSubmit={() => {}}
        placeholder="Username"
        submitLabel="Sync"
        inputAriaLabel="Chess.com username"
      />
    );

    assert.equal(html.includes('aria-label="Clear input"'), true);
    assert.equal(html.includes('disabled=""'), false);
  });
});
