import type React from 'react';
import { renderToReadableStream, renderToStaticMarkup } from 'react-dom/server';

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
 * Renders a React node containing `React.lazy` / `<Suspense>` boundaries to HTML,
 * awaiting all suspended chunks before returning the resolved markup.
 */
export async function renderHtmlAsync(element: React.ReactNode): Promise<string> {
  const stream = await renderToReadableStream(element);
  await stream.allReady;
  return new Response(stream).text();
}

/**
 * Strips HTML tags and collapses whitespace for readable text assertions.
 */
export function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}
