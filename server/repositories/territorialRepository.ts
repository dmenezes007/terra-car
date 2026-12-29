import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  DataClassification,
  DatasetCatalogItem,
  IndicatorItem,
  IngestionExecutionRecord,
  LayerDefinition,
  ProvenanceMetadata,
  QueryFilterInput,
  QueryResultPayload,
  SpatialPredicate,
  TerritoryRecord,
  TimeSeriesDataset,
  TimeSeriesPoint,
} from '../../src/types/terracar.ts';
import { VERIFICATION_DATE } from '../connectors/sourceRegistry.ts';
import { buildOoxmlXlsx } from '../exports/ooxmlXlsx.ts';

interface RawIbgeUf {
  id: number;
  sigla: string;
  nome: string;
  regiao: { id: number; sigla: string; nome: string };
}

interface RawIbgeMunicipio {
  id: number;
  nome: string;
  microrregiao: {
    id: number;
    nome: string;
    mesorregiao: {
      id: number;
      nome: string;
      UF: RawIbgeUf;
    };
  };
}

interface RawIbgeMeta {
  id: string;
  centroide?: { longitude: number; latitude: number };
  'regiao-limitrofe'?: Array<{ longitude: number; latitude: number }>;
  area?: { dimensao: string };
}

interface GeoJsonFeature {
  type: 'Feature';
  id?: string | number;
  properties: Record<string, unknown>;
  geometry: {
    type: string;
    coordinates: unknown;
  };
}

interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
}

export interface DemoCarParcelRecord {
  id: string;
  carDemoCode: string;
  municipalityCode: string;
  municipalityName: string;
  uf: string;
  region: string;
  mesoregion: string;
  biome: string;
  propertyType: 'IRU' | 'AST' | 'PCT';
  declaredAreaHa: number;
  appDeclaredHa: number;
  reservaLegalDeclaredHa: number;
  nativeVegetationDeclaredHa: number;
  consolidatedAreaDeclaredHa: number;
  fiscalModuleRange: 'Até 4 MF' | '4 a 15 MF' | 'Acima de 15 MF';
  cadastralStatus: 'Ativo (Demonstração)' | 'Pendente (Demonstração)';
  cadastralCondition: 'Aguardando análise (Demo)' | 'Em análise (Demo)';
  registrationYear: number;
  centroid: [number, number];
  bbox: [number, number, number, number];
  geometry: {
    type: 'Polygon';
    coordinates: number[][][];
  };
  classification: 'demonstration';
}

interface ExportArtifact {
  id: string;
  format: 'csv' | 'json' | 'geojson' | 'xlsx';
  filename: string;
  mimeType: string;
  content: string | Buffer;
  byteLength: number;
  recordCount: number;
  createdAt: string;
  expiresAt: number;
}

const UF_BIOME_MAP: Record<string, string> = {
  AC: 'Amazônia',
  AM: 'Amazônia',
  AP: 'Amazônia',
  PA: 'Amazônia',
  RO: 'Amazônia',
  RR: 'Amazônia',
  TO: 'Cerrado / Amazônia',
  MA: 'Amazônia / Cerrado',
  MT: 'Amazônia / Cerrado / Pantanal',
  GO: 'Cerrado',
  DF: 'Cerrado',
  MS: 'Cerrado / Pantanal',
  BA: 'Caatinga / Cerrado / Mata Atlântica',
  CE: 'Caatinga',
  PB: 'Caatinga',
  PE: 'Caatinga / Mata Atlântica',
  PI: 'Caatinga / Cerrado',
  RN: 'Caatinga',
  AL: 'Mata Atlântica / Caatinga',
  SE: 'Mata Atlântica / Caatinga',
  MG: 'Cerrado / Mata Atlântica',
  ES: 'Mata Atlântica',
  RJ: 'Mata Atlântica',
  SP: 'Mata Atlântica / Cerrado',
  PR: 'Mata Atlântica',
  SC: 'Mata Atlântica',
  RS: 'Pampa / Mata Atlântica',
};

/**
 * Geodesic polygon area calculation using WGS84 spherical excess (m² -> hectares).
 * Never computes area directly in raw degrees².
 */
