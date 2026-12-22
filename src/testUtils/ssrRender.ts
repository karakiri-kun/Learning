import type React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

/**
 * Shared no-op callback for SSR component tests.
 */
export const noop = (): void => {};

/**
 * Renders a React node to static HTML markup for SSR assertions.
 */
export function renderHtml(element: React.ReactNode): string {
  return renderToStaticMarkup(element);
}

/**
 * Strips HTML tags and collapses whitespace for readable text assertions.
 */
export function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}
