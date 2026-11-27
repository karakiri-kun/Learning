export interface LruCacheOptions {
  maxSize: number;
  ttlMs?: number;
}

interface LruEntry<V> {
  value: V;
  storedAt: number;
}

/**
 * Generic bounded TTL-aware Least Recently Used (LRU) cache shared by both
 * client-side and server-side modules.
 */
export class LruCache<K, V> {
  private readonly map = new Map<K, LruEntry<V>>();
  private readonly maxSize: number;
  private readonly ttlMs: number | null;

  constructor({ maxSize, ttlMs }: LruCacheOptions) {
    this.maxSize = Math.max(1, Math.floor(maxSize));
    this.ttlMs = typeof ttlMs === 'number' && ttlMs > 0 ? ttlMs : null;
  }

  get size(): number {
    return this.map.size;
  }

  has(key: K, now = Date.now()): boolean {
    const entry = this.map.get(key);
    if (!entry) return false;
    if (this.ttlMs !== null && now - entry.storedAt > this.ttlMs) {
      this.map.delete(key);
      return false;
    }
    return true;
  }

  get(key: K, now = Date.now()): V | null {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (this.ttlMs !== null && now - entry.storedAt > this.ttlMs) {
      this.map.delete(key);
      return null;
    }
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V, now = Date.now()): void {
    if (this.map.has(key)) {
      this.map.delete(key);
    }
    this.map.set(key, { value, storedAt: now });
    while (this.map.size > this.maxSize) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey === undefined) break;
      this.map.delete(oldestKey);
    }
  }

  delete(key: K): boolean {
    return this.map.delete(key);
  }

  clear(): void {
    this.map.clear();
  }

  pruneExpired(now = Date.now()): number {
    if (this.ttlMs === null) return 0;
    let removed = 0;
    for (const [key, entry] of this.map) {
      if (now - entry.storedAt > this.ttlMs) {
        this.map.delete(key);
        removed++;
      }
    }
    return removed;
  }
}

/**
 * Shared output truncation primitive for Rust compiler stdout/stderr buffers.
 */
export function clampOutputText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}\n... [output truncated]`;
}
