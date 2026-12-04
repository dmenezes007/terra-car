import crypto from 'crypto';
import {observability} from '../observability/logger.ts';

interface CacheItem<T> {
  value: T;
  etag: string;
  expiresAt: number;
  createdAt: number;
}

export class MemoryCache {
  private readonly store = new Map<string, CacheItem<unknown>>();
  private readonly maxEntries: number;

  constructor(maxEntries = 250) {
    this.maxEntries = maxEntries;
  }

  computeEtag(payload: unknown): string {
    const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return `"${crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16)}"`;
  }

  get<T>(key: string): {value: T; etag: string} | null {
    const item = this.store.get(key);
    if (!item) {
      observability.recordCacheMiss();
      return null;
    }
    if (Date.now() > item.expiresAt) {
      this.store.delete(key);
      observability.recordCacheMiss();
      return null;
    }
    observability.recordCacheHit();
    return {value: item.value as T, etag: item.etag};
  }

  set<T>(key: string, value: T, ttlSeconds = 300): string {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) {
        this.store.delete(oldestKey);
      }
    }
    const etag = this.computeEtag(value);
    this.store.set(key, {
      value,
      etag,
      createdAt: Date.now(),
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
    return etag;
  }

  invalidate(prefix?: string) {
    if (!prefix) {
      this.store.clear();
      return;
    }
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }

  stats() {
    return {
      entries: this.store.size,
      maxEntries: this.maxEntries,
    };
  }
}

export const apiCache = new MemoryCache(300);
