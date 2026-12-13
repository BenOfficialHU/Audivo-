import { log } from "../logger";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * In-memory TTL cache with in-flight request coalescing.
 * YouTube ToS: do not cache longer than needed; default 1h for search pages.
 */
export class TtlCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private inflight = new Map<string, Promise<unknown>>();

  constructor(private readonly defaultTtlMs: number) {}

  get<T>(key: string): T | undefined {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (Date.now() > hit.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return hit.value as T;
  }

  set<T>(key: string, value: T, ttlMs = this.defaultTtlMs): void {
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  async getOrLoad<T>(key: string, loader: () => Promise<T>, ttlMs = this.defaultTtlMs): Promise<{ value: T; cached: boolean }> {
    const existing = this.get<T>(key);
    if (existing !== undefined) {
      return { value: existing, cached: true };
    }

    const pending = this.inflight.get(key) as Promise<T> | undefined;
    if (pending) {
      const value = await pending;
      return { value, cached: false };
    }

    const promise = loader()
      .then((value) => {
        this.set(key, value, ttlMs);
        return value;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    try {
      const value = await promise;
      return { value, cached: false };
    } catch (err) {
      log.warn("cache_loader_failed", { key, error: String(err) });
      throw err;
    }
  }

  clear(): void {
    this.store.clear();
  }
}

export function normalizeSearchQuery(q: string): string {
  return q.trim().replace(/\s+/g, " ").toLocaleLowerCase("hu-HU");
}
