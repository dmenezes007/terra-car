import type {
  DataClassification,
  DatasetCatalogItem,
  DataSourceRecord,
  EditorialNarrative,
  IndicatorItem,
  IngestionExecutionRecord,
  LayerDefinition,
  OperationalMetrics,
  QueryFilterInput,
  QueryResultPayload,
  RegulatoryEntry,
  TerritoryRecord,
  TimeSeriesDataset,
} from '../types/terracar';

async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let msg = `Erro HTTP ${res.status}`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody.error) msg = errBody.error;
    } catch {
      // Ignore parse error
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const terraCarApi = {
  getSources: () => fetchApi<{ total: number; verifiedAt: string; sources: DataSourceRecord[] }>('/api/v1/sources'),
  probeSource: (id: string) =>
    fetchApi<{ sourceId: string; reachable: boolean; statusCode: number | null; latencyMs: number; checkedAt: string; note: string }>(
      `/api/v1/sources/${encodeURIComponent(id)}/probe`,
      { method: 'POST' },
    ),
  getDatasets: () => fetchApi<{ total: number; datasets: DatasetCatalogItem[] }>('/api/v1/datasets'),
  getTerritories: (level?: 'uf' | 'municipio', search?: string) => {
    const params = new URLSearchParams();
    if (level) params.set('level', level);
    if (search) params.set('search', search);
    const qs = params.toString();
    return fetchApi<{ total: number; territories: TerritoryRecord[] }>(`/api/v1/territories${qs ? `?${qs}` : ''}`);
  },
  getIndicators: (category?: string) =>
    fetchApi<{ total: number; indicators: IndicatorItem[] }>(
      `/api/v1/indicators${category ? `?category=${encodeURIComponent(category)}` : ''}`,
    ),
  getTimeSeries: (territoryId?: string) =>
    fetchApi<{ total: number; series: TimeSeriesDataset[] }>(
      `/api/v1/timeseries${territoryId ? `?territoryId=${encodeURIComponent(territoryId)}` : ''}`,
    ),
  getLayers: () => fetchApi<{ total: number; layers: LayerDefinition[] }>('/api/v1/layers'),
  getFeatures: (layer: string, bbox?: [number, number, number, number]) => {
    const params = new URLSearchParams({ layer });
    if (bbox) params.set('bbox', bbox.join(','));
    return fetchApi<{ type: 'FeatureCollection'; features: Array<Record<string, unknown>> }>(`/api/v1/features?${params.toString()}`);
  },
  runQuery: (query: QueryFilterInput, signal?: AbortSignal) =>
    fetchApi<QueryResultPayload>('/api/v1/query', {
      method: 'POST',
      body: JSON.stringify(query),
      signal,
    }),
  downloadExport: async (format: 'csv' | 'json' | 'geojson' | 'xlsx', query: QueryFilterInput) => {
    const response = await fetch('/api/v1/exports?download=1', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({format, query}),
    });
    if (!response.ok) throw new Error('Falha ao gerar a exportação.');
    const file = await response.blob();
    const filename = response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? 'terra-car.' + format;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    return {filename, recordCount: Number(response.headers.get('X-Record-Count')), byteLength: file.size};
  },
  importGeoJson: (geojson: unknown) =>
    fetchApi<{
      status: string;
      classification: DataClassification;
      executionId: string;
      sha256: string;
      layerId: string;
      acceptedCount: number;
      rejectedCount: number;
      duplicateCount: number;
      preview: {type: 'FeatureCollection'; features: Array<Record<string, unknown>>};
      piiFieldsBlocked: number;
      strippedAttributesCount: number;
      geodesicAreaTotalHa: number;
      validationErrors: string[];
      privacyNote: string;
    }>('/api/v1/import/geojson', {
      method: 'POST',
      body: JSON.stringify(geojson),
    }),
  getIngestions: () =>
    fetchApi<{
      total: number;
      postgis: {
        mode: string;
        databaseConfigured: boolean;
        spatialIndexesExpected: string[];
        supportedPredicates: string[];
      };
      executions: IngestionExecutionRecord[];
    }>('/api/v1/ingestions'),
  getImpactMetrics: () =>
    fetchApi<{
      editalReference: string;
      measuredInCurrentInstance: {
        latencyP50Ms: number;
        latencyP95Ms: number;
        cacheHitRatePct: number;
        totalRequests: number;
        quarantinedIngestions: number;
        verifiedSourcesCount: number;
        totalRegisteredSources: number;
      };
      engineeringTargets: Array<{
        id: string;
        metric: string;
        target: string;
        status: string;
      }>;
      postgisAdapterPreview: {
        status: {
          mode: string;
          databaseConfigured: boolean;
          spatialIndexesExpected: string[];
          supportedPredicates: string[];
        };
        sampleParameterizedQuery: string;
        parameterCount: number;
      };
    }>('/api/v1/impact-metrics'),
  getNarratives: () => fetchApi<{ total: number; narratives: EditorialNarrative[] }>('/api/v1/narratives'),
  getNarrativeBySlug: (slug: string) => fetchApi<EditorialNarrative>(`/api/v1/narratives/${encodeURIComponent(slug)}`),
  searchKnowledge: (q?: string, topic?: string) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (topic && topic !== 'Todos') params.set('topic', topic);
    const qs = params.toString();
    return fetchApi<{ total: number; topics: string[]; disclaimer: string; entries: RegulatoryEntry[] }>(
      `/api/v1/knowledge${qs ? `?${qs}` : ''}`,
    );
  },
  getMetrics: () => fetchApi<OperationalMetrics>('/api/v1/metrics'),
  runBenchmark: () =>
    fetchApi<{
      executedAt: string;
      environment: string;
      repetitions: number;
      dataset: string;
      queryTested: string;
      results: {
        fullGeoJsonBytes: number;
        fullTabularBytes: number;
        selectiveQueryBytes: number;
        matchingRecords: number;
        reductionVsTabularPct: number;
        reductionVsGeoJsonPct: number;
        coldQueryAvgMs: number;
        warmCacheAvgMs: number;
        heapUsedMb: number;
      };
      limitations: string[];
    }>('/api/v1/benchmark', { method: 'POST' }),
  getOpenApiSpec: () => fetchApi<Record<string, unknown>>('/api/v1/openapi.json'),
};
