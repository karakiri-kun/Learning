/**
 * Reusable Idempotent External Sync Engine & Invariant Verifier.
 *
 * Solves the 4 hardest failure modes of client-to-3P API synchronization
 * (Google Calendar, GitHub Gist, Notion, CalDAV, Todoist, etc.) once for the entire repo:
 *  1. Non-Destructive Ownership Isolation (`isOwnedRemote`): never touches user-created records
 *     that lack the workbench ownership tag.
 *  2. Zero-Write Change Detection (`hasChanged`): compares existing remote state against the
 *     desired payload so syncing twice produces 0 redundant write calls (`unchanged`).
 *  3. Duplicate & Orphan Cleanup: automatically cleans up duplicate remote records for the same
 *     local entity key and deletes stale workbench-owned records when local schedules rebalance.
 *  4. Resilient Transport (`executeWithExponentialBackoff`, `paginateCursorPages`,
 *     `runWithBoundedConcurrency`): fail-fast 401 expiry, `Retry-After` + exponential backoff
 *     for 429/502/503/504, bounded cursor pagination, and bounded parallel mutations.
 */

export interface IdempotentSyncDiff<TLocal, TRemote, TPayload> {
  toCreate: Array<{ local: TLocal; payload: TPayload }>;
  toUpdate: Array<{ remoteId: string; local: TLocal; payload: TPayload; remote: TRemote }>;
  unchanged: Array<{ remoteId: string; local: TLocal; remote: TRemote }>;
  toDelete: TRemote[];
}

export interface IdempotentDiffAdapter<TLocal, TRemote, TPayload> {
  /** Returns true if the local item should be present on the remote service */
  isLocalActive?: (local: TLocal) => boolean;
  /** Stable unique ID for the local entity (e.g. study block ID) */
  getLocalKey: (local: TLocal) => string;
  /** Remote primary ID (e.g. Google Calendar `event.id`) */
  getRemoteId: (remote: TRemote) => string;
  /**
   * Returns true ONLY if the remote item carries this workbench's ownership tag.
   * Any remote item returning false is completely ignored (never updated or deleted).
   */
  isOwnedRemote: (remote: TRemote) => boolean;
  /** Extracts the corresponding local entity key stored in the remote item's metadata */
  getRemoteLocalKey: (remote: TRemote) => string | undefined | null;
  /** Projects an active local item into the desired remote API payload */
  buildPayload: (local: TLocal) => TPayload;
  /**
   * Returns true ONLY when the existing remote item materially differs from `desiredPayload`.
   * Must return false when `existingRemote` already reflects `desiredPayload`.
   */
  hasChanged: (existingRemote: TRemote, desiredPayload: TPayload) => boolean;
}

/**
 * Computes an idempotent create / update / unchanged / delete reconciliation plan
 * between local entities and existing remote records.
 */
