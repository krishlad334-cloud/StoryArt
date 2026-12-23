import { describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env';
import { getOrSetCache, invalidateAllPublicCatalogCache } from '../src/utils/memoryCache';

describe('Backend Public Catalog Memory Cache', () => {
  it('caches values within TTL, coalesces concurrent calls, and clears on invalidation', async () => {
    const prevIsTest = env.isTest;
    env.isTest = false;
    invalidateAllPublicCatalogCache();

    try {
      const compute = vi.fn(async () => ({ items: ['canvas-1'] }));

      const [a, b] = await Promise.all([
        getOrSetCache('homepage:test', 10_000, compute),
        getOrSetCache('homepage:test', 10_000, compute),
      ]);
      expect(a).toEqual({ items: ['canvas-1'] });
      expect(b).toEqual({ items: ['canvas-1'] });
      expect(compute).toHaveBeenCalledTimes(1);

      const c = await getOrSetCache('homepage:test', 10_000, compute);
      expect(c).toEqual({ items: ['canvas-1'] });
      expect(compute).toHaveBeenCalledTimes(1);

      invalidateAllPublicCatalogCache();
      await getOrSetCache('homepage:test', 10_000, compute);
      expect(compute).toHaveBeenCalledTimes(2);
    } finally {
      invalidateAllPublicCatalogCache();
      env.isTest = prevIsTest;
    }
  });
});
