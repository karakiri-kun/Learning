/**
 * Shared OpenAI-Compatible SSE Stream Parser & `<think>` Tag Stripper (`/shared/openAiStream.ts`).
 *
 * Consumed by both client (`src/utils/ai/localLlmClient.ts`) and server
 * (`server/ai/localOpenAiStream.ts`) so DeepSeek-R1 / Qwen3 thinking-tag stripping
 * and SSE delta extraction stay 100% identical across client and server.
 */

export interface OpenAiSseDelta {
  readonly delta: string;
  readonly rawAccumulated: string;
  readonly visibleAccumulated: string;
}

/**
 * Strips `<think>...</think>` reasoning blocks (including unclosed in-progress
 * `<think>` blocks during streaming) emitted by DeepSeek-R1 / Qwen3 models.
 */
export function stripThinkingTags(raw: string): string {
  const withoutComplete = raw.replace(/<think>[\s\S]*?<\/think>/gi, '');
  const openIdx = withoutComplete.toLowerCase().indexOf('<think>');
  return (openIdx >= 0 ? withoutComplete.slice(0, openIdx) : withoutComplete).trimStart();
}

/**
 * Reads an OpenAI-compatible `text/event-stream` response body, invoking `onDelta`
 * for each extracted content delta and returning the final cleaned text.
 */
export async function readOpenAiSseStream(
  body: ReadableStream<Uint8Array>,
  onDelta: (event: OpenAiSseDelta) => void
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let rawAccumulated = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
        };
        const delta =
          parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.message?.content ?? '';
        if (delta) {
          rawAccumulated += delta;
          onDelta({
            delta,
            rawAccumulated,
            visibleAccumulated: stripThinkingTags(rawAccumulated),
          });
        }
      } catch {
        // Ignore partial SSE JSON frames
      }
    }
  }

  return stripThinkingTags(rawAccumulated).trim();
}
