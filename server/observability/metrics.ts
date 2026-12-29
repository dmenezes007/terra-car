class MetricsCollector {
  private readonly startedAt = Date.now();
  public totalRequests = 0;
  public errorCount = 0;
  public bytesTransferred = 0;
  public baselineFullBytes = 0;
  private latencies: number[] = [];

  public recordRequest(durationMs: number, responseBytes: number, baselineBytes = responseBytes, isError = false): void {
    this.totalRequests += 1;
    if (isError) this.errorCount += 1;
    this.bytesTransferred += responseBytes;
    this.baselineFullBytes += Math.max(baselineBytes, responseBytes);
    this.latencies.push(durationMs);
    if (this.latencies.length > 500) {
      this.latencies.shift();
    }
  }

  public getPercentile(p: number): number {
    if (this.latencies.length === 0) return 0;
    const sorted = [...this.latencies].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
    return Number(sorted[idx].toFixed(2));
  }

  public getUptimeSeconds(): number {
    return Math.floor((Date.now() - this.startedAt) / 1000);
  }
}

export const metricsCollector = new MetricsCollector();
