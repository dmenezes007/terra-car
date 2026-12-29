import crypto from 'node:crypto';

interface CacheEntry<T> {
  value: T;
  etag: string;
  byteLength: number;
  expiresAt: number;
  createdAt: number;
}

export class MemoryCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private readonly maxEntries: number;
  public hits = 0;
  public misses = 0;

  constructor(maxEntries = 200) {
    this.maxEntries = maxEntries;
  }

  public get<T>(key: string): CacheEntry<T> | null {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses += 1;
      return null;
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      this.misses += 1;
      return null;
    }
    // Refresh LRU order
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits += 1;
    return entry as CacheEntry<T>;
  }

  public set<T>(key: string, value: T, ttlMs = 5 * 60 * 1000): CacheEntry<T> {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }
    const serialized = JSON.stringify(value);
    const byteLength = Buffer.byteLength(serialized, 'utf8');
    const etag = `"${crypto.createHash('sha1').update(serialized).digest('hex').slice(0, 16)}"`;
    const entry: CacheEntry<T> = {
      value,
      etag,
      byteLength,
      expiresAt: Date.now() + ttlMs,
      createdAt: Date.now(),
    };
    this.store.set(key, entry);
    return entry;
  }

  public invalidatePrefix(prefix: string): number {
    let removed = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  public clear(): void {
    this.store.clear();
  }

  public size(): number {
    return this.store.size;
  }
}

export const apiCache = new MemoryCache(250);
