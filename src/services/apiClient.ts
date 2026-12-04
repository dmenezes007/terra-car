import type {
  BenchmarkMeasurement,
  ConnectorRecord,
  DatasetCatalogItem,
  GranularQueryPayload,
  IndicatorItem,
  KnowledgeArticle,
  NarrativeStory,
  TerritoryRecord,
  TimeSeriesDataset,
} from '../types/api';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let errMsg = `Erro HTTP ${res.status}`;
    try {
      const parsed = (await res.json()) as {error?: {message?: string}};
      if (parsed?.error?.message) errMsg = parsed.error.message;
    } catch {
      // keep default message
    }
    throw new Error(errMsg);
  }
  return (await res.json()) as T;
}

export const api = {
  getReadiness: () =>
    fetchJson<{
      ready: boolean;
      mode: string;
      pilotTerritory: string;
      officialSnapshotsLoaded: Record<string, number>;
      productionServicesProvisioned: Record<string, boolean>;
    }>('/api/v1/readiness'),

  getIndicators: (scope: 'BR' | 'RJ' = 'RJ') =>
    fetchJson<{scope: 'BR' | 'RJ'; items: IndicatorItem[]}>(`/api/v1/indicators?scope=${scope}`),

  getTerritories: (params?: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams();
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== '') sp.set(k, String(v));
      }
    }
    return fetchJson<{
      items: TerritoryRecord[];
      pagination: {page: number; pageSize: number; total: number; totalPages: number};
      provenance: {institution: string; referenceDate: string; status: string};
    }>(`/api/v1/territories?${sp.toString()}`);
  },

  getTerritoryById: (id: string) =>
    fetchJson<{territory: TerritoryRecord; timeSeries: TimeSeriesDataset[]}>(
      `/api/v1/territories/${encodeURIComponent(id)}`
    ),

  getTimeSeries: (territoryId: string) =>
    fetchJson<{territoryId: string; series: TimeSeriesDataset[]}>(
      `/api/v1/timeseries?territoryId=${encodeURIComponent(territoryId)}`
    ),

  getLayers: () =>
    fetchJson<{
      items: Array<{
        id: string;
        name: string;
        type: string;
        status: string;
        source: string;
        featureCount?: number;
        defaultVisible: boolean;
        isSynthetic?: boolean;
        limitations?: string;
      }>;
    }>('/api/v1/layers'),

  getFeatures: (layer: string, bbox?: string) => {
    const sp = new URLSearchParams({layer});
    if (bbox) sp.set('bbox', bbox);
    return fetchJson<{
      type: 'FeatureCollection';
      metadata: {
        layer: string;
        crs: string;
        featureCount: number;
        totalInLayer: number;
        source: string;
        status: string;
      };
      features: Array<{
        type: 'Feature';
        id?: string;
        properties: Record<string, unknown>;
        geometry: {type: string; coordinates: unknown};
      }>;
    }>(`/api/v1/features?${sp.toString()}`);
  },

  runQuery: (payload: GranularQueryPayload, signal?: AbortSignal) =>
    fetchJson<{
      items: Array<Record<string, unknown>>;
      pagination: {page: number; pageSize: number; total: number; totalPages: number};
      telemetry: {
        executionMs: number;
        payloadBytes: number;
        fullDatasetReferenceBytes: number;
        estimatedReductionPct: number;
        activeFilterCount: number;
        combinator: 'AND' | 'OR';
      };
      provenance: {dataset: string; source: string; status: string; referenceDate: string};
    }>('/api/v1/query', {
      method: 'POST',
      body: JSON.stringify(payload),
      signal,
    }),

  createExport: (format: 'csv' | 'json' | 'geojson' | 'geoparquet', query: GranularQueryPayload) =>
    fetchJson<{
      id: string;
      format: string;
      filename: string;
      recordCount: number;
      bytes: number;
      createdAt: string;
      expiresAt: string;
      downloadUrl: string;
    }>('/api/v1/exports', {
      method: 'POST',
      body: JSON.stringify({format, query}),
    }),

  importSicarGeoJson: (fileName: string, geojson: unknown) =>
    fetchJson<{
      status: string;
      importedCount: number;
      strippedPiiFields: string[];
      totalGeodesicHa: number;
      privacyNote: string;
    }>('/api/v1/imports/sicar', {
      method: 'POST',
      body: JSON.stringify({fileName, geojson}),
    }),

  getSources: () =>
    fetchJson<{items: ConnectorRecord[]; summary: Record<string, number>}>('/api/v1/sources'),

  verifySource: (id: string) =>
    fetchJson<{
      connector: ConnectorRecord;
      httpStatus: number | null;
      latencyMs: number;
      verified: boolean;
      message: string;
    }>(`/api/v1/sources/${encodeURIComponent(id)}/verify`, {method: 'POST'}),

  getDatasets: () => fetchJson<{items: DatasetCatalogItem[]; total: number}>('/api/v1/datasets'),

  getNarratives: () => fetchJson<{items: NarrativeStory[]; total: number}>('/api/v1/narratives'),

  getKnowledge: (q?: string, category?: string) => {
    const sp = new URLSearchParams();
    if (q) sp.set('q', q);
    if (category && category !== 'Todas') sp.set('category', category);
    return fetchJson<{items: KnowledgeArticle[]; total: number; categories: string[]}>(
      `/api/v1/knowledge?${sp.toString()}`
    );
  },

  getMetadata: () =>
    fetchJson<{
      product: Record<string, string>;
      inovaCarTraceability: Array<{
        criterion: string;
        feature: string;
        component: string;
        status: string;
      }>;
    }>('/api/v1/metadata'),

  getMetrics: () =>
    fetchJson<{
      runtime: {
        uptimeSeconds: number;
        startedAt: string;
        requests: {total: number; api: number; errors: number; granularQueries: number};
        latency: {avgMs: number; p95Ms: number; samples: number};
        cache: {hits: number; misses: number; hitRatePct: number};
        efficiency: {bytesTransferred: number; bytesSavedByGranularity: number};
        process: {rssMb: number; heapUsedMb: number; nodeVersion: string};
      };
      cache: {entries: number; maxEntries: number};
      lastBenchmark: BenchmarkMeasurement | null;
      activeExportJobs: number;
    }>('/api/v1/metrics'),

  runBenchmark: (repetitions = 12) =>
    fetchJson<BenchmarkMeasurement>('/api/v1/benchmark/run', {
      method: 'POST',
      body: JSON.stringify({repetitions}),
    }),

  getOpenApi: () => fetchJson<Record<string, unknown>>('/api/v1/openapi.json'),
};
