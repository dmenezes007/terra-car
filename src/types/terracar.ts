export type IntegrationStatus =
  | 'Verificada e funcional'
  | 'Funcional com limitações'
  | 'Dependente de credenciais'
  | 'Dependente de importação manual'
  | 'Temporariamente indisponível'
  | 'Não verificada';

export type DataClassification =
  | 'official'
  | 'derived'
  | 'historical'
  | 'demonstration'
  | 'conceptual'
  | 'third_party_authorized'
  | 'unverified'
  | 'unavailable';

export type SpatialPredicate = 'intersects' | 'contains' | 'centroid';

export type PerspectiveId =
  | 'administracao_publica'
  | 'pesquisa'
  | 'meio_ambiente'
  | 'credito_sustentavel'
  | 'sociedade';

export interface IngestionExecutionRecord {
  executionId: string;
  sourceLabel: string;
  sha256: string;
  status: 'quarantined' | 'rejected' | 'published';
  classification: DataClassification;
  submittedCount: number;
  acceptedCount: number;
  rejectedCount: number;
  duplicateCount: number;
  piiFieldsBlocked: number;
  strippedAttributesCount: number;
  geodesicAreaTotalHa: number;
  validationErrors: string[];
  createdAt: string;
  publishedAt: string | null;
  reviewedBy: string | null;
  reviewNotes: string | null;
}

export interface ProvenanceMetadata {
  institution: string;
  dataset: string;
  version: string;
  referenceDate: string;
  retrievedAt: string;
  license: string;
  methodology: string;
  transformations: string[];
  limitations: string[];
  classification: DataClassification;
  officialUrl: string;
}

export interface DataSourceRecord {
  id: string;
  institution: string;
  name: string;
  institutionalUrl: string;
  verifiedTechnicalUrl: string | null;
  serviceType: string;
  dataFormat: string;
  authRequirement: string;
  license: string;
  coverage: string;
  updateFrequency: string;
  schemaSummary: string;
  lastVerification: string;
  lastSuccessfulRetrieval: string | null;
  lastDatasetUpdate: string | null;
  status: IntegrationStatus;
  limitations: string[];
  cachePolicy: string;
  enabled: boolean;
}

export interface DatasetCatalogItem {
  id: string;
  title: string;
  sourceId: string;
  institution: string;
  classification: DataClassification;
  format: string[];
  crs: string;
  coverage: string;
  referenceDate: string;
  retrievedAt: string;
  updateFrequency: string;
  license: string;
  recordCount: number;
  estimatedSizeBytes: number;
  description: string;
  dictionary: Array<{
    field: string;
    originalField: string;
    type: string;
    unit?: string;
    description: string;
  }>;
  provenance: ProvenanceMetadata;
}

export interface TerritoryRecord {
  id: string;
  ibgeCode: string;
  name: string;
  level: 'pais' | 'regiao' | 'uf' | 'municipio';
  uf?: string;
  ufName?: string;
  region: string;
  microregion?: string;
  mesoregion?: string;
  biomePrimary: string;
  areaKm2: number;
  areaHa: number;
  harvestedAreaHa2023: number | null;
  harvestedSharePct: number | null;
  centroid: [number, number]; // [lon, lat] EPSG:4326
  bbox: [number, number, number, number]; // [minLon, minLat, maxLon, maxLat]
  isPilot: boolean;
  classification: DataClassification;
  sourceId: string;
}

export interface IndicatorItem {
  id: string;
  title: string;
  category: 'territorial' | 'agricola' | 'cadastral' | 'eficiencia';
  value: number;
  unit: string;
  formattedValue: string;
  territoryId: string;
  territoryName: string;
  referenceDate: string;
  universe: string;
  denominator: string;
  methodology: string;
  limitations: string[];
  classification: DataClassification;
  provenance: ProvenanceMetadata;
}

export interface TimeSeriesPoint {
  year: number;
  value: number;
  absoluteChange: number | null;
  percentChange: number | null;
}

export interface TimeSeriesDataset {
  id: string;
  title: string;
  category: 'uso_agricola' | 'evolucao_cadastral' | 'cobertura_solo';
  territoryId: string;
  territoryName: string;
  unit: string;
  points: TimeSeriesPoint[];
  classification: DataClassification;
  provenance: ProvenanceMetadata;
}

export interface LayerDefinition {
  id: string;
  name: string;
  category: 'limites' | 'ambiental' | 'cadastral_demo' | 'referencia';
  description: string;
  color: string;
  secondaryColor?: string;
  crs: string;
  geometryType: string;
  defaultVisible: boolean;
  defaultOpacity: number;
  featureCount: number;
  classification: DataClassification;
  provenance: ProvenanceMetadata;
}

export interface RegulatoryEntry {
  id: string;
  topic: string;
  title: string;
  summary: string;
  body: string;
  keywords: string[];
  officialSource: string;
  legalProvision: string;
  jurisdiction: 'Federal' | 'Estadual (RJ)' | 'Técnico-Metodológico';
  referenceDate: string;
  lastRevision: string;
  officialUrl: string;
  reviewStatus: 'Verificado contra texto legal vigente' | 'Referência metodológica aberta';
  limitations: string;
  crossReferences: string[];
}

export interface NarrativeChapter {
  id: string;
  index: number;
  title: string;
  headline: string;
  body: string;
  territoryId?: string;
  coordinates?: [number, number];
  zoom?: number;
  highlightMetric?: {
    label: string;
    value: string;
    unit: string;
    classification: DataClassification;
  };
  layers?: string[];
  accessibilityAlt: string;
  sourceRef: string;
}

export interface EditorialNarrative {
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  readingTimeMin: number;
  featured: boolean;
  isFlagship3D?: boolean;
  summary: string;
  classification: DataClassification;
  chapters: NarrativeChapter[];
  provenance: ProvenanceMetadata;
}

export interface QueryFilterInput {
  dataset: 'municipios_rj' | 'estados_br' | 'demonstracao_parcelas_car';
  operator: 'AND' | 'OR';
  region?: string;
  uf?: string;
  ibgeCode?: string;
  search?: string;
  biome?: string;
  mesoregion?: string;
  minAreaHa?: number;
  maxAreaHa?: number;
  cadastralStatus?: string;
  cadastralCondition?: string;
  propertyType?: string;
  fiscalModuleRange?: string;
  bbox?: [number, number, number, number];
  spatialPredicate?: SpatialPredicate;
  columns?: string[];
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface QueryResultPayload {
  queryId: string;
  dataset: string;
  classification: DataClassification;
  spatialPredicateApplied?: SpatialPredicate | null;
  totalMatching: number;
  totalUniverse: number;
  page: number;
  pageSize: number;
  columns: string[];
  rows: Array<Record<string, unknown>>;
  transferMetrics: {
    responseBytes: number;
    fullDatasetBytes: number;
    reductionPct: number;
    executionMs: number;
    cacheHit: boolean;
  };
  provenance: ProvenanceMetadata;
}

export interface OperationalMetrics {
  mode: 'prototype' | 'production';
  uptimeSeconds: number;
  totalRequests: number;
  cacheHits: number;
  cacheMisses: number;
  cacheHitRatePct: number;
  latencyP50Ms: number;
  latencyP95Ms: number;
  bytesTransferred: number;
  baselineFullBytes: number;
  transferReductionPct: number;
  errorCount: number;
  activeExports: number;
  sourcesSummary: {
    verified: number;
    limited: number;
    manualImport: number;
    credentialsRequired: number;
    unverified: number;
  };
}
