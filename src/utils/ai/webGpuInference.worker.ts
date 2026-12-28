/**
 * Dedicated Web Worker for in-browser WebGPU Gemma 4 (E2B & E4B) inference.
 * Loads `@huggingface/transformers` (`4.3.2`) and ORT WASM from jsDelivr on demand
 * so the static Cloudflare bundle stays strictly under chunk and asset limits.
 */

const TRANSFORMERS_CDN_URL =
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm';

const ORT_WASM_CDN_BASE =
  'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/';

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

interface StoppingCriteriaLike {
  interrupt: () => void;
}

interface TextGenerationPipelineLike {
  (
    input: readonly WorkerChatMessage[],
    options: Record<string, unknown>
  ): Promise<unknown>;
  tokenizer: unknown;
  dispose?: () => Promise<void>;
}

interface TransformersModuleLike {
  env: {
    allowLocalModels: boolean;
    useBrowserCache: boolean;
    backends?: {
      onnx?: {
        wasm?: {
          wasmPaths?: string;
        };
      };
    };
  };
  pipeline: (
    task: string,
    model: string,
    options: Record<string, unknown>
  ) => Promise<TextGenerationPipelineLike>;
  TextStreamer: new (
    tokenizer: unknown,
    options: {
      skip_prompt?: boolean;
      skip_special_tokens?: boolean;
      callback_function?: (text: string) => void;
    }
  ) => unknown;
  InterruptableStoppingCriteria: new () => StoppingCriteriaLike;
}

interface ProgressEventLike {
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
  status?: string;
}

let transformersPromise: Promise<TransformersModuleLike> | null = null;
let activeModelId: string | null = null;
let activeGenerator: TextGenerationPipelineLike | null = null;
const activeStoppingCriteria = new Map<string, StoppingCriteriaLike>();

type WorkerErrorStage = 'runtime' | 'download' | 'inference';

function formatWorkerError(err: unknown, stage: WorkerErrorStage, fallback: string): string {
  const message = err instanceof Error ? err.message : fallback;
  const isNetworkError =
    message === 'Failed to fetch' ||
    message === 'Load failed' ||
    message.includes('NetworkError');

  if (stage === 'runtime') {
    return `Failed to initialize WebGPU/ONNX runtime (${message}).`;
  }
  if (stage === 'download' && isNetworkError) {
    return `Network error downloading Gemma 4 model weights (${message}). Check your internet connection and try again.`;
  }
  if (stage === 'download') {
    return message;
  }
  return message;
}

function postResponse(message: WebGpuWorkerResponse): void {
  self.postMessage(message);
}

async function loadTransformers(): Promise<TransformersModuleLike> {
  if (!transformersPromise) {
    transformersPromise = (
      import(/* @vite-ignore */ TRANSFORMERS_CDN_URL) as Promise<TransformersModuleLike>
    ).then((mod) => {
      mod.env.allowLocalModels = false;
      mod.env.useBrowserCache = true;
      if (mod.env.backends?.onnx?.wasm) {
        mod.env.backends.onnx.wasm.wasmPaths = ORT_WASM_CDN_BASE;
      }
      return mod;
    });
  }
  return transformersPromise;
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
): Promise<{ mod: TransformersModuleLike; generator: TextGenerationPipelineLike }> {
  const mod = await loadTransformers();
  if (activeGenerator && activeModelId === modelId) {
    return { mod, generator: activeGenerator };
  }

  await disposeActiveModel();

  const created = await mod.pipeline('text-generation', modelId, {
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
  });

  activeGenerator = created;
  activeModelId = modelId;
  return { mod, generator: created };
}

async function handleLoad(requestId: string, modelId: string): Promise<void> {
  let stage: WorkerErrorStage = 'runtime';
  try {
    await loadTransformers();
    stage = 'download';
    await ensureModelLoaded(requestId, modelId);
    postResponse({ type: 'ready', requestId, modelId });
  } catch (err) {
    postResponse({
      type: 'error',
      requestId,
      error: formatWorkerError(err, stage, 'Failed to load WebGPU model.'),
    });
  }
}

async function handleGenerate(
  requestId: string,
  modelId: string,
  messages: readonly WorkerChatMessage[],
  maxNewTokens: number = 1024
): Promise<void> {
  let stage: WorkerErrorStage = 'runtime';
  try {
    if (!(activeGenerator && activeModelId === modelId)) {
      postResponse({
        type: 'progress',
        requestId,
        status: 'init',
        progress: 0,
        file: 'Initializing WebGPU runtime',
      });
    }
    await loadTransformers();
    stage = 'download';
    const { mod, generator } = await ensureModelLoaded(requestId, modelId);
    stage = 'inference';
    const stoppingCriteria = new mod.InterruptableStoppingCriteria();
    activeStoppingCriteria.set(requestId, stoppingCriteria);

    const streamer = new mod.TextStreamer(generator.tokenizer, {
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
      error: formatWorkerError(err, stage, 'WebGPU inference failed.'),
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
