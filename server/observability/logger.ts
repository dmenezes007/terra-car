export interface LogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  event: string;
  details?: Record<string, unknown>;
}

class RuntimeObservability {
  private readonly startedAt = Date.now();
  private totalRequests = 0;
  private apiRequests = 0;
  private errorCount = 0;
  private cacheHits = 0;
  private cacheMisses = 0;
  private granularQueries = 0;
  private bytesTransferred = 0;
  private bytesSavedByGranularity = 0;
  private readonly latenciesMs: number[] = [];
  private readonly recentLogs: LogEntry[] = [];

  log(level: LogEntry['level'], event: string, details?: Record<string, unknown>) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      event,
      details,
    };
    this.recentLogs.push(entry);
    if (this.recentLogs.length > 200) {
      this.recentLogs.shift();
    }
    if (process.env.NODE_ENV !== 'test') {
      const line = JSON.stringify(entry);
      if (level === 'error') {
        console.error(line);
      } else {
        console.log(line);
      }
    }
  }

  recordRequest(durationMs: number, isApi: boolean, statusCode: number, bytesSent: number) {
    this.totalRequests += 1;
    if (isApi) {
      this.apiRequests += 1;
      this.latenciesMs.push(durationMs);
      if (this.latenciesMs.length > 500) {
        this.latenciesMs.shift();
      }
    }
    if (statusCode >= 400) {
      this.errorCount += 1;
    }
    this.bytesTransferred += bytesSent;
  }

  recordCacheHit() {
    this.cacheHits += 1;
  }

  recordCacheMiss() {
    this.cacheMisses += 1;
  }

  recordGranularSaving(fullBytes: number, servedBytes: number) {
    this.granularQueries += 1;
    if (fullBytes > servedBytes) {
      this.bytesSavedByGranularity += fullBytes - servedBytes;
    }
  }

  getMetrics() {
    const sorted = [...this.latenciesMs].sort((a, b) => a - b);
    const avgLatencyMs =
      sorted.length > 0 ? sorted.reduce((acc, v) => acc + v, 0) / sorted.length : 0;
    const p95Index = sorted.length > 0 ? Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95)) : 0;
    const p95LatencyMs = sorted.length > 0 ? sorted[p95Index] : 0;
    const totalCacheOps = this.cacheHits + this.cacheMisses;
    const cacheHitRatePct = totalCacheOps > 0 ? (this.cacheHits / totalCacheOps) * 100 : 0;
    const mem = process.memoryUsage();

    return {
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      startedAt: new Date(this.startedAt).toISOString(),
      requests: {
        total: this.totalRequests,
        api: this.apiRequests,
        errors: this.errorCount,
        granularQueries: this.granularQueries,
      },
      latency: {
        avgMs: Number(avgLatencyMs.toFixed(2)),
        p95Ms: Number(p95LatencyMs.toFixed(2)),
        samples: sorted.length,
      },
      cache: {
        hits: this.cacheHits,
        misses: this.cacheMisses,
        hitRatePct: Number(cacheHitRatePct.toFixed(1)),
      },
      efficiency: {
        bytesTransferred: this.bytesTransferred,
        bytesSavedByGranularity: this.bytesSavedByGranularity,
      },
      process: {
        rssMb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
        heapUsedMb: Number((mem.heapUsed / (1024 * 1024)).toFixed(1)),
        nodeVersion: process.version,
      },
    };
  }
}

export const observability = new RuntimeObservability();
