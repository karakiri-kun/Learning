/**
 * Pure, spec-compliant SSE frame parser supporting both LF (`\n\n`) and CRLF (`\r\n\r\n`),
 * multi-line `data:` payloads, and trailing-frame flush on EOF.
 */
export function parseSseFrame(rawFrame: string): string | null {
  const lines = rawFrame.split(/\r?\n/);
  const dataLines: string[] = [];
  for (const line of lines) {
    if (line.startsWith('data:')) {
      const value = line.slice(5);
      dataLines.push(value.startsWith(' ') ? value.slice(1) : value);
    }
  }
  if (dataLines.length === 0) return null;
  const joined = dataLines.join('\n').trim();
  return joined.length > 0 ? joined : null;
}

export function extractSseEvents(buffer: string): {
  events: string[];
  remainder: string;
} {
  const parts = buffer.split(/\r?\n\r?\n/);
  const remainder = parts.pop() ?? '';
  const events: string[] = [];
  for (const part of parts) {
    const payload = parseSseFrame(part);
    if (payload !== null) {
      events.push(payload);
    }
  }
  return { events, remainder };
}

export function drainSseRemainder(remainder: string): string[] {
  const trimmed = remainder.trim();
  if (!trimmed) return [];
  const payload = parseSseFrame(trimmed);
  return payload !== null ? [payload] : [];
}

/**
 * Strips the lightweight delimited header markers while SSE tokens are actively streaming
 * so the learner sees clean plain-English prose appear word by word.
 */
export function cleanStreamingPreview(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter(
      (line) => !/^(?:TITLE|VERDICT|CITATIONS|CHECKS|HINTS|FOLLOWUPS):/i.test(line.trim())
    )
    .join('\n')
    .trim();
}