export function planIdempotentOwnedDiff<TLocal, TRemote, TPayload>(params: {
  localItems: readonly TLocal[];
  remoteItems: readonly TRemote[];
  adapter: IdempotentDiffAdapter<TLocal, TRemote, TPayload>;
}): IdempotentSyncDiff<TLocal, TRemote, TPayload> {
  const { localItems, remoteItems, adapter } = params;
  const activeLocals = adapter.isLocalActive
    ? localItems.filter((item) => adapter.isLocalActive!(item))
    : localItems;

  const ownedRemotes = remoteItems.filter((remote) => adapter.isOwnedRemote(remote));

  const existingByLocalKey = new Map<string, TRemote>();
  const duplicatesToDelete: TRemote[] = [];

  for (const remote of ownedRemotes) {
    const localKey = adapter.getRemoteLocalKey(remote);
    if (!localKey) continue;
    if (existingByLocalKey.has(localKey)) {
      duplicatesToDelete.push(remote);
    } else {
      existingByLocalKey.set(localKey, remote);
    }
  }

  const toCreate: IdempotentSyncDiff<TLocal, TRemote, TPayload>['toCreate'] = [];
  const toUpdate: IdempotentSyncDiff<TLocal, TRemote, TPayload>['toUpdate'] = [];
  const unchanged: IdempotentSyncDiff<TLocal, TRemote, TPayload>['unchanged'] = [];
  const activeLocalKeys = new Set<string>();

  for (const local of activeLocals) {
    const localKey = adapter.getLocalKey(local);
    activeLocalKeys.add(localKey);
    const payload = adapter.buildPayload(local);
    const existing = existingByLocalKey.get(localKey);

    if (!existing) {
      toCreate.push({ local, payload });
    } else if (adapter.hasChanged(existing, payload)) {
      toUpdate.push({
        remoteId: adapter.getRemoteId(existing),
        local,
        payload,
        remote: existing,
      });
    } else {
      unchanged.push({
        remoteId: adapter.getRemoteId(existing),
        local,
        remote: existing,
      });
    }
  }

  const toDelete: TRemote[] = [...duplicatesToDelete];
  for (const [localKey, remote] of existingByLocalKey.entries()) {
    if (!activeLocalKeys.has(localKey)) {
      toDelete.push(remote);
    }
  }

  return { toCreate, toUpdate, unchanged, toDelete };
}

/**
 * Built-in contract verifier for any `IdempotentDiffAdapter`.
 * Proves in one call that:
 *  1. Initial sync creates all active items and never touches untagged personal items.
 *  2. Immediate second sync (with identical local state) converges to 0 creates,
 *     0 updates, 0 deletes, and 100% unchanged.
 *  3. Duplicate remote items for the same key are automatically scheduled for deletion.
 */
export function verifyIdempotentSyncAdapterConvergence<TLocal, TRemote, TPayload>(params: {
  sampleLocalItems: readonly TLocal[];
  unownedPersonalRemoteItems: readonly TRemote[];
  adapter: IdempotentDiffAdapter<TLocal, TRemote, TPayload>;
  projectPayloadToRemote: (localKey: string, payload: TPayload, remoteId: string) => TRemote;
}): { ok: boolean; errors: string[] } {
  const { sampleLocalItems, unownedPersonalRemoteItems, adapter, projectPayloadToRemote } = params;
  const errors: string[] = [];

  const activeCount = adapter.isLocalActive
    ? sampleLocalItems.filter((item) => adapter.isLocalActive!(item)).length
    : sampleLocalItems.length;

  // Pass 1: Cold sync against only personal untagged items
  const firstPass = planIdempotentOwnedDiff({
    localItems: sampleLocalItems,
    remoteItems: unownedPersonalRemoteItems,
    adapter,
  });

  if (firstPass.toCreate.length !== activeCount) {
    errors.push(
      `Pass 1 expected ${activeCount} toCreate items, got ${firstPass.toCreate.length}`
    );
  }
  if (firstPass.toUpdate.length !== 0 || firstPass.toDelete.length !== 0) {
    errors.push(
      `Pass 1 should not update or delete untagged personal items (toUpdate=${firstPass.toUpdate.length}, toDelete=${firstPass.toDelete.length})`
    );
  }

  // Simulate remote state after Pass 1 completes
  const syncedRemotes: TRemote[] = firstPass.toCreate.map((entry, idx) =>
    projectPayloadToRemote(adapter.getLocalKey(entry.local), entry.payload, `sim-remote-${idx + 1}`)
  );

  // Pass 2: Immediate re-sync with identical inputs MUST produce 0 writes
  const secondPass = planIdempotentOwnedDiff({
    localItems: sampleLocalItems,
    remoteItems: [...unownedPersonalRemoteItems, ...syncedRemotes],
    adapter,
  });

  if (
    secondPass.toCreate.length !== 0 ||
    secondPass.toUpdate.length !== 0 ||
    secondPass.toDelete.length !== 0 ||
    secondPass.unchanged.length !== activeCount
  ) {
    errors.push(
      `Pass 2 failed idempotence convergence: expected 0 writes and ${activeCount} unchanged, got create=${secondPass.toCreate.length}, update=${secondPass.toUpdate.length}, delete=${secondPass.toDelete.length}, unchanged=${secondPass.unchanged.length}. Check adapter.hasChanged() normalization!`
    );
  }

  // Pass 3: Duplicate remote record for the first synced item must be cleaned up automatically
  if (syncedRemotes.length > 0 && firstPass.toCreate.length > 0) {
    const firstCreated = firstPass.toCreate[0];
    const duplicateRemote = projectPayloadToRemote(
      adapter.getLocalKey(firstCreated.local),
      firstCreated.payload,
      'sim-remote-duplicate'
    );
    const thirdPass = planIdempotentOwnedDiff({
      localItems: sampleLocalItems,
      remoteItems: [...unownedPersonalRemoteItems, ...syncedRemotes, duplicateRemote],
      adapter,
    });
    if (thirdPass.toDelete.length !== 1 || adapter.getRemoteId(thirdPass.toDelete[0]) !== 'sim-remote-duplicate') {
      errors.push('Pass 3 failed to mark duplicate remote record for deletion.');
    }
  }

  return { ok: errors.length === 0, errors };
}

