export type DataStatus =
  | 'Dado oficial'
  | 'Dado derivado'
  | 'Dado histórico'
  | 'Dado desatualizado'
  | 'Dado indisponível'
  | 'Dado de demonstração';

export type ConnectorStatus =
  | 'Verificada e funcional'
  | 'Funcional com limitações'
  | 'Dependente de credenciais'
  | 'Dependente de importação manual'
  | 'Temporariamente indisponível'
  | 'Não verificada';

export interface Provenance {
  institution: string;
  dataset: string;
  referenceDate: string;
  retrievedAt: string;
  version: string;
  license: string;
  methodology: string;
  transformations: string[];
  limitations: string[];
  status: DataStatus;
  officialUrl: string;
}

export interface ConnectorRecord {
  id: string;
  name: string;
  institution: string;
  institutionalUrl: string;
  technicalUrl: string | null;
  serviceType: string;
  format: string;
  authentication: string;
  license: string;
  coverage: string;
  periodicity: string;
  schemaSummary: string[];
  lastVerifiedAt: string;
  lastUpdatedAt: string;
  status: ConnectorStatus;
  limitations: string;
  cachePolicy: string;
  allowlistedHost: string | null;
}

export interface TerritoryRecord {
  id: string;
  codigoIbge: string;
  nome: string;
  sigla?: string;
  nivel: 'regiao' | 'uf' | 'municipio' | 'bioma';
  regiao: string;
  ufSigla?: string;
  ufCodigo?: string;
  biomaPredominante: string;
  biomas: string[];
  areaTerritorialKm2: number | null;
  areaTerritorialHa: number | null;
  areaGeodesicaHa: number | null;
  estabelecimentosAgro2017: number | null;
  areaEstabelecimentosHa2017: number | null;
  populacao2022: number | null;
  areaColhidaHa2023: number | null;
  taxaOcupacaoAgroPct: number | null;
  areaMediaEstabelecimentoHa: number | null;
  densidadeDemograficaHabKm2: number | null;
  bbox: [number, number, number, number] | null;
  centroid: [number, number] | null;
  isPilotTerritory: boolean;
  dataStatus: DataStatus;
}

export interface IndicatorItem {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  value: number | null;
  formattedValue: string;
  unit: string;
  scope: 'BR' | 'RJ';
  universe: string;
  denominator: string | null;
  provenance: Provenance;
}

export interface TimeSeriesPoint {
  year: number;
  value: number | null;
  absoluteChange: number | null;
  percentChange: number | null;
}

export interface TimeSeriesDataset {
  id: string;
  category:
    | 'evolucao_uso_solo_agro'
    | 'evolucao_cadastral'
    | 'evolucao_bases_referencia'
    | 'evolucao_indicadores_derivados';
  title: string;
  description: string;
  territoryId: string;
  territoryName: string;
  unit: string;
  available: boolean;
  unavailabilityReason?: string;
  points: TimeSeriesPoint[];
  provenance: Provenance;
}

export interface DemoPropertyFeature {
  type: 'Feature';
  id: string;
  properties: {
    codigoDemo: string;
    municipio: string;
    codigoIbge: string;
    uf: string;
    bioma: string;
    tipoImovel: 'IRU' | 'AST' | 'PCT';
    situacaoCadastral: 'Ativo' | 'Pendente' | 'Em análise';
    condicaoCadastral: 'Aguardando análise' | 'Analisado com pendências' | 'Regularizado (demo)';
    faixaModulosFiscais: 'Até 4 MF' | '4 a 15 MF' | 'Acima de 15 MF';
    areaDeclaradaHa: number;
    areaGeodesicaHa: number;
    reservaLegalDeclaradaHa: number;
    appDeclaradaHa: number;
    vegetacaoNativaHa: number;
    areaConsolidadaHa: number;
    anoInscricao: number;
    temasAmbientais: string[];
    dataStatus: 'Dado de demonstração';
    isSynthetic: true;
  };
  geometry: {
    type: 'Polygon';
    coordinates: number[][][];
  };
}

export interface ImportedCarRecord {
  id: string;
  codigoImovel: string;
  municipio: string;
  uf: string;
  areaDeclaradaHa: number | null;
  areaGeodesicaHa: number | null;
  situacao: string;
  tipo: string;
  sourceFileName: string;
  importedAt: string;
  geometry?: unknown;
}

export interface ExportJob {
  id: string;
  createdAt: string;
  expiresAt: string;
  format: 'csv' | 'json' | 'geojson';
  recordCount: number;
  bytes: number;
  filename: string;
  contentType: string;
  content: string;
  querySummary: string;
}

export interface KnowledgeArticle {
  id: string;
  category: string;
  title: string;
  summary: string;
  body: string[];
  normativeSource: string;
  legalArticles: string;
  jurisdiction: string;
  updatedAt: string;
  officialUrl: string;
  reviewStatus: 'Verificado em texto consolidado' | 'Referência técnica oficial';
  limitations: string;
  keywords: string[];
  relatedIds: string[];
}

export interface NarrativeChapter {
  id: string;
  index: string;
  title: string;
  body: string;
  highlightMetric?: {
    label: string;
    value: string;
    source: string;
    status: DataStatus;
  };
  mapView: {
    center: [number, number];
    zoom: number;
    focusLayer: string;
    highlightId?: string;
  };
  illustration: 'territorial-layers' | 'regularization-flow' | 'satellite-scan' | 'seed-network';
  altText: string;
  reference: string;
}

export interface NarrativeStory {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  readingTimeMin: number;
  updatedAt: string;
  category: string;
  chapters: NarrativeChapter[];
  provenance: Provenance;
}

export interface BenchmarkMeasurement {
  runId: string;
  executedAt: string;
  environment: {
    nodeVersion: string;
    platform: string;
    arch: string;
    cpuCount: number;
    memoryRssMb: number;
  };
  dataset: {
    name: string;
    totalRecords: number;
    fullPayloadBytes: number;
    granularRecords: number;
    granularPayloadBytes: number;
  };
  scenario: {
    queryDescription: string;
    repetitions: number;
  };
  results: {
    fullDownloadAvgMs: number;
    granularColdMs: number;
    granularWarmAvgMs: number;
    granularP95Ms: number;
    byteReductionPct: number;
    speedupFactor: number;
  };
  methodology: string;
  limitations: string[];
}
