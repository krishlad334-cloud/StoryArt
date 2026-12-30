import { env } from '../config/env';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cacheStore = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();

const MAX_CACHE_ENTRIES = 250;

/**
 * Returns a cached response when warm or coalesces concurrent requests onto a single compute call.
 * Skips persistent TTL caching during automated tests so test assertions always read fresh mutations.
 */
export async function getOrSetCache<T>(
  key: string,
  ttlMs: number,
  compute: () => Promise<T>
): Promise<T> {
  const bypassTtl = env.isTest || ttlMs <= 0;
  const now = Date.now();

  if (!bypassTtl) {
    const existing = cacheStore.get(key) as CacheEntry<T> | undefined;
    if (existing && existing.expiresAt > now) {
      return existing.value;
    }
  }

  const inflight = inflightRequests.get(key) as Promise<T> | undefined;
  if (inflight) {
    return inflight;
  }

  const promise = compute()
    .then((result) => {
      if (!bypassTtl) {
        if (cacheStore.size >= MAX_CACHE_ENTRIES) {
          const oldestKey = cacheStore.keys().next().value;
          if (oldestKey !== undefined) {
            cacheStore.delete(oldestKey);
          }
        }
        cacheStore.set(key, { value: result, expiresAt: Date.now() + ttlMs });
      }
      return result;
    })
    .finally(() => {
      inflightRequests.delete(key);
    });

  inflightRequests.set(key, promise);
  return promise;
}

export function invalidateCacheByPrefix(...prefixes: string[]): void {
  for (const key of cacheStore.keys()) {
    if (prefixes.some((prefix) => key.startsWith(prefix))) {
      cacheStore.delete(key);
    }
  }
}

export function invalidateAllPublicCatalogCache(): void {
  invalidateCacheByPrefix(
    'homepage:',
    'categories:',
    'products:',
    'auctions:',
    'canvas-cat-ids',
    'settings:',
    'admin:dashboard:'
  );
}
