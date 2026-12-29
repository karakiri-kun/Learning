/**
 * Shared OpenAI-Compatible SSE Stream Parser & Thinking Tag Stripper (`/shared/openAiStream.ts`).
 *
 * Strips Google Gemma 4 native `<|channel>thought...<channel|>` channels as well as generic
 * `<think>...</think>` reasoning blocks (including unclosed in-progress blocks), and surfaces
 * Ollama / OpenAI-compatible `reasoning` / `reasoning_content` deltas so streaming UIs can
 * show a live thinking indicator instead of appearing frozen.
 */

export interface OpenAiSseDelta {
  readonly delta: string;
  readonly rawAccumulated: string;
  readonly visibleAccumulated: string;
  readonly isThinking: boolean;
}

export interface OpenAiSseSummary {
  readonly finishReason: string | null;
  readonly sawReasoning: boolean;
  readonly visibleLength: number;
}

const COMPLETE_THINK_RE = /<think>[\s\S]*?<\/think>|<\|channel>thought[\s\S]*?<channel\|>/gi;
const OPEN_THINK_RE = /<think>|<\|channel>thought/i;

function hasUnclosedThinkingTag(raw: string): boolean {
  const withoutComplete = raw.replace(COMPLETE_THINK_RE, '');
  return OPEN_THINK_RE.test(withoutComplete);
}

/**
 * Strips Gemma 4 native `<|channel>thought...<channel|>` channels and generic
 * `<think>...</think>` reasoning blocks, including unclosed in-progress blocks during streaming.
 */
export function stripThinkingTags(raw: string): string {
  const withoutComplete = raw.replace(COMPLETE_THINK_RE, '');
  const openMatch = OPEN_THINK_RE.exec(withoutComplete);
  return (openMatch ? withoutComplete.slice(0, openMatch.index) : withoutComplete).trimStart();
}

interface OpenAiStreamChoice {
  delta?: {
    content?: string;
    reasoning?: string;
    reasoning_content?: string;
  };
  message?: {
    content?: string;
    reasoning?: string;
    reasoning_content?: string;
  };
  finish_reason?: string | null;
}

/**
 * Reads an OpenAI-compatible `text/event-stream` response body, invoking `onDelta`
 * for each extracted content or reasoning delta and returning the final cleaned text.
 */
export async function readOpenAiSseStream(
  body: ReadableStream<Uint8Array>,
  onDelta: (event: OpenAiSseDelta) => void,
  onComplete?: (meta: OpenAiSseSummary) => void
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let rawAccumulated = '';
  let finishReason: string | null = null;
  let sawReasoning = false;

  try {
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
            choices?: OpenAiStreamChoice[];
            response?: string;
          };
          const choice = parsed.choices?.[0];
          if (typeof choice?.finish_reason === 'string' && choice.finish_reason.length > 0) {
            finishReason = choice.finish_reason;
          }
          const contentDelta =
            choice?.delta?.content ??
            choice?.message?.content ??
            (typeof parsed.response === 'string' ? parsed.response : '');
          const reasoningDelta =
            choice?.delta?.reasoning ??
            choice?.delta?.reasoning_content ??
            choice?.message?.reasoning ??
            choice?.message?.reasoning_content ??
            '';

          if (contentDelta || reasoningDelta) {
            if (contentDelta) {
              rawAccumulated += contentDelta;
            }
            const visibleAccumulated = stripThinkingTags(rawAccumulated);
            const isThinking =
              (Boolean(reasoningDelta) && !contentDelta) || hasUnclosedThinkingTag(rawAccumulated);
            if (isThinking || Boolean(reasoningDelta)) {
              sawReasoning = true;
            }
            onDelta({
              delta: contentDelta,
              rawAccumulated,
              visibleAccumulated,
              isThinking,
            });
          }
        } catch {
          // Ignore partial SSE JSON frames
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  const finalText = stripThinkingTags(rawAccumulated).trim();
  onComplete?.({ finishReason, sawReasoning, visibleLength: finalText.length });
  return finalText;
}