export function computeGeodesicAreaHectares(ring: number[][]): number {
  if (!ring || ring.length < 3) return 0;
  const EARTH_RADIUS_M = 6378137.0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  let total = 0;
  for (let i = 0; i < ring.length; i++) {
    const p1 = ring[i];
    const p2 = ring[(i + 1) % ring.length];
    const lon1 = toRad(p1[0]);
    const lat1 = toRad(p1[1]);
    const lon2 = toRad(p2[0]);
    const lat2 = toRad(p2[1]);
    total += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  const areaM2 = Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
  return Number((areaM2 / 10000).toFixed(2));
}

function readJsonFile<T>(relPath: string): T {
  const fullPath = path.resolve(process.cwd(), relPath);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as T;
}

function makeProvenance(
  institution: string,
  dataset: string,
  version: string,
  referenceDate: string,
  classification: ProvenanceMetadata['classification'],
  methodology: string,
  limitations: string[],
  officialUrl: string,
): ProvenanceMetadata {
  return {
    institution,
    dataset,
    version,
    referenceDate,
    retrievedAt: VERIFICATION_DATE,
    license:
      classification === 'demonstration'
        ? 'Dados sintéticos de demonstração educacional (Apache-2.0 — Terra CAR)'
        : 'Dados Abertos Governamentais (CC BY 4.0 / Lei nº 12.527/2011)',
    methodology,
    transformations: [
      'Normalização de códigos territoriais IBGE',
      'Conversão de área geodésica km² → hectares (× 100)',
      'Padronização espacial em EPSG:4326 (GeoJSON RFC 7946)',
    ],
    limitations,
    classification,
    officialUrl,
  };
}

class TerritorialRepository {
  public readonly ufs: TerritoryRecord[] = [];
  public readonly rjMunicipios: TerritoryRecord[] = [];
  public readonly demoCarParcels: DemoCarParcelRecord[] = [];
  public readonly brUfGeoJson: GeoJsonFeatureCollection;
  public readonly rjMunGeoJson: GeoJsonFeatureCollection;
  public readonly demoCarGeoJson: GeoJsonFeatureCollection;
  public readonly importedGeoJsonFeatures: GeoJsonFeature[] = [];
  public readonly ingestionHistory: IngestionExecutionRecord[] = [];
  private readonly quarantinedBatches = new Map<string, GeoJsonFeature[]>();
  public readonly timeSeries: TimeSeriesDataset[] = [];
  public readonly indicators: IndicatorItem[] = [];
  public readonly datasets: DatasetCatalogItem[] = [];
  public readonly layers: LayerDefinition[] = [];

  private readonly exportsStore = new Map<string, ExportArtifact>();
  public readonly fullDatasetByteSizes: Record<string, number> = {};

  constructor() {
    const rawUfs = readJsonFile<RawIbgeUf[]>('data/samples/ibge_ufs.json');
    const rawRjMuns = readJsonFile<RawIbgeMunicipio[]>('data/samples/ibge_rj_municipios.json');
    const rawBrMeta = readJsonFile<RawIbgeMeta[]>('data/samples/ibge_br_uf_metadados.json');
    const rawRjMeta = readJsonFile<RawIbgeMeta[]>('data/samples/ibge_rj_municipios_metadados.json');
    const rawBrMalha = readJsonFile<GeoJsonFeatureCollection>('data/samples/ibge_br_uf_malha.geojson');
    const rawRjMalha = readJsonFile<GeoJsonFeatureCollection>('data/samples/ibge_rj_municipios_malha.geojson');
    const rawPamSeries = readJsonFile<
      Array<{
        resultados: Array<{
          series: Array<{
            localidade: { id: string; nome: string };
            serie: Record<string, string>;
          }>;
        }>;
      }>
    >('data/samples/ibge_pam_area_colhida_2014_2023.json');
    const rawPamRjMuns = readJsonFile<
      Array<{
        resultados: Array<{
          series: Array<{
            localidade: { id: string; nome: string };
            serie: Record<string, string>;
          }>;
        }>;
      }>
    >('data/samples/ibge_pam_rj_municipios_2023.json');
    const rawPamUfs = readJsonFile<
      Array<{
        resultados: Array<{
          series: Array<{
            localidade: { id: string; nome: string };
            serie: Record<string, string>;
          }>;
        }>;
      }>
    >('data/samples/ibge_pam_ufs_2014_2019_2023.json');

    const brMetaMap = new Map(rawBrMeta.map((m) => [String(m.id), m]));
    const rjMetaMap = new Map(rawRjMeta.map((m) => [String(m.id), m]));

    const pamRjMap = new Map<string, number | null>();
    for (const s of rawPamRjMuns[0]?.resultados?.[0]?.series ?? []) {
      const val = Number(s.serie['2023']);
      pamRjMap.set(String(s.localidade.id), Number.isFinite(val) ? val : null);
    }

    const pamUfMap = new Map<string, number | null>();
    for (const s of rawPamUfs[0]?.resultados?.[0]?.series ?? []) {
      const val = Number(s.serie['2023']);
      pamUfMap.set(String(s.localidade.id), Number.isFinite(val) ? val : null);
    }

    // 1. Build verified official 27 Brazilian UFs
    for (const uf of rawUfs) {
      const code = String(uf.id);
      const meta = brMetaMap.get(code);
      const areaKm2 = meta?.area?.dimensao ? Number(meta.area.dimensao) : 0;
      const areaHa = Number((areaKm2 * 100).toFixed(2));
      const harvested = pamUfMap.get(code) ?? null;
      const bboxPts = meta?.['regiao-limitrofe'];
      const bbox: [number, number, number, number] =
        bboxPts && bboxPts.length >= 2
          ? [
              Math.min(bboxPts[0].longitude, bboxPts[1].longitude),
              Math.min(bboxPts[0].latitude, bboxPts[1].latitude),
              Math.max(bboxPts[0].longitude, bboxPts[1].longitude),
              Math.max(bboxPts[0].latitude, bboxPts[1].latitude),
            ]
          : [-74, -34, -34, 5];

      this.ufs.push({
        id: `UF-${code}`,
        ibgeCode: code,
        name: uf.nome,
        level: 'uf',
        uf: uf.sigla,
        ufName: uf.nome,
        region: uf.regiao.nome,
        biomePrimary: UF_BIOME_MAP[uf.sigla] || 'Brasil',
        areaKm2: Number(areaKm2.toFixed(2)),
        areaHa,
        harvestedAreaHa2023: harvested,
        harvestedSharePct: harvested !== null && areaHa > 0 ? Number(((harvested / areaHa) * 100).toFixed(2)) : null,
        centroid: meta?.centroide ? [meta.centroide.longitude, meta.centroide.latitude] : [-51.9, -14.2],
        bbox,
        isPilot: code === '33',
        classification: 'official',
        sourceId: 'ibge-malhas',
      });
    }

    // 2. Build verified official 92 Rio de Janeiro Pilot Municipalities
    for (const mun of rawRjMuns) {
      const code = String(mun.id);
      const meta = rjMetaMap.get(code);
      const areaKm2 = meta?.area?.dimensao ? Number(meta.area.dimensao) : 0;
      const areaHa = Number((areaKm2 * 100).toFixed(2));
      const harvested = pamRjMap.get(code) ?? null;
      const bboxPts = meta?.['regiao-limitrofe'];
      const bbox: [number, number, number, number] =
        bboxPts && bboxPts.length >= 2
          ? [
              Math.min(bboxPts[0].longitude, bboxPts[1].longitude),
              Math.min(bboxPts[0].latitude, bboxPts[1].latitude),
              Math.max(bboxPts[0].longitude, bboxPts[1].longitude),
              Math.max(bboxPts[0].latitude, bboxPts[1].latitude),
            ]
          : [-44.9, -23.4, -40.9, -20.7];

      this.rjMunicipios.push({
        id: `MUN-${code}`,
        ibgeCode: code,
        name: mun.nome,
        level: 'municipio',
        uf: 'RJ',
        ufName: 'Rio de Janeiro',
        region: 'Sudeste',
        microregion: mun.microrregiao?.nome || 'Não informada',
        mesoregion: mun.microrregiao?.mesorregiao?.nome || 'Não informada',
        biomePrimary: 'Mata Atlântica',
        areaKm2: Number(areaKm2.toFixed(2)),
        areaHa,
        harvestedAreaHa2023: harvested,
        harvestedSharePct: harvested !== null && areaHa > 0 ? Number(((harvested / areaHa) * 100).toFixed(2)) : null,
        centroid: meta?.centroide ? [meta.centroide.longitude, meta.centroide.latitude] : [-43.2, -22.5],
        bbox,
        isPilot: true,
        classification: 'official',
        sourceId: 'ibge-malhas',
      });
    }

    // 3. Enrich official IBGE GeoJSON polygons with official normalized attributes
    const ufByCode = new Map(this.ufs.map((u) => [u.ibgeCode, u]));
    this.brUfGeoJson = {
      type: 'FeatureCollection',
      features: rawBrMalha.features.map((f) => {
        const codarea = String((f.properties as Record<string, unknown>).codarea ?? '');
        const rec = ufByCode.get(codarea);
        return {
          ...f,
          id: codarea,
          properties: {
            ibgeCode: codarea,
            name: rec?.name ?? codarea,
            uf: rec?.uf ?? '',
            region: rec?.region ?? '',
            biomePrimary: rec?.biomePrimary ?? '',
            areaKm2: rec?.areaKm2 ?? 0,
            areaHa: rec?.areaHa ?? 0,
            harvestedAreaHa2023: rec?.harvestedAreaHa2023 ?? null,
            harvestedSharePct: rec?.harvestedSharePct ?? null,
            isPilot: rec?.isPilot ?? false,
            classification: 'official',
            source: 'IBGE Malhas Territoriais v3 + PAM 5457',
          },
        };
      }),
    };

    const munByCode = new Map(this.rjMunicipios.map((m) => [m.ibgeCode, m]));
    this.rjMunGeoJson = {
      type: 'FeatureCollection',
      features: rawRjMalha.features.map((f) => {
        const codarea = String((f.properties as Record<string, unknown>).codarea ?? '');
        const rec = munByCode.get(codarea);
        return {
          ...f,
          id: codarea,
          properties: {
            ibgeCode: codarea,
            name: rec?.name ?? codarea,
            uf: 'RJ',
            region: 'Sudeste',
            mesoregion: rec?.mesoregion ?? '',
            microregion: rec?.microregion ?? '',
            biomePrimary: 'Mata Atlântica',
            areaKm2: rec?.areaKm2 ?? 0,
            areaHa: rec?.areaHa ?? 0,
            harvestedAreaHa2023: rec?.harvestedAreaHa2023 ?? null,
            harvestedSharePct: rec?.harvestedSharePct ?? null,
            classification: 'official',
            source: 'IBGE Malhas Territoriais v3 + PAM 5457 (UF 33)',
          },
        };
      }),
    };

    // 4. Build explicitly-labeled DEMONSTRATION CAR schema parcels (anchored to real RJ rural municipalities)
    // Clearly marked classification: 'demonstration' — NEVER claimed as official SICAR registrations!
    const demoSeeds = this.rjMunicipios
      .filter((m) => (m.harvestedAreaHa2023 ?? 0) > 1000)
      .sort((a, b) => (b.harvestedAreaHa2023 ?? 0) - (a.harvestedAreaHa2023 ?? 0))
      .slice(0, 24);

    demoSeeds.forEach((mun, idx) => {
      const [lon, lat] = mun.centroid;
      const dx = 0.012 + (idx % 4) * 0.004;
      const dy = 0.009 + (idx % 3) * 0.003;
      const ring = [
        [Number((lon - dx).toFixed(5)), Number((lat - dy * 0.7).toFixed(5))],
        [Number((lon + dx * 0.85).toFixed(5)), Number((lat - dy).toFixed(5))],
        [Number((lon + dx).toFixed(5)), Number((lat + dy * 0.8).toFixed(5))],
        [Number((lon - dx * 0.6).toFixed(5)), Number((lat + dy).toFixed(5))],
        [Number((lon - dx).toFixed(5)), Number((lat - dy * 0.7).toFixed(5))],
      ];
      const geodesicHa = computeGeodesicAreaHectares(ring);
      const rlHa = Number((geodesicHa * 0.22).toFixed(2));
      const appHa = Number((geodesicHa * 0.09).toFixed(2));
      const vegHa = Number((geodesicHa * 0.34).toFixed(2));
      const consHa = Number((geodesicHa * 0.56).toFixed(2));

      this.demoCarParcels.push({
        id: `DEMO-RJ-${String(idx + 1).padStart(3, '0')}`,
        carDemoCode: `DEMO-RJ-${mun.ibgeCode}-EX${String(idx + 1).padStart(3, '0')}`,
        municipalityCode: mun.ibgeCode,
        municipalityName: mun.name,
        uf: 'RJ',
        region: 'Sudeste',
        mesoregion: mun.mesoregion || 'Rio de Janeiro',
        biome: 'Mata Atlântica',
        propertyType: idx % 7 === 0 ? 'AST' : 'IRU',
        declaredAreaHa: geodesicHa,
        appDeclaredHa: appHa,
        reservaLegalDeclaredHa: rlHa,
        nativeVegetationDeclaredHa: vegHa,
        consolidatedAreaDeclaredHa: consHa,
        fiscalModuleRange: geodesicHa < 120 ? 'Até 4 MF' : geodesicHa < 450 ? '4 a 15 MF' : 'Acima de 15 MF',
        cadastralStatus: idx % 5 === 0 ? 'Pendente (Demonstração)' : 'Ativo (Demonstração)',
        cadastralCondition: idx % 4 === 0 ? 'Em análise (Demo)' : 'Aguardando análise (Demo)',
        registrationYear: 2016 + (idx % 8),
        centroid: [lon, lat],
        bbox: [lon - dx, lat - dy, lon + dx, lat + dy],
        geometry: { type: 'Polygon', coordinates: [ring] },
        classification: 'demonstration',
      });
    });

    this.demoCarGeoJson = {
      type: 'FeatureCollection',
      features: this.demoCarParcels.map((p) => ({
        type: 'Feature',
        id: p.id,
        properties: {
          id: p.id,
          carDemoCode: p.carDemoCode,
          municipalityCode: p.municipalityCode,
          municipalityName: p.municipalityName,
          mesoregion: p.mesoregion,
          biome: p.biome,
          propertyType: p.propertyType,
          declaredAreaHa: p.declaredAreaHa,
          appDeclaredHa: p.appDeclaredHa,
          reservaLegalDeclaredHa: p.reservaLegalDeclaredHa,
          nativeVegetationDeclaredHa: p.nativeVegetationDeclaredHa,
          consolidatedAreaDeclaredHa: p.consolidatedAreaDeclaredHa,
          cadastralStatus: p.cadastralStatus,
          classification: 'demonstration',
          disclaimer: 'Parcela sintética de demonstração do esquema temático CAR — não representa imóvel real registrado no SICAR.',
        },
        geometry: p.geometry,
      })),
    };

    // 5. Build official IBGE PAM 2014–2023 Time Series
    const pamSeriesArr = rawPamSeries[0]?.resultados?.[0]?.series ?? [];
    for (const s of pamSeriesArr) {
      const years = Object.keys(s.serie)
        .map(Number)
        .sort((a, b) => a - b);
      const points: TimeSeriesPoint[] = years.map((yr, i) => {
        const val = Number(s.serie[String(yr)]) || 0;
        const prev = i > 0 ? Number(s.serie[String(years[i - 1])]) || 0 : null;
        const absChange = prev !== null ? val - prev : null;
        const pctChange = prev !== null && prev > 0 ? Number((((val - prev) / prev) * 100).toFixed(2)) : null;
        return { year: yr, value: val, absoluteChange: absChange, percentChange: pctChange };
      });

      this.timeSeries.push({
        id: `ibge-pam-5457-${s.localidade.id}`,
        title: `Área agrícola colhida (lavouras temporárias e permanentes) — ${s.localidade.nome}`,
        category: 'uso_agricola',
        territoryId: s.localidade.id === '1' ? 'BR' : s.localidade.id,
        territoryName: s.localidade.nome,
        unit: 'hectares',
        points,
        classification: 'official',
        provenance: makeProvenance(
          'IBGE — Pesquisa Agrícola Municipal (PAM)',
          'Agregado 5457 — Variável 216 (Área colhida)',
          'Série 2014–2023',
          '2014–2023',
          'official',
          'Série histórica oficial anual consolidada pelo IBGE por unidade territorial.',
          [
            'Representa área agrícola colhida (uso produtivo), não área de cobertura florestal nem volume de inscrições no CAR.',
            'Variações interanuais refletem dinâmica agrícola e climática, não alterações cadastrais.',
          ],
          'https://servicodados.ibge.gov.br/api/v3/agregados/5457',
        ),
      });
    }

    // 6. Compute reproducible official Indicators
    const brTotalAreaKm2 = this.ufs.reduce((acc, u) => acc + u.areaKm2, 0);
    const rjTotalAreaKm2 = this.rjMunicipios.reduce((acc, m) => acc + m.areaKm2, 0);
    const rjTotalHarvested2023 = this.rjMunicipios.reduce((acc, m) => acc + (m.harvestedAreaHa2023 ?? 0), 0);
    const rjMunsWithAgriculture = this.rjMunicipios.filter((m) => (m.harvestedAreaHa2023 ?? 0) > 0).length;
    const brHarvested2023 = this.timeSeries.find((t) => t.territoryId === 'BR')?.points.at(-1)?.value ?? 0;

    const ibgeOfficialProv = makeProvenance(
      'IBGE — Malhas Territoriais v3 & Localidades v1',
      'Divisão Político-Administrativa e Metadados Geodésicos',
      '2024',
      '2024',
      'official',
      'Somatório determinístico das áreas oficiais deduplicadas publicadas pela API de Malhas v3 do IBGE.',
      ['Áreas correspondem à malha político-administrativa deduplicada; não representam soma de polígonos autodeclarados do CAR.'],
      'https://servicodados.ibge.gov.br/api/v3/malhas',
    );

    const pamOfficialProv = makeProvenance(
      'IBGE — Pesquisa Agrícola Municipal (PAM / SIDRA)',
      'Agregado 5457 — Área Colhida Total (2023)',
      '2023',
      '2023',
      'official',
      'Soma dos valores municipais/nacionais oficiais da variável 216 (Área colhida em hectares) para o ano de referência 2023.',
      ['Não equivale à área consolidada declarada no CAR; refere-se exclusivamente a lavouras temporárias e permanentes colhidas.'],
      'https://servicodados.ibge.gov.br/api/v3/agregados/5457',
    );

    this.indicators = [
      {
        id: 'br-area-oficial',
        title: 'Área territorial oficial do Brasil (deduplicada)',
        category: 'territorial',
        value: Number((brTotalAreaKm2 * 100).toFixed(0)),
        unit: 'ha',
        formattedValue: `${(brTotalAreaKm2 / 1_000_000).toFixed(2).replace('.', ',')} mi km²`,
        territoryId: 'BR',
        territoryName: 'Brasil',
        referenceDate: '2024',
        universe: '27 Unidades Federativas oficiais',
        denominator: 'Malha territorial deduplicada IBGE (sem sobreposição)',
        methodology: 'Agregação determinística da área geodésica oficial das 27 UFs retornadas pela API IBGE Malhas v3.',
        limitations: ['Áreas territoriais político-administrativas não incluem soma bruta de sobreposições fundiárias ou cadastrais.'],
        classification: 'official',
        provenance: ibgeOfficialProv,
      },
      {
        id: 'rj-area-oficial',
        title: 'Área territorial oficial do Rio de Janeiro (Piloto)',
        category: 'territorial',
        value: Number((rjTotalAreaKm2 * 100).toFixed(0)),
        unit: 'ha',
        formattedValue: `${(rjTotalAreaKm2 * 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} ha`,
        territoryId: '33',
        territoryName: 'Rio de Janeiro',
        referenceDate: '2024',
        universe: '92 municípios oficiais da UF 33',
        denominator: 'Malha municipal oficial IBGE (EPSG:4326 / SIRGAS 2000)',
        methodology: 'Conversão da área oficial municipal do IBGE (km² × 100 = hectares).',
        limitations: ['Território piloto selecionado pela disponibilidade integral de malha e série histórica oficial verificada.'],
        classification: 'official',
        provenance: ibgeOfficialProv,
      },
      {
        id: 'rj-municipios-piloto',
        title: 'Municípios integrados no território piloto (RJ)',
        category: 'territorial',
        value: this.rjMunicipios.length,
        unit: 'municípios',
        formattedValue: `${this.rjMunicipios.length}`,
        territoryId: '33',
        territoryName: 'Rio de Janeiro',
        referenceDate: '2024',
        universe: '100% dos municípios oficiais do Estado do Rio de Janeiro',
        denominator: 'Total de municípios da UF 33 (IBGE Localidades)',
        methodology: 'Contagem direta sobre lista oficial IBGE Localidades v1.',
        limitations: ['Escopo piloto estadual; não representa cobertura municipal completa dos 5.570 municípios brasileiros nesta versão.'],
        classification: 'official',
        provenance: ibgeOfficialProv,
      },
      {
        id: 'br-area-colhida-2023',
        title: 'Área agrícola colhida oficial — Brasil (2023)',
        category: 'agricola',
        value: brHarvested2023,
        unit: 'ha',
        formattedValue: `${(brHarvested2023 / 1_000_000).toFixed(2).replace('.', ',')} mi ha`,
        territoryId: 'BR',
        territoryName: 'Brasil',
        referenceDate: '2023',
        universe: 'Total nacional de lavouras temporárias e permanentes (PAM)',
        denominator: 'Hectares colhidos no ano agrícola de 2023',
        methodology: 'Extração direta da variável 216 (Agregado 5457) do IBGE.',
        limitations: ['Pode incluir múltiplas safras no mesmo solo ao longo do ano agrícola (segunda safra).'],
        classification: 'official',
        provenance: pamOfficialProv,
      },
      {
        id: 'rj-area-colhida-2023',
        title: 'Área agrícola colhida oficial — Rio de Janeiro (2023)',
        category: 'agricola',
        value: rjTotalHarvested2023,
        unit: 'ha',
        formattedValue: `${rjTotalHarvested2023.toLocaleString('pt-BR')} ha`,
        territoryId: '33',
        territoryName: 'Rio de Janeiro',
        referenceDate: '2023',
        universe: `${rjMunsWithAgriculture} municípios fluminenses com produção agrícola registrada`,
        denominator: 'Total estadual PAM 2023 (UF 33)',
        methodology: 'Soma determinística da variável 216 entre os 92 municípios do Estado do Rio de Janeiro.',
        limitations: ['Não representa área total de imóveis rurais nem área consolidada no CAR.'],
        classification: 'official',
        provenance: pamOfficialProv,
      },
      {
        id: 'rj-demo-parcelas',
        title: 'Parcelas modelo de demonstração do esquema CAR (RJ)',
        category: 'cadastral',
        value: this.demoCarParcels.length,
        unit: 'parcelas demo',
        formattedValue: `${this.demoCarParcels.length} (demo)`,
        territoryId: '33',
        territoryName: 'Rio de Janeiro',
        referenceDate: '2026',
        universe: 'Conjunto didático-demonstrativo sobre esquema SICAR',
        denominator: 'Amostra sintética educacional (não oficial)',
        methodology: 'Polígonos geodésicos de demonstração ancorados em centróides municipais reais do RJ para validar filtros temáticos e cálculo de área WGS 84.',
        limitations: [
          'DADOS DE DEMONSTRAÇÃO: não correspondem a imóveis reais registrados no SICAR.',
          'Para dados cadastrais reais, importe GeoJSON oficial baixado em consultapublica.car.gov.br ou habilite credenciais Conecta gov.br.',
        ],
        classification: 'demonstration',
        provenance: makeProvenance(
          'Terra CAR — Conjunto de Demonstração Esquemática',
          'Parcelas Modelo (Esquema SICAR: Perímetro, APP, RL, Vegetação, Consolidada)',
          '1.0-demo',
          '2026',
          'demonstration',
          'Cálculo geodésico real sobre polígonos sintéticos criados exclusivamente para demonstrar consultas e camadas.',
          ['Não constitui dado oficial do SICAR nem comprova situação ambiental real.'],
          'https://consultapublica.car.gov.br/',
        ),
      },
    ];

    // 7. Compute baseline full dataset sizes for honest transfer reduction metrics
    this.fullDatasetByteSizes.municipios_rj = Buffer.byteLength(JSON.stringify(this.rjMunicipios), 'utf8');
    this.fullDatasetByteSizes.estados_br = Buffer.byteLength(JSON.stringify(this.ufs), 'utf8');
    this.fullDatasetByteSizes.demonstracao_parcelas_car = Buffer.byteLength(JSON.stringify(this.demoCarParcels), 'utf8');

    // 8. Build Dataset Catalog
    this.datasets = [
      {
        id: 'municipios_rj',
        title: 'Municípios do Rio de Janeiro — Malha Oficial e Uso Agrícola (Piloto)',
        sourceId: 'ibge-malhas',
        institution: 'IBGE',
        classification: 'official',
        format: ['JSON', 'GeoJSON', 'CSV', 'XLSX'],
        crs: 'EPSG:4326',
        coverage: 'Estado do Rio de Janeiro (92 municípios)',
        referenceDate: '2023–2024',
        retrievedAt: VERIFICATION_DATE,
        updateFrequency: 'Anual',
        license: 'Dados Abertos Governamentais (CC BY 4.0 / LAI)',
        recordCount: this.rjMunicipios.length,
        estimatedSizeBytes: this.fullDatasetByteSizes.municipios_rj,
        description:
          'Base municipal oficial do território piloto (UF 33) integrando códigos IBGE, mesorregiões, microrregiões, área geodésica oficial (km² e ha) e área agrícola colhida (PAM 2023).',
        dictionary: [
          { field: 'ibgeCode', originalField: 'id / codarea', type: 'string', description: 'Código oficial IBGE de 7 dígitos do município.' },
          { field: 'name', originalField: 'nome', type: 'string', description: 'Nome oficial do município.' },
          { field: 'mesoregion', originalField: 'microrregiao.mesorregiao.nome', type: 'string', description: 'Mesorregião geográfica IBGE.' },
          { field: 'areaKm2', originalField: 'area.dimensao', type: 'number', unit: 'km²', description: 'Área territorial oficial deduplicada.' },
          { field: 'areaHa', originalField: 'derivado (areaKm2 × 100)', type: 'number', unit: 'ha', description: 'Área territorial convertida em hectares.' },
          { field: 'harvestedAreaHa2023', originalField: 'PAM var 216 (2023)', type: 'number | null', unit: 'ha', description: 'Área colhida de lavouras em 2023 (IBGE PAM).' },
        ],
        provenance: ibgeOfficialProv,
      },
      {
        id: 'estados_br',
        title: 'Unidades Federativas do Brasil — Malha Nacional e PAM 2023',
        sourceId: 'ibge-localidades',
        institution: 'IBGE',
        classification: 'official',
        format: ['JSON', 'GeoJSON', 'CSV', 'XLSX'],
        crs: 'EPSG:4326',
        coverage: 'Nacional (27 Unidades Federativas)',
        referenceDate: '2023–2024',
        retrievedAt: VERIFICATION_DATE,
        updateFrequency: 'Anual',
        license: 'Dados Abertos Governamentais (CC BY 4.0 / LAI)',
        recordCount: this.ufs.length,
        estimatedSizeBytes: this.fullDatasetByteSizes.estados_br,
        description:
          'Síntese estadual oficial integrando grande região, biomas predominantes, área territorial deduplicada do IBGE e área agrícola colhida (PAM 2023).',
        dictionary: [
          { field: 'ibgeCode', originalField: 'id', type: 'string', description: 'Código IBGE de 2 dígitos da UF.' },
          { field: 'uf', originalField: 'sigla', type: 'string', description: 'Sigla oficial da Unidade Federativa.' },
          { field: 'region', originalField: 'regiao.nome', type: 'string', description: 'Grande Região brasileira.' },
          { field: 'biomePrimary', originalField: 'referencia_bioma', type: 'string', description: 'Bioma(s) predominante(s) de referência.' },
          { field: 'areaHa', originalField: 'area.dimensao × 100', type: 'number', unit: 'ha', description: 'Área territorial oficial em hectares.' },
          { field: 'harvestedAreaHa2023', originalField: 'PAM var 216 (2023)', type: 'number | null', unit: 'ha', description: 'Área agrícola colhida em 2023.' },
        ],
        provenance: ibgeOfficialProv,
      },
      {
        id: 'demonstracao_parcelas_car',
        title: 'Parcelas Modelo de Demonstração — Esquema Temático CAR (Não Oficial)',
        sourceId: 'sicar-consulta-publica',
        institution: 'Terra CAR (Demonstração Didática)',
        classification: 'demonstration',
        format: ['JSON', 'GeoJSON', 'CSV', 'XLSX'],
        crs: 'EPSG:4326',
        coverage: 'Amostra ilustrativa em 24 municípios do RJ (dados sintéticos)',
        referenceDate: '2026',
        retrievedAt: VERIFICATION_DATE,
        updateFrequency: 'Estático (demonstração)',
        license: 'Apache-2.0 (dados sintéticos de demonstração)',
        recordCount: this.demoCarParcels.length,
        estimatedSizeBytes: this.fullDatasetByteSizes.demonstracao_parcelas_car,
        description:
          'Conjunto explicitamente rotulado como DEMONSTRAÇÃO para exercitar filtros granulares de esquema CAR (APP, Reserva Legal, Vegetação Nativa, Área Consolidada, Módulos Fiscais) enquanto a base SICAR oficial exige importação manual ou credenciamento Conecta gov.br.',
        dictionary: [
          { field: 'carDemoCode', originalField: 'cod_imovel (esquema demo)', type: 'string', description: 'Identificador sintético de demonstração (prefixo DEMO-).' },
          { field: 'propertyType', originalField: 'tp_imovel', type: 'string', description: 'IRU (Imóvel Rural) ou AST (Assentamento) — exemplo esquemático.' },
          { field: 'declaredAreaHa', originalField: 'num_area (geodésico WGS84)', type: 'number', unit: 'ha', description: 'Área geodésica calculada do polígono de demonstração.' },
          { field: 'appDeclaredHa', originalField: 'tema_app (demo)', type: 'number', unit: 'ha', description: 'Área de APP de demonstração.' },
          { field: 'reservaLegalDeclaredHa', originalField: 'tema_rl (demo)', type: 'number', unit: 'ha', description: 'Área de Reserva Legal de demonstração.' },
        ],
        provenance: makeProvenance(
          'Terra CAR — Demonstração Esquemática',
          'Parcelas Modelo (Esquema SICAR)',
          '1.0-demo',
          '2026',
          'demonstration',
          'Polígonos sintéticos geodésicos usados exclusivamente para validação de interface e consultas.',
          ['DADO SINTÉTICO DE DEMONSTRAÇÃO: nunca utilizar para tomada de decisão legal ou ambiental.'],
          'https://consultapublica.car.gov.br/',
        ),
      },
    ];

    // 9. Build Atlas Layer Definitions
    this.layers = [
      {
        id: 'rj_municipios',
        name: 'Limites Municipais — Rio de Janeiro (IBGE)',
        category: 'limites',
        description: 'Malha municipal oficial do IBGE para os 92 municípios do território piloto (UF 33), com área geodésica e uso agrícola PAM 2023.',
        color: '#004D32',
        secondaryColor: '#C5F64A',
        crs: 'EPSG:4326',
        geometryType: 'MultiPolygon / Polygon',
        defaultVisible: true,
        defaultOpacity: 0.72,
        featureCount: this.rjMunGeoJson.features.length,
        classification: 'official',
        provenance: ibgeOfficialProv,
      },
      {
        id: 'uf_limites',
        name: 'Unidades Federativas — Brasil (IBGE)',
        category: 'limites',
        description: 'Divisão estadual oficial do Brasil (27 UFs) em EPSG:4326 obtida via API de Malhas v3 do IBGE.',
        color: '#344F3C',
        secondaryColor: '#789263',
        crs: 'EPSG:4326',
        geometryType: 'MultiPolygon / Polygon',
        defaultVisible: true,
        defaultOpacity: 0.35,
        featureCount: this.brUfGeoJson.features.length,
        classification: 'official',
        provenance: ibgeOfficialProv,
      },
      {
        id: 'car_demo_parcelas',
        name: 'Parcelas Temáticas CAR — Amostra de Demonstração (Não Oficial)',
        category: 'cadastral_demo',
        description: 'Polígonos sintéticos explicitamente identificados como demonstração do esquema CAR (APP, Reserva Legal, Vegetação Nativa e Área Consolidada).',
        color: '#00A83B',
        secondaryColor: '#FFB43B',
        crs: 'EPSG:4326',
        geometryType: 'Polygon',
        defaultVisible: true,
        defaultOpacity: 0.85,
        featureCount: this.demoCarGeoJson.features.length,
        classification: 'demonstration',
        provenance: this.datasets[2].provenance,
      },
    ];
  }

  public getGeoJsonByLayer(layerId: string, bbox?: [number, number, number, number]): GeoJsonFeatureCollection | null {
    let source: GeoJsonFeatureCollection | null = null;
    if (layerId === 'rj_municipios') source = this.rjMunGeoJson;
    else if (layerId === 'uf_limites') source = this.brUfGeoJson;
    else if (layerId === 'car_demo_parcelas') source = this.demoCarGeoJson;
    else if (layerId === 'imported_user_geojson') {
      source = { type: 'FeatureCollection', features: this.importedGeoJsonFeatures };
    }
    if (!source) return null;
    if (!bbox) return source;

    const [minLon, minLat, maxLon, maxLat] = bbox;
    const filtered = source.features.filter((f) => {
      const coords = this.extractFirstCoordinate(f.geometry.coordinates);
      if (!coords) return true;
      return coords[0] >= minLon && coords[0] <= maxLon && coords[1] >= minLat && coords[1] <= maxLat;
    });
    return { type: 'FeatureCollection', features: filtered };
  }

  private extractFirstCoordinate(coords: unknown): [number, number] | null {
    if (!Array.isArray(coords) || coords.length === 0) return null;
    if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
      return [coords[0], coords[1]];
    }
    return this.extractFirstCoordinate(coords[0]);
  }

  private isFiniteWgs84Coord(pt: unknown): pt is [number, number] {
    return (
      Array.isArray(pt) &&
      pt.length >= 2 &&
      typeof pt[0] === 'number' &&
      typeof pt[1] === 'number' &&
      Number.isFinite(pt[0]) &&
      Number.isFinite(pt[1]) &&
      pt[0] >= -180 &&
      pt[0] <= 180 &&
      pt[1] >= -90 &&
      pt[1] <= 90
    );
  }

  private validateLinearRing(ring: unknown): ring is number[][] {
    if (!Array.isArray(ring) || ring.length < 4) return false;
    for (const pt of ring) {
      if (!this.isFiniteWgs84Coord(pt)) return false;
    }
    const first = ring[0] as [number, number];
    const last = ring[ring.length - 1] as [number, number];
    return first[0] === last[0] && first[1] === last[1];
  }

  private validateFeatureGeometry(geometry: GeoJsonFeature['geometry']): { valid: boolean; areaHa: number; reason?: string } {
    if (!geometry || typeof geometry.type !== 'string') {
      return { valid: false, areaHa: 0, reason: 'Geometria ausente ou sem tipo.' };
    }
    if (geometry.type === 'Polygon') {
      const rings = geometry.coordinates;
      if (!Array.isArray(rings) || rings.length === 0) {
        return { valid: false, areaHa: 0, reason: 'Polygon sem anéis de coordenadas.' };
      }
      for (const ring of rings) {
        if (!this.validateLinearRing(ring)) {
          return {
            valid: false,
            areaHa: 0,
            reason: 'Anel de Polygon inválido (exige ≥4 vértices WGS 84 finitos e fechamento primeiro=último).',
          };
        }
      }
      const areaHa = computeGeodesicAreaHectares(rings[0] as number[][]);
      if (areaHa <= 0) {
        return { valid: false, areaHa: 0, reason: 'Polygon degenerado com área geodésica nula.' };
      }
      return { valid: true, areaHa };
    }
    if (geometry.type === 'MultiPolygon') {
      const polys = geometry.coordinates;
      if (!Array.isArray(polys) || polys.length === 0) {
        return { valid: false, areaHa: 0, reason: 'MultiPolygon vazio.' };
      }
      let totalHa = 0;
      for (const poly of polys) {
        if (!Array.isArray(poly) || poly.length === 0) {
          return { valid: false, areaHa: 0, reason: 'Subpolígono vazio em MultiPolygon.' };
        }
        for (const ring of poly) {
          if (!this.validateLinearRing(ring)) {
            return { valid: false, areaHa: 0, reason: 'Anel inválido em MultiPolygon (WGS 84 fechado exigido).' };
          }
        }
        totalHa += computeGeodesicAreaHectares(poly[0] as number[][]);
      }
      if (totalHa <= 0) {
        return { valid: false, areaHa: 0, reason: 'MultiPolygon degenerado com área geodésica nula.' };
      }
      return { valid: true, areaHa: Number(totalHa.toFixed(2)) };
    }
    if (geometry.type === 'Point') {
      if (!this.isFiniteWgs84Coord(geometry.coordinates)) {
        return { valid: false, areaHa: 0, reason: 'Point fora de WGS 84 [-180..180, -90..90].' };
      }
      return { valid: true, areaHa: 0 };
    }
    if (geometry.type === 'LineString') {
      if (!Array.isArray(geometry.coordinates) || geometry.coordinates.length < 2 || !geometry.coordinates.every((p) => this.isFiniteWgs84Coord(p))) {
        return { valid: false, areaHa: 0, reason: 'LineString inválido em WGS 84.' };
      }
      return { valid: true, areaHa: 0 };
    }
    return { valid: false, areaHa: 0, reason: `Tipo geométrico não suportado: ${geometry.type}` };
  }

  /**
   * Controlled Ingestion & Quarantine Pipeline (Sections 18 & 28):
   * - Computes SHA-256 checksum & execution ID
   * - Validates WGS84 coordinates, closed polygon rings and non-zero geodesic area
   * - Enforces positive public attribute allowlist + LGPD PII blocking
   * - NEVER auto-publishes user uploads as 'official'; stores in isolated quarantine ('unverified')
   */
  public ingestGeoJsonToQuarantine(
    fc: GeoJsonFeatureCollection,
    sourceLabel = 'Importação manual de sessão (usuário)',
  ): IngestionExecutionRecord {
    const MAX_FEATURES = 250;
    const executionId = `ing_${crypto.randomBytes(5).toString('hex')}`;
    const sha256 = crypto.createHash('sha256').update(JSON.stringify(fc)).digest('hex');

    const PII_BLOCK_PATTERN =
      /cpf|cnpj|nome_prop|propriet|titular|telefone|celular|email|e-mail|endereco|logradouro|rg|passaporte|pessoa|posseiro|requerente|nome_compl/i;

    const PUBLIC_ATTRIBUTE_ALLOWLIST = new Set([
      'cod_imovel',
      'car_code',
      'carDemoCode',
      'ibgeCode',
      'cod_municipio',
      'municipalityCode',
      'nom_municipio',
      'municipalityName',
      'municipio',
      'name',
      'nome_camada',
      'cod_estado',
      'uf',
      'region',
      'regiao',
      'mesoregion',
      'mesorregiao',
      'bioma',
      'biome',
      'ind_status',
      'cadastralStatus',
      'situacao',
      'des_condic',
      'cadastralCondition',
      'ind_tipo',
      'propertyType',
      'tipo_imovel',
      'mod_fiscal',
      'fiscalModuleRange',
      'num_area',
      'area_ha',
      'declaredAreaHa',
      'tema',
      'classe',
      'label',
      'ano',
      'registrationYear',
    ]);

    const sanitized: GeoJsonFeature[] = [];
    const seenFingerprints = new Set<string>();
    const validationErrors: string[] = [];
    let rejectedCount = 0;
    let duplicateCount = 0;
    let piiFieldsBlocked = 0;
    let strippedAttributesCount = 0;
    let totalHa = 0;

    const slice = fc.features.slice(0, MAX_FEATURES);
    slice.forEach((feat, idx) => {
      if (!feat || feat.type !== 'Feature' || !feat.geometry) {
        rejectedCount++;
        validationErrors.push(`Feição #${idx + 1}: objeto Feature ou geometria ausente.`);
        return;
      }

      const geomCheck = this.validateFeatureGeometry(feat.geometry);
      if (!geomCheck.valid) {
        rejectedCount++;
        validationErrors.push(`Feição #${idx + 1}: ${geomCheck.reason}`);
        return;
      }

      const fingerprint = crypto
        .createHash('sha256')
        .update(`${String(feat.id ?? '')}:${JSON.stringify(feat.geometry)}`)
        .digest('hex');
      if (seenFingerprints.has(fingerprint)) {
        duplicateCount++;
        validationErrors.push(`Feição #${idx + 1}: geometria duplicada ignorada na quarentena.`);
        return;
      }
      seenFingerprints.add(fingerprint);

      const cleanProps: Record<string, unknown> = {
        classification: 'unverified',
        quarantineStatus: 'quarantined',
        quarantineExecutionId: executionId,
        importedByUser: true,
      };

      for (const [k, v] of Object.entries(feat.properties || {})) {
        if (PII_BLOCK_PATTERN.test(k)) {
          piiFieldsBlocked++;
          continue;
        }
        if (!PUBLIC_ATTRIBUTE_ALLOWLIST.has(k)) {
          strippedAttributesCount++;
          continue;
        }
        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
          cleanProps[k] = v;
        }
      }

      if (geomCheck.areaHa > 0) {
        cleanProps.geodesicAreaHa = geomCheck.areaHa;
        totalHa += geomCheck.areaHa;
      }

      sanitized.push({
        type: 'Feature',
        id: `${executionId}-${sanitized.length + 1}`,
        properties: cleanProps,
        geometry: feat.geometry,
      });
    });

    const status: IngestionExecutionRecord['status'] = sanitized.length > 0 ? 'quarantined' : 'rejected';
    const record: IngestionExecutionRecord = {
      executionId,
      sourceLabel: sourceLabel.slice(0, 120),
      sha256,
      status,
      classification: 'unverified',
      submittedCount: slice.length,
      acceptedCount: sanitized.length,
      rejectedCount,
      duplicateCount,
      piiFieldsBlocked,
      strippedAttributesCount,
      geodesicAreaTotalHa: Number(totalHa.toFixed(2)),
      validationErrors: validationErrors.slice(0, 25),
      createdAt: new Date().toISOString(),
      publishedAt: null,
      reviewedBy: null,
      reviewNotes: null,
    };

    if (sanitized.length > 0) {
      this.quarantinedBatches.set(executionId, sanitized);

    }

    this.ingestionHistory.unshift(record);
    if (this.ingestionHistory.length > 40) {
      const removed = this.ingestionHistory.pop();
      if (removed) this.quarantinedBatches.delete(removed.executionId);
    }

    return record;
  }

  public previewBatch(id: string): GeoJsonFeatureCollection {
    return {type: 'FeatureCollection', features: this.quarantinedBatches.get(id) ?? []};
  }

  public listIngestions(): IngestionExecutionRecord[] {
    return this.ingestionHistory;
  }

  /**
   * Administrative promotion of a quarantined batch (strictly gated by server-side admin auth).
   */
  public publishQuarantinedIngestion(
    executionId: string,
    reviewedBy: string,
    attestedClassification: 'third_party_authorized' | 'official' = 'third_party_authorized',
    reviewNotes = 'Promovido após validação técnica administrativa.',
  ): IngestionExecutionRecord | null {
    const rec = this.ingestionHistory.find((r) => r.executionId === executionId);
    if (!rec || rec.status !== 'quarantined') return null;

    rec.status = 'published';
    rec.classification = attestedClassification;
    rec.publishedAt = new Date().toISOString();
    rec.reviewedBy = reviewedBy.slice(0, 80);
    rec.reviewNotes = reviewNotes.slice(0, 240);

    const batch = this.quarantinedBatches.get(executionId);
    if (batch) {
      for (const feat of batch) {
        feat.properties.classification = attestedClassification;
        feat.properties.quarantineStatus = 'published';
      }
      this.importedGeoJsonFeatures.length = 0;
      this.importedGeoJsonFeatures.push(...batch);
    }

    return rec;
  }

  private filterAndSortUniverse(input: QueryFilterInput): {
    universe: Array<Record<string, unknown>>;
    filtered: Array<Record<string, unknown>>;
    sorted: Array<Record<string, unknown>>;
    defaultCols: string[];
    classification: QueryResultPayload['classification'];
    provenance: ProvenanceMetadata;
    spatialPredicateApplied: SpatialPredicate | null;
  } {
    let universe: Array<Record<string, unknown>> = [];
    let classification: QueryResultPayload['classification'] = 'official';
    let provenance = this.datasets[0].provenance;
    let defaultCols: string[] = [];

    if (input.dataset === 'municipios_rj') {
      universe = this.rjMunicipios as unknown as Array<Record<string, unknown>>;
      classification = 'official';
      provenance = this.datasets[0].provenance;
      defaultCols = ['ibgeCode', 'name', 'mesoregion', 'microregion', 'areaKm2', 'areaHa', 'harvestedAreaHa2023', 'harvestedSharePct'];
    } else if (input.dataset === 'estados_br') {
      universe = this.ufs as unknown as Array<Record<string, unknown>>;
      classification = 'official';
      provenance = this.datasets[1].provenance;
      defaultCols = ['ibgeCode', 'uf', 'name', 'region', 'biomePrimary', 'areaKm2', 'areaHa', 'harvestedAreaHa2023'];
    } else {
      universe = this.demoCarParcels.map(({ geometry: _g, ...rest }) => rest) as unknown as Array<Record<string, unknown>>;
      classification = 'demonstration';
      provenance = this.datasets[2].provenance;
      defaultCols = [
        'carDemoCode',
        'municipalityName',
        'mesoregion',
        'propertyType',
        'declaredAreaHa',
        'appDeclaredHa',
        'reservaLegalDeclaredHa',
        'fiscalModuleRange',
        'cadastralStatus',
        'cadastralCondition',
      ];
    }

    const spatialPredicateApplied: SpatialPredicate | null = input.bbox
      ? (input.spatialPredicate ?? 'intersects')
      : null;

    const filtered = universe.filter((row) => {
      const checks: boolean[] = [];

      if (input.region) {
        checks.push(String(row.region ?? '').toLowerCase() === input.region.toLowerCase());
      }
      if (input.uf) {
        checks.push(String(row.uf ?? '').toLowerCase() === input.uf.toLowerCase());
      }
      if (input.ibgeCode) {
        const code = String(row.ibgeCode ?? row.municipalityCode ?? '');
        checks.push(code.startsWith(input.ibgeCode.trim()));
      }
      if (input.search) {
        const q = input.search.toLowerCase().trim();
        const hay = `${row.name ?? ''} ${row.municipalityName ?? ''} ${row.mesoregion ?? ''} ${row.carDemoCode ?? ''} ${row.ibgeCode ?? ''}`.toLowerCase();
        checks.push(hay.includes(q));
      }
      if (input.biome) {
        const b = String(row.biomePrimary ?? row.biome ?? '').toLowerCase();
        checks.push(b.includes(input.biome.toLowerCase()));
      }
      if (input.mesoregion) {
        checks.push(String(row.mesoregion ?? '').toLowerCase() === input.mesoregion.toLowerCase());
      }
      if (typeof input.minAreaHa === 'number') {
        const area = Number(row.areaHa ?? row.declaredAreaHa ?? 0);
        checks.push(area >= input.minAreaHa);
      }
      if (typeof input.maxAreaHa === 'number') {
        const area = Number(row.areaHa ?? row.declaredAreaHa ?? 0);
        checks.push(area <= input.maxAreaHa);
      }
      if (input.cadastralStatus) {
        checks.push(String(row.cadastralStatus ?? '').toLowerCase().includes(input.cadastralStatus.toLowerCase()));
      }
      if (input.cadastralCondition) {
        checks.push(String(row.cadastralCondition ?? '').toLowerCase().includes(input.cadastralCondition.toLowerCase()));
      }
      if (input.propertyType) {
        checks.push(String(row.propertyType ?? '').toUpperCase() === input.propertyType.toUpperCase());
      }
      if (input.fiscalModuleRange) {
        checks.push(String(row.fiscalModuleRange ?? '') === input.fiscalModuleRange);
      }
      if (input.bbox) {
        const [qMinLon, qMinLat, qMaxLon, qMaxLat] = input.bbox;
        const rowBbox = Array.isArray(row.bbox) ? (row.bbox as [number, number, number, number]) : null;
        const rowCentroid = Array.isArray(row.centroid) ? (row.centroid as [number, number]) : null;
        const predicate = spatialPredicateApplied ?? 'intersects';

        if (predicate === 'contains' && rowBbox) {
          checks.push(
            rowBbox[0] >= qMinLon &&
              rowBbox[2] <= qMaxLon &&
              rowBbox[1] >= qMinLat &&
              rowBbox[3] <= qMaxLat,
          );
        } else if (predicate === 'centroid' && rowCentroid) {
          checks.push(
            rowCentroid[0] >= qMinLon &&
              rowCentroid[0] <= qMaxLon &&
              rowCentroid[1] >= qMinLat &&
              rowCentroid[1] <= qMaxLat,
          );
        } else if (rowBbox) {
          // Default explicit predicate: 'intersects' (bounding-box overlap)
          checks.push(
            rowBbox[2] >= qMinLon &&
              rowBbox[0] <= qMaxLon &&
              rowBbox[3] >= qMinLat &&
              rowBbox[1] <= qMaxLat,
          );
        } else if (rowCentroid) {
          checks.push(
            rowCentroid[0] >= qMinLon &&
              rowCentroid[0] <= qMaxLon &&
              rowCentroid[1] >= qMinLat &&
              rowCentroid[1] <= qMaxLat,
          );
        } else {
          checks.push(false);
        }
      }

      if (checks.length === 0) return true;
      return input.operator === 'OR' ? checks.some(Boolean) : checks.every(Boolean);
    });

    const sortBy = input.sortBy && defaultCols.includes(input.sortBy) ? input.sortBy : defaultCols[0];
    const sortDir = input.sortOrder === 'desc' ? -1 : 1;
    const sorted = [...filtered].sort((a, b) => {
      const av = a[sortBy];
      const bv = b[sortBy];
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * sortDir;
      return String(av).localeCompare(String(bv), 'pt-BR') * sortDir;
    });

    return {
      universe,
      filtered,
      sorted,
      defaultCols,
      classification,
      provenance,
      spatialPredicateApplied,
    };
  }

  public executeQuery(input: QueryFilterInput, cacheHit = false): QueryResultPayload {
    const start = performance.now();
    const {
      universe,
      filtered,
      sorted,
      defaultCols,
      classification,
      provenance,
      spatialPredicateApplied,
    } = this.filterAndSortUniverse(input);

    const page = Math.max(1, input.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 20));
    const startIdx = (page - 1) * pageSize;
    const sliced = sorted.slice(startIdx, startIdx + pageSize);

    const activeCols =
      input.columns && input.columns.length > 0
        ? input.columns.filter((c) => defaultCols.includes(c))
        : defaultCols;
    const finalCols = activeCols.length > 0 ? activeCols : defaultCols;

    const projectedRows = sliced.map((r) => {
      const out: Record<string, unknown> = {};
      for (const col of finalCols) {
        out[col] = r[col] ?? null;
      }
      return out;
    });

    const responseBytes = Buffer.byteLength(JSON.stringify(projectedRows), 'utf8');
    const fullDatasetBytes = this.fullDatasetByteSizes[input.dataset] || responseBytes;
    const reductionPct =
      fullDatasetBytes > 0 ? Number(Math.max(0, ((fullDatasetBytes - responseBytes) / fullDatasetBytes) * 100).toFixed(1)) : 0;

    return {
      queryId: `qry_${crypto.randomBytes(4).toString('hex')}`,
      dataset: input.dataset,
      classification,
      spatialPredicateApplied,
      totalMatching: filtered.length,
      totalUniverse: universe.length,
      page,
      pageSize,
      columns: finalCols,
      rows: projectedRows,
      transferMetrics: {
        responseBytes,
        fullDatasetBytes,
        reductionPct,
        executionMs: Number((performance.now() - start).toFixed(2)),
        cacheHit,
      },
      provenance,
    };
  }

  public createExport(queryInput: QueryFilterInput, format: 'csv' | 'json' | 'geojson' | 'xlsx'): ExportArtifact {
    this.cleanupExpiredExports();

    // Compute exact filtered & sorted records BEFORE column projection so projection never alters record count or GeoJSON matching
    const fullQuery = { ...queryInput, page: 1, pageSize: 100 };
    const { sorted, defaultCols, classification, provenance, spatialPredicateApplied } =
      this.filterAndSortUniverse(fullQuery);
    const exportSlice = sorted.slice(0, 100);

    const activeCols =
      queryInput.columns && queryInput.columns.length > 0
        ? queryInput.columns.filter((c) => defaultCols.includes(c))
        : defaultCols;
    const finalCols = activeCols.length > 0 ? activeCols : defaultCols;

    const projectedRows = exportSlice.map((r) => {
      const out: Record<string, unknown> = {};
      for (const col of finalCols) {
        out[col] = r[col] ?? null;
      }
      return out;
    });

    const id = `exp_${crypto.randomBytes(6).toString('hex')}`;
    const stamp = new Date().toISOString().slice(0, 10);
    let content: string | Buffer = '';
    let mimeType = 'application/json; charset=utf-8';
    const ext: string = format;

    if (format === 'json') {
      content = JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          dataset: queryInput.dataset,
          classification,
          spatialPredicateApplied,
          provenance,
          totalRecords: projectedRows.length,
          data: projectedRows,
        },
        null,
        2,
      );
      mimeType = 'application/json; charset=utf-8';
    } else if (format === 'csv') {
      const header = finalCols.join(',');
      const lines = projectedRows.map((row) =>
        finalCols
          .map((col) => {
            const v = row[col];
            const str = v === null || v === undefined ? '' : String(v);
            const safe = /^[=+\-@\t\r]/.test(str.trimStart()) ? `'${str}` : str;
            return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
          })
          .join(','),
      );
      content = `\uFEFF${header}\n${lines.join('\n')}`;
      mimeType = 'text/csv; charset=utf-8';
    } else if (format === 'xlsx') {
      // Genuine binary OOXML .xlsx spreadsheet (ZIP PK\x03\x04 with Dados + Proveniência sheets)
      content = buildOoxmlXlsx({
        dataset: queryInput.dataset,
        columns: finalCols,
        rows: projectedRows,
        provenance,
        spatialPredicate: spatialPredicateApplied ?? undefined,
        totalMatching: sorted.length,
      });
      mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    } else {
      // GeoJSON export matched strictly by canonical unprojected IDs (never broken by column projection)
      const layerId =
        queryInput.dataset === 'municipios_rj'
          ? 'rj_municipios'
          : queryInput.dataset === 'estados_br'
            ? 'uf_limites'
            : 'car_demo_parcelas';
      const fullFc = this.getGeoJsonByLayer(layerId);
      const idSet = new Set(
        exportSlice
          .map((r) => String(r.ibgeCode ?? r.carDemoCode ?? r.id ?? ''))
          .filter((v) => v.length > 0),
      );
      const features =
        idSet.size === 0
          ? []
          : (fullFc?.features.filter((f) => {
              const p = f.properties;
              return (
                idSet.has(String(p.ibgeCode ?? '')) ||
                idSet.has(String(p.carDemoCode ?? '')) ||
                idSet.has(String(f.id ?? ''))
              );
            }) ?? []);

      content = JSON.stringify(
        {
          type: 'FeatureCollection',
          name: `terracar_${queryInput.dataset}`,
          crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' } },
          metadata: {
            exportedAt: new Date().toISOString(),
            classification,
            spatialPredicateApplied,
            projectedColumns: finalCols,
            provenance,
          },
          features,
        },
        null,
        2,
      );
      mimeType = 'application/geo+json; charset=utf-8';
    }

    const byteLength = Buffer.isBuffer(content) ? content.length : Buffer.byteLength(content, 'utf8');
    const artifact: ExportArtifact = {
      id,
      format,
      filename: `terracar-${queryInput.dataset}-${stamp}.${ext}`,
      mimeType,
      content,
      byteLength,
      recordCount: projectedRows.length,
      createdAt: new Date().toISOString(),
      expiresAt: Date.now() + 15 * 60 * 1000, // 15 min TTL
    };

    if (this.exportsStore.size >= 50) {
      const oldest = this.exportsStore.keys().next().value;
      if (oldest) this.exportsStore.delete(oldest);
    }
    this.exportsStore.set(id, artifact);
    return artifact;
  }

  public getExport(id: string): ExportArtifact | null {
    this.cleanupExpiredExports();
    return this.exportsStore.get(id) ?? null;
  }

  public getActiveExportsCount(): number {
    this.cleanupExpiredExports();
    return this.exportsStore.size;
  }

  private cleanupExpiredExports(): void {
    const now = Date.now();
    for (const [id, art] of this.exportsStore.entries()) {
      if (now > art.expiresAt) {
        this.exportsStore.delete(id);
      }
    }
  }
}

export const territorialRepository = new TerritorialRepository();
