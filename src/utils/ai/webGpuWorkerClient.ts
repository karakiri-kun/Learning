/**
 * Lazy main-thread client for `webGpuInference.worker.ts`.
 * Registers the worker-backed `WebGpuRuntimeEngine` with `webGpuLlmClient.ts`.
 * Never instantiates the Worker at module evaluation time.
 */

import type {
  WebGpuModelTierId,
  WebGpuRuntimeEngine,
  WebGpuStreamParams,
} from './webGpuLlmClient.ts';
import type {
  WebGpuWorkerRequest,
  WebGpuWorkerResponse,
  WorkerChatMessage,
} from './webGpuInference.worker.ts';

export interface WebGpuDownloadProgress {
  readonly file?: string;
  readonly progress?: number;
  readonly loaded?: number;
  readonly total?: number;
  readonly status?: string;
}

interface PendingLoad {
  readonly kind: 'load';
  readonly onProgress?: (progress: WebGpuDownloadProgress) => void;
  readonly resolve: (result: { ok: true; modelId: string } | { ok: false; error: string }) => void;
}

interface PendingGenerate {
  readonly kind: 'generate';
  readonly onRawDelta: (chunk: string) => void;
  readonly resolve: () => void;
  readonly reject: (err: Error) => void;
}

type PendingRequest = PendingLoad | PendingGenerate;

let workerInstance: Worker | null = null;
let registered = false;
let requestCounter = 0;
const pendingRequests = new Map<string, PendingRequest>();

function nextRequestId(): string {
  requestCounter += 1;
  return `webgpu-${requestCounter}-${Date.now()}`;
}

function normalizeMessages(
  messages: WebGpuStreamParams['messages']
): WorkerChatMessage[] {
  return messages.map((msg) => ({
    role: msg.role,
    content:
      typeof msg.content === 'string'
        ? msg.content
        : msg.content
            .filter((p): p is { readonly type: 'text'; readonly text: string } => p.type === 'text')
            .map((p) => p.text)
            .join('\n'),
  }));
}

function handleWorkerMessage(event: MessageEvent<WebGpuWorkerResponse>): void {
  const msg = event.data;
  if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

  if (msg.type === 'error' && !msg.requestId) {
    const err = new Error(msg.error || 'WebGPU worker error.');
    for (const pending of pendingRequests.values()) {
      if (pending.kind === 'load') {
        pending.resolve({ ok: false, error: err.message });
      } else {
        pending.reject(err);
      }
    }
    pendingRequests.clear();
    return;
  }

  if (!('requestId' in msg) || !msg.requestId) return;
  const pending = pendingRequests.get(msg.requestId);
  if (!pending) return;

  switch (msg.type) {
    case 'progress':
      if (pending.kind === 'load') {
        pending.onProgress?.({
          file: msg.file,
          progress: msg.progress,
          loaded: msg.loaded,
          total: msg.total,
          status: msg.status,
        });
      }
      break;
    case 'ready':
      if (pending.kind === 'load') {
        pendingRequests.delete(msg.requestId);
        pending.resolve({ ok: true, modelId: msg.modelId });
      }
      break;
    case 'delta':
      if (pending.kind === 'generate') {
        pending.onRawDelta(msg.text);
      }
      break;
    case 'done':
      if (pending.kind === 'generate') {
        pendingRequests.delete(msg.requestId);
        pending.resolve();
      }
      break;
    case 'error':
      pendingRequests.delete(msg.requestId);
      if (pending.kind === 'load') {
        pending.resolve({ ok: false, error: msg.error || 'WebGPU model failed to load.' });
      } else {
        pending.reject(new Error(msg.error || 'WebGPU inference failed.'));
      }
      break;
  }
}

function getOrCreateWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (workerInstance) return workerInstance;

  try {
    const worker = new Worker(
      new URL('./webGpuInference.worker.ts', import.meta.url),
      { type: 'module' }
    );
    worker.addEventListener('message', handleWorkerMessage);
    worker.addEventListener('error', (event) => {
      const err = new Error(event.message || 'WebGPU worker crashed.');
      for (const pending of pendingRequests.values()) {
        if (pending.kind === 'load') {
          pending.resolve({ ok: false, error: err.message });
        } else {
          pending.reject(err);
        }
      }
      pendingRequests.clear();
    });
    workerInstance = worker;
    return worker;
  } catch {
    return null;
  }
}

function postToWorker(worker: Worker, message: WebGpuWorkerRequest): void {
  worker.postMessage(message);
}

function createAbortError(): Error {
  const err = new Error('WebGPU request aborted.');
  err.name = 'AbortError';
  return err;
}

const workerRuntimeEngine: WebGpuRuntimeEngine = {
  id: 'transformers-js-webgpu-worker',
  async streamChat(params: WebGpuStreamParams): Promise<void> {
    const worker = getOrCreateWorker();
    if (!worker) {
      throw new Error('Web Workers are not available in this environment.');
    }

    const { resolveWebGpuModelId } = await import('./webGpuLlmClient.ts');
    const requestId = nextRequestId();
    const modelId = resolveWebGpuModelId(params.modelId);
    const messages = normalizeMessages(params.messages);

    if (params.signal?.aborted) {
      throw createAbortError();
    }

    return new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        postToWorker(worker, { type: 'cancel', requestId });
        pendingRequests.delete(requestId);
        reject(createAbortError());
      };

      params.signal?.addEventListener('abort', onAbort, { once: true });

      pendingRequests.set(requestId, {
        kind: 'generate',
        onRawDelta: params.onRawDelta,
        resolve: () => {
          params.signal?.removeEventListener('abort', onAbort);
          resolve();
        },
        reject: (err) => {
          params.signal?.removeEventListener('abort', onAbort);
          reject(err);
        },
      });

      postToWorker(worker, {
        type: 'generate',
        requestId,
        modelId,
        messages,
        maxNewTokens: Math.min(1024, Math.max(64, Math.floor(params.maxContextTokens / 4))),
      });
    });
  },
};

export async function ensureWebGpuWorkerRegistered(): Promise<boolean> {
  if (typeof Worker === 'undefined') return false;
  if (!registered) {
    const { registerWebGpuRuntime } = await import('./webGpuLlmClient.ts');
    registerWebGpuRuntime(workerRuntimeEngine);
    registered = true;
  }
  return true;
}

export async function preloadWebGpuModel(
  tierId: WebGpuModelTierId,
  onProgress?: (p: WebGpuDownloadProgress) => void,
  signal?: AbortSignal
): Promise<{ ok: true; modelId: string } | { ok: false; error: string }> {
  const worker = getOrCreateWorker();
  if (!worker) {
    return {
      ok: false,
      error: 'Web Workers are not available in this browser — use local Ollama or Offline Reference.',
    };
  }

  await ensureWebGpuWorkerRegistered();
  const { WEBGPU_MODEL_TIERS } = await import('./webGpuLlmClient.ts');
  const modelId = WEBGPU_MODEL_TIERS[tierId].modelId;
  const requestId = nextRequestId();

  if (signal?.aborted) {
    return { ok: false, error: 'Model download cancelled.' };
  }

  return new Promise((resolve) => {
    const onAbort = () => {
      pendingRequests.delete(requestId);
      postToWorker(worker, { type: 'unload' });
      resolve({ ok: false, error: 'Model download cancelled.' });
    };

    signal?.addEventListener('abort', onAbort, { once: true });

    pendingRequests.set(requestId, {
      kind: 'load',
      onProgress,
      resolve: (result) => {
        signal?.removeEventListener('abort', onAbort);
        resolve(result);
      },
    });

    postToWorker(worker, { type: 'load', requestId, modelId });
  });
}

export function unloadWebGpuModel(): void {
  if (!workerInstance) return;
  postToWorker(workerInstance, { type: 'unload' });
}