export interface BackoffRetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  sleepFn?: (ms: number) => Promise<void>;
  onAuthExpired?: () => void;
  createAuthExpiredError?: () => Error;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Executes an authenticated `fetch` request with fail-fast 401 session expiry detection
 * and bounded exponential backoff on transient 429 / 502 / 503 / 504 responses.
 */
export async function executeWithExponentialBackoff(
  fetchFn: typeof fetch,
  url: string,
  init: RequestInit,
  options: BackoffRetryOptions = {}
): Promise<Response> {
  const maxRetries = options.maxRetries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 300;
  const sleep = options.sleepFn ?? defaultSleep;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetchFn(url, init);
    if (res.status === 401) {
      options.onAuthExpired?.();
      throw options.createAuthExpiredError
        ? options.createAuthExpiredError()
        : new Error('Authentication session expired (401).');
    }
    const isRetryable =
      res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
    if (!isRetryable || attempt === maxRetries) {
      return res;
    }
    const retryAfterRaw = res.headers?.get?.('retry-after');
    const retryAfterSec = retryAfterRaw ? Number.parseInt(retryAfterRaw, 10) : Number.NaN;
    const delayMs =
      Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? Math.min(retryAfterSec * 1_000, 10_000)
        : baseDelayMs * Math.pow(2, attempt);
    await sleep(delayMs);
  }

  throw new Error('External API request exhausted retries.');
}

/**
 * Generic loop-bounded cursor pagination collector (`nextPageToken` / cursor APIs).
 */
export async function paginateCursorPages<TItem>(params: {
  maxPages?: number;
  fetchPage: (pageToken: string | undefined, pageIndex: number) => Promise<{
    items?: readonly TItem[];
    nextPageToken?: string;
  }>;
}): Promise<TItem[]> {
  const maxPages = params.maxPages ?? 20;
  const allItems: TItem[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < maxPages; page++) {
    const data = await params.fetchPage(pageToken, page);
    if (Array.isArray(data.items)) {
      allItems.push(...data.items);
    }
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }

  return allItems;
}

/**
 * Runs asynchronous tasks over `items` with a bounded worker pool so batch syncs
 * stay fast without triggering 429 rate-limit bursts.
 */
export async function runWithBoundedConcurrency<T>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  if (items.length === 0) return;
  let cursor = 0;
  const runners = Array.from({ length: Math.min(Math.max(1, limit), items.length) }, async () => {
    while (cursor < items.length) {
      const nextIdx = cursor++;
      await worker(items[nextIdx]);
    }
  });
  await Promise.all(runners);
}
