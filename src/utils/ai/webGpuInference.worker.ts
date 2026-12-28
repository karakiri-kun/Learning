/**
 * Dedicated Web Worker for in-browser WebGPU Gemma 4 (E2B & E4B) inference.
 * Doctor Check [19] restricts `@huggingface/transformers` imports to `*.worker.ts`.
 */

import {
  env,
  InterruptableStoppingCriteria,
  pipeline,
  TextStreamer,
} from '@huggingface/transformers';

env.allowLocalModels = false;
env.useBrowserCache = true;

export interface WorkerChatMessage {
  readonly role: 'system' | 'user' | 'assistant' | 'tool';
  readonly content: string;
}

export type WebGpuWorkerRequest =
  | {
      readonly type: 'load';
      readonly requestId: string;
      readonly modelId: string;
    }
  | {
      readonly type: 'generate';
      readonly requestId: string;
      readonly modelId: string;
      readonly messages: readonly WorkerChatMessage[];
      readonly maxNewTokens?: number;
    }
  | {
      readonly type: 'cancel';
      readonly requestId: string;
    }
  | {
      readonly type: 'unload';
    };

export type WebGpuWorkerResponse =
  | {
      readonly type: 'progress';
      readonly requestId: string;
      readonly file?: string;
      readonly progress?: number;
      readonly loaded?: number;
      readonly total?: number;
      readonly status?: string;
    }
  | {
      readonly type: 'ready';
      readonly requestId: string;
      readonly modelId: string;
    }
  | {
      readonly type: 'delta';
      readonly requestId: string;
      readonly text: string;
    }
  | {
      readonly type: 'done';
      readonly requestId: string;
    }
  | {
      readonly type: 'error';
      readonly requestId?: string;
      readonly error: string;
    };

interface TextGenerationPipelineLike {
  (
    input: readonly WorkerChatMessage[],
    options: Record<string, unknown>
  ): Promise<unknown>;
  tokenizer: ConstructorParameters<typeof TextStreamer>[0];
  dispose?: () => Promise<void>;
}

interface ProgressEventLike {
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
  status?: string;
}

let activeModelId: string | null = null;
let activeGenerator: TextGenerationPipelineLike | null = null;
const activeStoppingCriteria = new Map<string, InterruptableStoppingCriteria>();

function postResponse(message: WebGpuWorkerResponse): void {
  self.postMessage(message);
}

async function disposeActiveModel(): Promise<void> {
  const prev = activeGenerator;
  activeGenerator = null;
  activeModelId = null;
  if (prev && typeof prev.dispose === 'function') {
    try {
      await prev.dispose();
    } catch {
      // Ignore disposal errors when releasing VRAM
    }
  }
}

async function ensureModelLoaded(
  requestId: string,
  modelId: string
): Promise<TextGenerationPipelineLike> {
  if (activeGenerator && activeModelId === modelId) {
    return activeGenerator;
  }

  await disposeActiveModel();

  const created = (await pipeline('text-generation', modelId, {
    device: 'webgpu',
    dtype: 'q4f16',
    progress_callback: (evt: ProgressEventLike) => {
      postResponse({
        type: 'progress',
        requestId,
        file: evt?.file,
        progress: typeof evt?.progress === 'number' ? evt.progress : undefined,
        loaded: typeof evt?.loaded === 'number' ? evt.loaded : undefined,
        total: typeof evt?.total === 'number' ? evt.total : undefined,
        status: evt?.status,
      });
    },
  })) as unknown as TextGenerationPipelineLike;

  activeGenerator = created;
  activeModelId = modelId;
  return created;
}

async function handleLoad(requestId: string, modelId: string): Promise<void> {
  try {
    await ensureModelLoaded(requestId, modelId);
    postResponse({ type: 'ready', requestId, modelId });
  } catch (err) {
    postResponse({
      type: 'error',
      requestId,
      error: err instanceof Error ? err.message : 'Failed to load WebGPU model.',
    });
  }
}

async function handleGenerate(
  requestId: string,
  modelId: string,
  messages: readonly WorkerChatMessage[],
  maxNewTokens: number = 1024
): Promise<void> {
  const stoppingCriteria = new InterruptableStoppingCriteria();
  activeStoppingCriteria.set(requestId, stoppingCriteria);

  try {
    const generator = await ensureModelLoaded(requestId, modelId);
    const streamer = new TextStreamer(generator.tokenizer, {
      skip_prompt: true,
      skip_special_tokens: false,
      callback_function: (text: string) => {
        if (text) {
          postResponse({ type: 'delta', requestId, text });
        }
      },
    });

    await generator(messages, {
      max_new_tokens: maxNewTokens,
      do_sample: false,
      streamer,
      stopping_criteria: [stoppingCriteria],
    });

    postResponse({ type: 'done', requestId });
  } catch (err) {
    postResponse({
      type: 'error',
      requestId,
      error: err instanceof Error ? err.message : 'WebGPU inference failed.',
    });
  } finally {
    activeStoppingCriteria.delete(requestId);
  }
}

self.addEventListener('message', (event: MessageEvent<WebGpuWorkerRequest>) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

  switch (msg.type) {
    case 'load':
      void handleLoad(msg.requestId, msg.modelId);
      break;
    case 'generate':
      void handleGenerate(msg.requestId, msg.modelId, msg.messages, msg.maxNewTokens);
      break;
    case 'cancel': {
      const criteria = activeStoppingCriteria.get(msg.requestId);
      if (criteria) {
        criteria.interrupt();
      }
      break;
    }
    case 'unload':
      for (const criteria of activeStoppingCriteria.values()) {
        criteria.interrupt();
      }
      activeStoppingCriteria.clear();
      void disposeActiveModel();
      break;
  }
});
