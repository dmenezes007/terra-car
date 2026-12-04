import fs from 'fs';
import path from 'path';
import * as turf from '@turf/turf';
import type {
  DemoPropertyFeature,
  ImportedCarRecord,
  IndicatorItem,
  Provenance,
  TerritoryRecord,
  TimeSeriesDataset,
  TimeSeriesPoint,
} from '../domain/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data/official');
const SNAPSHOT_DATE = '2026-12-04T14:20:00Z';

// Official IBGE primary biome mapping per UF (IBGE Mapa de Biomas do Brasil)
const UF_BIOMES: Record<string, string[]> = {
  AC: ['Amazônia'],
  AL: ['Mata Atlântica', 'Caatinga'],
  AP: ['Amazônia'],
  AM: ['Amazônia'],
  BA: ['Caatinga', 'Cerrado', 'Mata Atlântica'],
  CE: ['Caatinga'],
  DF: ['Cerrado'],
  ES: ['Mata Atlântica'],
  GO: ['Cerrado', 'Mata Atlântica'],
  MA: ['Amazônia', 'Cerrado', 'Caatinga'],
  MT: ['Amazônia', 'Cerrado', 'Pantanal'],
  MS: ['Cerrado', 'Pantanal', 'Mata Atlântica'],
  MG: ['Cerrado', 'Mata Atlântica', 'Caatinga'],
  PA: ['Amazônia', 'Cerrado'],
  PB: ['Caatinga', 'Mata Atlântica'],
  PR: ['Mata Atlântica', 'Cerrado'],
  PE: ['Caatinga', 'Mata Atlântica'],
  PI: ['Caatinga', 'Cerrado'],
  RJ: ['Mata Atlântica'],
  RN: ['Caatinga', 'Mata Atlântica'],
  RS: ['Pampa', 'Mata Atlântica'],
  RO: ['Amazônia'],
  RR: ['Amazônia'],
  SC: ['Mata Atlântica'],
  SP: ['Mata Atlântica', 'Cerrado'],
  SE: ['Mata Atlântica', 'Caatinga'],
  TO: ['Cerrado', 'Amazônia'],
};

interface IbgeUfRaw {
  id: number;
  sigla: string;
  nome: string;
  regiao: {id: number; sigla: string; nome: string};
}

interface IbgeMunicipioRaw {
  id: number;
  nome: string;
  microrregiao?: {
    mesorregiao?: {
      UF?: {id: number; sigla: string; nome: string; regiao: {nome: string}};
    };
  };
}

interface SidraVariableRaw {
  id: string;
  variavel: string;
  unidade: string;
  resultados: Array<{
    series: Array<{
      localidade: {id: string; nome: string};
      serie: Record<string, string>;
    }>;
  }>;
}

interface GeoJsonFeature {
  type: 'Feature';
  properties: Record<string, unknown>;
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: unknown;
  };
}

interface GeoJsonCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
}

function parseNumeric(val?: string): number | null {
  if (!val || val === '-' || val === '...' || val === 'X') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function readJsonFile<T>(filename: string): T {
  const fullPath = path.join(DATA_DIR, filename);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as T;
}

function extractSidraMap(
  data: SidraVariableRaw[],
  variableId: string,
  year: string
): Map<string, number | null> {
  const map = new Map<string, number | null>();
  const variable = data.find((v) => v.id === variableId);
  const seriesList = variable?.resultados?.[0]?.series || [];
  for (const s of seriesList) {
    map.set(String(s.localidade.id), parseNumeric(s.serie[year]));
  }
  return map;
}

function extractSidraMultiYear(
  data: SidraVariableRaw[],
  variableId: string
): Map<string, Record<number, number | null>> {
  const map = new Map<string, Record<number, number | null>>();
  const variable = data.find((v) => v.id === variableId);
  const seriesList = variable?.resultados?.[0]?.series || [];
  for (const s of seriesList) {
    const yearly: Record<number, number | null> = {};
    for (const [yr, raw] of Object.entries(s.serie)) {
      const yNum = Number(yr);
      if (Number.isFinite(yNum)) {
        yearly[yNum] = parseNumeric(raw);
      }
    }
    map.set(String(s.localidade.id), yearly);
  }
  return map;
}

function formatPtBrNumber(value: number, maxFractionDigits = 0): string {
  return new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: maxFractionDigits,
  }).format(value);
}

// Isolated synthetic demonstration polygons strictly for Rio de Janeiro pilot municipalities
// Used ONLY when user explicitly opts into mode=demo (Section 33)
function buildSyntheticDemoProperties(
  rjMunicipalities: TerritoryRecord[]
): DemoPropertyFeature[] {
  const targetCodes = [
    {code: '3303906', count: 14}, // Petrópolis
    {code: '3303401', count: 14}, // Nova Friburgo
    {code: '3301009', count: 16}, // Campos dos Goytacazes
    {code: '3305802', count: 10}, // Teresópolis
    {code: '3304201', count: 10}, // Resende
  ];

  const features: DemoPropertyFeature[] = [];
  const tipos: Array<'IRU' | 'AST' | 'PCT'> = ['IRU', 'IRU', 'IRU', 'IRU', 'AST', 'PCT'];
  const situacoes: Array<'Ativo' | 'Pendente' | 'Em análise'> = [
    'Ativo',
    'Ativo',
    'Ativo',
    'Em análise',
    'Pendente',
  ];
  const condicoes: Array<
    'Aguardando análise' | 'Analisado com pendências' | 'Regularizado (demo)'
  > = ['Aguardando análise', 'Analisado com pendências', 'Regularizado (demo)'];

  let seq = 1;
  for (const target of targetCodes) {
    const mun = rjMunicipalities.find((m) => m.codigoIbge === target.code);
    if (!mun || !mun.centroid) continue;
    const [cx, cy] = mun.centroid;

    for (let i = 0; i < target.count; i++) {
      // Deterministic pseudo-random offsets around municipality centroid
      const angle = ((seq * 137.508) % 360) * (Math.PI / 180);
      const radius = 0.018 + ((seq * 17) % 10) * 0.009;
      const lon = cx + Math.cos(angle) * radius;
      const lat = cy + Math.sin(angle) * radius * 0.85;
      const halfW = 0.0035 + ((seq * 13) % 7) * 0.0014;
      const halfH = 0.0028 + ((seq * 11) % 6) * 0.0012;

      const ring = [
        [Number((lon - halfW).toFixed(5)), Number((lat - halfH).toFixed(5))],
        [Number((lon + halfW * 0.92).toFixed(5)), Number((lat - halfH * 0.85).toFixed(5))],
        [Number((lon + halfW).toFixed(5)), Number((lat + halfH).toFixed(5))],
        [Number((lon - halfW * 0.88).toFixed(5)), Number((lat + halfH * 0.94).toFixed(5))],
        [Number((lon - halfW).toFixed(5)), Number((lat - halfH).toFixed(5))],
      ];

      const poly = turf.polygon([ring]);
      const geodesicHa = Number((turf.area(poly) / 10_000).toFixed(2));
      const declaredHa = Number((geodesicHa * (0.98 + ((seq % 5) * 0.01))).toFixed(2));
      const rlHa = Number((declaredHa * (0.2 + ((seq % 4) * 0.03))).toFixed(2));
      const appHa = Number((declaredHa * (0.08 + ((seq % 3) * 0.02))).toFixed(2));
      const vegHa = Number((rlHa + appHa * 0.7).toFixed(2));
      const consHa = Number(Math.max(0, declaredHa - vegHa).toFixed(2));
      const faixa: 'Até 4 MF' | '4 a 15 MF' | 'Acima de 15 MF' =
        declaredHa <= 80 ? 'Até 4 MF' : declaredHa <= 300 ? '4 a 15 MF' : 'Acima de 15 MF';

      const temas = ['Perímetro do Imóvel', 'Reserva Legal', 'APP'];
      if (vegHa > 10) temas.push('Vegetação Nativa');
      if (consHa > 5) temas.push('Área Consolidada');

      features.push({
        type: 'Feature',
        id: `DEMO-RJ-${String(seq).padStart(4, '0')}`,
        properties: {
          codigoDemo: `DEMO-RJ-${target.code}-${String(seq).padStart(4, '0')}`,
          municipio: mun.nome,
          codigoIbge: mun.codigoIbge,
          uf: 'RJ',
          bioma: 'Mata Atlântica',
          tipoImovel: tipos[seq % tipos.length],
          situacaoCadastral: situacoes[seq % situacoes.length],
          condicaoCadastral: condicoes[seq % condicoes.length],
          faixaModulosFiscais: faixa,
          areaDeclaradaHa: declaredHa,
          areaGeodesicaHa: geodesicHa,
          reservaLegalDeclaradaHa: rlHa,
          appDeclaradaHa: appHa,
          vegetacaoNativaHa: vegHa,
          areaConsolidadaHa: consHa,
          anoInscricao: 2014 + (seq % 10),
          temasAmbientais: temas,
          dataStatus: 'Dado de demonstração',
          isSynthetic: true,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      });
      seq += 1;
    }
  }
  return features;
}

class OfficialDataRepository {
  readonly ufs: TerritoryRecord[] = [];
  readonly rjMunicipalities: TerritoryRecord[] = [];
  readonly regions: TerritoryRecord[] = [];
  readonly biomes: TerritoryRecord[] = [];
  readonly brUfGeoJson: GeoJsonCollection;
  readonly rjMunGeoJson: GeoJsonCollection;
  readonly ufPamSeries: Map<string, Record<number, number | null>>;
  readonly rjPamSeries: Map<string, Record<number, number | null>>;
  readonly demoProperties: DemoPropertyFeature[] = [];
  readonly importedSicarRecords: ImportedCarRecord[] = [];

  constructor() {
    const rawUfs = readJsonFile<IbgeUfRaw[]>('ibge_ufs.json');
    const rawRjMun = readJsonFile<IbgeMunicipioRaw[]>('ibge_rj_municipios.json');
    const ufAreaData = readJsonFile<SidraVariableRaw[]>('ibge_uf_area_territorial.json');
    const rjAreaData = readJsonFile<SidraVariableRaw[]>('ibge_rj_area_territorial.json');
    const ufAgroData = readJsonFile<SidraVariableRaw[]>('ibge_uf_censo_agro_2017.json');
    const rjAgroData = readJsonFile<SidraVariableRaw[]>('ibge_rj_censo_agro_2017.json');
    const ufPopData = readJsonFile<SidraVariableRaw[]>('ibge_uf_pop_2022.json');
    const rjPopData = readJsonFile<SidraVariableRaw[]>('ibge_rj_pop_2022.json');
    const ufPamData = readJsonFile<SidraVariableRaw[]>('ibge_uf_pam_area_2015_2023.json');
    const rjPamData = readJsonFile<SidraVariableRaw[]>('ibge_rj_pam_area_2015_2023.json');

    this.brUfGeoJson = readJsonFile<GeoJsonCollection>('ibge_br_uf_malha.geojson');
    this.rjMunGeoJson = readJsonFile<GeoJsonCollection>('ibge_rj_mun_malha.geojson');

    const ufAreaMap = extractSidraMap(ufAreaData, '615', '2010');
    const rjAreaMap = extractSidraMap(rjAreaData, '615', '2010');
    const ufEstabMap = extractSidraMap(ufAgroData, '183', '2017');
    const ufAgroAreaMap = extractSidraMap(ufAgroData, '184', '2017');
    const rjEstabMap = extractSidraMap(rjAgroData, '183', '2017');
    const rjAgroAreaMap = extractSidraMap(rjAgroData, '184', '2017');
    const ufPopMap = extractSidraMap(ufPopData, '93', '2022');
    const rjPopMap = extractSidraMap(rjPopData, '93', '2022');

    this.ufPamSeries = extractSidraMultiYear(ufPamData, '216');
    this.rjPamSeries = extractSidraMultiYear(rjPamData, '216');

    const ufGeomIndex = new Map<string, GeoJsonFeature>();
    for (const f of this.brUfGeoJson.features) {
      ufGeomIndex.set(String(f.properties.codarea), f);
    }

    const rjGeomIndex = new Map<string, GeoJsonFeature>();
    for (const f of this.rjMunGeoJson.features) {
      rjGeomIndex.set(String(f.properties.codarea), f);
    }

    // Build 27 UFs
    for (const uf of rawUfs) {
      const code = String(uf.id);
      const areaKm2 = ufAreaMap.get(code) ?? null;
      const areaHa = areaKm2 !== null ? Number((areaKm2 * 100).toFixed(1)) : null;
      const estab = ufEstabMap.get(code) ?? null;
      const agroHa = ufAgroAreaMap.get(code) ?? null;
      const pop = ufPopMap.get(code) ?? null;
      const pam2023 = this.ufPamSeries.get(code)?.[2023] ?? null;

      const feat = ufGeomIndex.get(code);
      let geodesicHa: number | null = null;
      let bbox: [number, number, number, number] | null = null;
      let centroid: [number, number] | null = null;

      if (feat) {
        geodesicHa = Number((turf.area(feat as unknown as turf.AllGeoJSON) / 10_000).toFixed(1));
        const b = turf.bbox(feat as unknown as turf.AllGeoJSON);
        bbox = [Number(b[0].toFixed(4)), Number(b[1].toFixed(4)), Number(b[2].toFixed(4)), Number(b[3].toFixed(4))];
        const c = turf.centroid(feat as unknown as turf.AllGeoJSON).geometry.coordinates;
        centroid = [Number(c[0].toFixed(4)), Number(c[1].toFixed(4))];
      }

      const biomas = UF_BIOMES[uf.sigla] || ['Mata Atlântica'];
      const rec: TerritoryRecord = {
        id: `uf-${code}`,
        codigoIbge: code,
        nome: uf.nome,
        sigla: uf.sigla,
        nivel: 'uf',
        regiao: uf.regiao.nome,
        ufSigla: uf.sigla,
        ufCodigo: code,
        biomaPredominante: biomas[0],
        biomas,
        areaTerritorialKm2: areaKm2,
        areaTerritorialHa: areaHa,
        areaGeodesicaHa: geodesicHa,
        estabelecimentosAgro2017: estab,
        areaEstabelecimentosHa2017: agroHa,
        populacao2022: pop,
        areaColhidaHa2023: pam2023,
        taxaOcupacaoAgroPct:
          agroHa !== null && areaHa && areaHa > 0 ? Number(((agroHa / areaHa) * 100).toFixed(2)) : null,
        areaMediaEstabelecimentoHa:
          agroHa !== null && estab && estab > 0 ? Number((agroHa / estab).toFixed(2)) : null,
        densidadeDemograficaHabKm2:
          pop !== null && areaKm2 && areaKm2 > 0 ? Number((pop / areaKm2).toFixed(2)) : null,
        bbox,
        centroid,
        isPilotTerritory: code === '33',
        dataStatus: 'Dado oficial',
      };
      this.ufs.push(rec);

      if (feat) {
        feat.properties = {
          ...feat.properties,
          id: rec.id,
          codigoIbge: rec.codigoIbge,
          nome: rec.nome,
          sigla: rec.sigla,
          regiao: rec.regiao,
          biomaPredominante: rec.biomaPredominante,
          areaTerritorialKm2: rec.areaTerritorialKm2,
          areaGeodesicaHa: rec.areaGeodesicaHa,
          estabelecimentosAgro2017: rec.estabelecimentosAgro2017,
          areaEstabelecimentosHa2017: rec.areaEstabelecimentosHa2017,
          taxaOcupacaoAgroPct: rec.taxaOcupacaoAgroPct,
          populacao2022: rec.populacao2022,
          areaColhidaHa2023: rec.areaColhidaHa2023,
          isPilotTerritory: rec.isPilotTerritory,
          dataStatus: 'Dado oficial',
        };
      }
    }
    this.ufs.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

    // Build 92 Rio de Janeiro Pilot Municipalities
    for (const mun of rawRjMun) {
      const code = String(mun.id);
      const areaKm2 = rjAreaMap.get(code) ?? null;
      const areaHa = areaKm2 !== null ? Number((areaKm2 * 100).toFixed(1)) : null;
      const estab = rjEstabMap.get(code) ?? null;
      const agroHa = rjAgroAreaMap.get(code) ?? null;
      const pop = rjPopMap.get(code) ?? null;
      const pam2023 = this.rjPamSeries.get(code)?.[2023] ?? null;

      const feat = rjGeomIndex.get(code);
      let geodesicHa: number | null = null;
      let bbox: [number, number, number, number] | null = null;
      let centroid: [number, number] | null = null;

      if (feat) {
        geodesicHa = Number((turf.area(feat as unknown as turf.AllGeoJSON) / 10_000).toFixed(1));
        const b = turf.bbox(feat as unknown as turf.AllGeoJSON);
        bbox = [Number(b[0].toFixed(4)), Number(b[1].toFixed(4)), Number(b[2].toFixed(4)), Number(b[3].toFixed(4))];
        const c = turf.centroid(feat as unknown as turf.AllGeoJSON).geometry.coordinates;
        centroid = [Number(c[0].toFixed(4)), Number(c[1].toFixed(4))];
      }

      const rec: TerritoryRecord = {
        id: `mun-${code}`,
        codigoIbge: code,
        nome: mun.nome,
        nivel: 'municipio',
        regiao: 'Sudeste',
        ufSigla: 'RJ',
        ufCodigo: '33',
        biomaPredominante: 'Mata Atlântica',
        biomas: ['Mata Atlântica'],
        areaTerritorialKm2: areaKm2,
        areaTerritorialHa: areaHa,
        areaGeodesicaHa: geodesicHa,
        estabelecimentosAgro2017: estab,
        areaEstabelecimentosHa2017: agroHa,
        populacao2022: pop,
        areaColhidaHa2023: pam2023,
        taxaOcupacaoAgroPct:
          agroHa !== null && areaHa && areaHa > 0 ? Number(((agroHa / areaHa) * 100).toFixed(2)) : null,
        areaMediaEstabelecimentoHa:
          agroHa !== null && estab && estab > 0 ? Number((agroHa / estab).toFixed(2)) : null,
        densidadeDemograficaHabKm2:
          pop !== null && areaKm2 && areaKm2 > 0 ? Number((pop / areaKm2).toFixed(2)) : null,
        bbox,
        centroid,
        isPilotTerritory: true,
        dataStatus: 'Dado oficial',
      };
      this.rjMunicipalities.push(rec);

      if (feat) {
        feat.properties = {
          ...feat.properties,
          id: rec.id,
          codigoIbge: rec.codigoIbge,
          nome: rec.nome,
          ufSigla: 'RJ',
          regiao: 'Sudeste',
          biomaPredominante: 'Mata Atlântica',
          areaTerritorialKm2: rec.areaTerritorialKm2,
          areaGeodesicaHa: rec.areaGeodesicaHa,
          estabelecimentosAgro2017: rec.estabelecimentosAgro2017,
          areaEstabelecimentosHa2017: rec.areaEstabelecimentosHa2017,
          taxaOcupacaoAgroPct: rec.taxaOcupacaoAgroPct,
          populacao2022: rec.populacao2022,
          areaColhidaHa2023: rec.areaColhidaHa2023,
          dataStatus: 'Dado oficial',
        };
      }
    }
    this.rjMunicipalities.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

    // Aggregate 5 Regions from Official 27 UFs
    const regionGroups = new Map<string, TerritoryRecord[]>();
    for (const u of this.ufs) {
      const list = regionGroups.get(u.regiao) || [];
      list.push(u);
      regionGroups.set(u.regiao, list);
    }
    const regionCodes: Record<string, string> = {
      Norte: '1',
      Nordeste: '2',
      Sudeste: '3',
      Sul: '4',
      'Centro-Oeste': '5',
    };
    for (const [regName, list] of regionGroups.entries()) {
      const areaKm2 = list.reduce((acc, u) => acc + (u.areaTerritorialKm2 || 0), 0);
      const areaHa = Number((areaKm2 * 100).toFixed(1));
      const estab = list.reduce((acc, u) => acc + (u.estabelecimentosAgro2017 || 0), 0);
      const agroHa = list.reduce((acc, u) => acc + (u.areaEstabelecimentosHa2017 || 0), 0);
      const pop = list.reduce((acc, u) => acc + (u.populacao2022 || 0), 0);
      const pam23 = list.reduce((acc, u) => acc + (u.areaColhidaHa2023 || 0), 0);
      const biomasSet = new Set<string>();
      list.forEach((u) => u.biomas.forEach((b) => biomasSet.add(b)));

      this.regions.push({
        id: `reg-${regionCodes[regName] || regName.toLowerCase()}`,
        codigoIbge: regionCodes[regName] || '0',
        nome: regName,
        nivel: 'regiao',
        regiao: regName,
        biomaPredominante: Array.from(biomasSet)[0] || 'Cerrado',
        biomas: Array.from(biomasSet),
        areaTerritorialKm2: Number(areaKm2.toFixed(1)),
        areaTerritorialHa: areaHa,
        areaGeodesicaHa: Number(
          list.reduce((acc, u) => acc + (u.areaGeodesicaHa || 0), 0).toFixed(1)
        ),
        estabelecimentosAgro2017: estab,
        areaEstabelecimentosHa2017: agroHa,
        populacao2022: pop,
        areaColhidaHa2023: pam23,
        taxaOcupacaoAgroPct: areaHa > 0 ? Number(((agroHa / areaHa) * 100).toFixed(2)) : null,
        areaMediaEstabelecimentoHa: estab > 0 ? Number((agroHa / estab).toFixed(2)) : null,
        densidadeDemograficaHabKm2: areaKm2 > 0 ? Number((pop / areaKm2).toFixed(2)) : null,
        bbox: null,
        centroid: null,
        isPilotTerritory: regName === 'Sudeste',
        dataStatus: 'Dado derivado',
      });
    }

    // Aggregate 6 Biomes (by UFs where biome is predominant — explicitly labeled Dado derivado)
    const biomeNames = ['Amazônia', 'Cerrado', 'Mata Atlântica', 'Caatinga', 'Pampa', 'Pantanal'];
    biomeNames.forEach((bName, idx) => {
      const matchingUfs = this.ufs.filter((u) => u.biomas.includes(bName));
      const predominantUfs = this.ufs.filter((u) => u.biomaPredominante === bName);
      const basis = predominantUfs.length > 0 ? predominantUfs : matchingUfs;
      const areaKm2 = basis.reduce((acc, u) => acc + (u.areaTerritorialKm2 || 0), 0);
      const areaHa = Number((areaKm2 * 100).toFixed(1));
      const estab = basis.reduce((acc, u) => acc + (u.estabelecimentosAgro2017 || 0), 0);
      const agroHa = basis.reduce((acc, u) => acc + (u.areaEstabelecimentosHa2017 || 0), 0);
      const pop = basis.reduce((acc, u) => acc + (u.populacao2022 || 0), 0);
      const pam23 = basis.reduce((acc, u) => acc + (u.areaColhidaHa2023 || 0), 0);

      this.biomes.push({
        id: `bio-${idx + 1}`,
        codigoIbge: `BIO-${idx + 1}`,
        nome: bName,
        nivel: 'bioma',
        regiao: `${matchingUfs.length} UFs com ocorrência`,
        biomaPredominante: bName,
        biomas: [bName],
        areaTerritorialKm2: Number(areaKm2.toFixed(1)),
        areaTerritorialHa: areaHa,
        areaGeodesicaHa: null,
        estabelecimentosAgro2017: estab,
        areaEstabelecimentosHa2017: agroHa,
        populacao2022: pop,
        areaColhidaHa2023: pam23,
        taxaOcupacaoAgroPct: areaHa > 0 ? Number(((agroHa / areaHa) * 100).toFixed(2)) : null,
        areaMediaEstabelecimentoHa: estab > 0 ? Number((agroHa / estab).toFixed(2)) : null,
        densidadeDemograficaHabKm2: areaKm2 > 0 ? Number((pop / areaKm2).toFixed(2)) : null,
        bbox: null,
        centroid: null,
        isPilotTerritory: bName === 'Mata Atlântica',
        dataStatus: 'Dado derivado',
      });
    });

    // Strictly isolated synthetic pilot demonstration features
    this.demoProperties = buildSyntheticDemoProperties(this.rjMunicipalities);
  }

  getAllTerritories(): TerritoryRecord[] {
    return [...this.regions, ...this.ufs, ...this.rjMunicipalities, ...this.biomes];
  }

  getTerritoryById(id: string): TerritoryRecord | undefined {
    return this.getAllTerritories().find((t) => t.id === id || t.codigoIbge === id);
  }

  getIndicators(scope: 'BR' | 'RJ' = 'RJ'): IndicatorItem[] {
    const isBr = scope === 'BR';
    const list = isBr ? this.ufs : this.rjMunicipalities;
    const scopeLabel = isBr ? 'Brasil (27 UFs)' : 'Estado do Rio de Janeiro (92 municípios — Piloto)';

    const totalAreaKm2 = list.reduce((a, t) => a + (t.areaTerritorialKm2 || 0), 0);
    const totalAreaHa = totalAreaKm2 * 100;
    const totalEstab = list.reduce((a, t) => a + (t.estabelecimentosAgro2017 || 0), 0);
    const totalAgroHa = list.reduce((a, t) => a + (t.areaEstabelecimentosHa2017 || 0), 0);
    const totalPop = list.reduce((a, t) => a + (t.populacao2022 || 0), 0);
    const totalPam23 = list.reduce((a, t) => a + (t.areaColhidaHa2023 || 0), 0);
    const ocupacaoPct = totalAreaHa > 0 ? (totalAgroHa / totalAreaHa) * 100 : 0;

    const ibgeAgroProv: Provenance = {
      institution: 'IBGE — Censo Agropecuário 2017 (API Agregados v3)',
      dataset: 'Agregado 6878 — Estabelecimentos agropecuários e área total',
      referenceDate: '2017',
      retrievedAt: SNAPSHOT_DATE,
      version: 'Censo Agropecuário 2017 (resultados definitivos)',
      license: 'Dados Abertos Gov.br / IBGE',
      methodology: 'Soma agregada por unidade territorial oficial (código IBGE). Estabelecimento agropecuário segue definição estatística do IBGE, distinta do imóvel rural do SICAR.',
      transformations: ['Normalização por código IBGE', 'Conversão e formatação PT-BR'],
      limitations: [
        'Não substitui a contagem oficial de imóveis inscritos no SICAR/CAR.',
        'Referência censitária de 2017 (último Censo Agropecuário disponível).',
      ],
      status: 'Dado oficial',
      officialUrl: 'https://servicodados.ibge.gov.br/api/v3/agregados/6878',
    };

    const sicarUnavailableProv: Provenance = {
      institution: 'SICAR / MGI / Serviço Florestal Brasileiro',
      dataset: 'Base pública de perímetros declarados no CAR (Imóveis, RL, APP, Vegetação Nativa)',
      referenceDate: 'Indisponível via API pública direta',
      retrievedAt: SNAPSHOT_DATE,
      version: 'Dependente de importação manual ou credenciais Conecta gov.br',
      license: 'Dados Públicos (Lei nº 12.651/2012)',
      methodology: 'Requer download oficial com verificação humana (CAPTCHA) em car.gov.br ou credenciamento institucional no Conecta gov.br.',
      transformations: ['Nenhuma — sem estimativa fictícia'],
      limitations: [
        'A Terra CAR não exibe números fictícios como oficiais do SICAR.',
        'Utilize o importador oficial GeoJSON/CSV no módulo Dados ou ative explicitamente o Modo Demonstrativo no Atlas/Consulta.',
      ],
      status: 'Dado indisponível',
      officialUrl: 'https://www.car.gov.br/',
    };

    return [
      {
        id: `${scope.toLowerCase()}-estabelecimentos-agro`,
        title: 'Estabelecimentos agropecuários (Censo Agro IBGE)',
        shortTitle: 'Estabelecimentos Agro',
        description: `Total oficial de estabelecimentos agropecuários recenseados em ${scopeLabel}.`,
        value: totalEstab,
        formattedValue: formatPtBrNumber(totalEstab, 0),
        unit: 'estabelecimentos',
        scope,
        universe: scopeLabel,
        denominator: null,
        provenance: ibgeAgroProv,
      },
      {
        id: `${scope.toLowerCase()}-area-agro`,
        title: 'Área dos estabelecimentos agropecuários',
        shortTitle: 'Área Agropecuária',
        description: `Área total dos estabelecimentos agropecuários declarados no Censo Agropecuário 2017 em ${scopeLabel}.`,
        value: totalAgroHa,
        formattedValue: `${formatPtBrNumber(totalAgroHa, 0)} ha`,
        unit: 'hectares',
        scope,
        universe: scopeLabel,
        denominator: null,
        provenance: ibgeAgroProv,
      },
      {
        id: `${scope.toLowerCase()}-area-territorial`,
        title: 'Área territorial oficial (IBGE)',
        shortTitle: 'Área Territorial',
        description: `Extensão geográfica oficial das unidades territoriais em ${scopeLabel} (Agregado 1301).`,
        value: Number(totalAreaHa.toFixed(0)),
        formattedValue: `${formatPtBrNumber(totalAreaHa, 0)} ha`,
        unit: 'hectares',
        scope,
        universe: scopeLabel,
        denominator: null,
        provenance: {
          institution: 'IBGE — Divisão Territorial Brasileira (Agregado 1301)',
          dataset: 'Área total das unidades territoriais (Var 615 convertida de km² para ha)',
          referenceDate: '2010 / Malha Territorial IBGE',
          retrievedAt: SNAPSHOT_DATE,
          version: 'API Agregados v3',
          license: 'Dados Abertos Gov.br / IBGE',
          methodology: 'Área oficial em km² multiplicada por 100 para expressão em hectares (1 km² = 100 ha).',
          transformations: ['Conversão km² → ha (×100)'],
          limitations: ['Área administrativa total; inclui áreas urbanas, corpos d’água e unidades de conservação.'],
          status: 'Dado oficial',
          officialUrl: 'https://servicodados.ibge.gov.br/api/v3/agregados/1301',
        },
      },
      {
        id: `${scope.toLowerCase()}-taxa-ocupacao-agro`,
        title: 'Proporção de área agropecuária sobre território',
        shortTitle: 'Ocupação Agropecuária',
        description: `Razão derivada entre a área dos estabelecimentos agropecuários (2017) e a área territorial oficial em ${scopeLabel}.`,
        value: Number(ocupacaoPct.toFixed(2)),
        formattedValue: `${formatPtBrNumber(ocupacaoPct, 1)}%`,
        unit: '%',
        scope,
        universe: scopeLabel,
        denominator: 'Área territorial oficial total (ha)',
        provenance: {
          institution: 'Terra CAR (derivado de IBGE 6878 ÷ IBGE 1301)',
          dataset: 'Indicador derivado de ocupação agropecuária territorial',
          referenceDate: '2017 / 2010',
          retrievedAt: SNAPSHOT_DATE,
          version: 'v1.0',
          license: 'Apache 2.0 (cálculo) / Dados Abertos IBGE (insumos)',
          methodology: '(Área total dos estabelecimentos agropecuários em ha / Área territorial oficial em ha) × 100.',
          transformations: ['Agregação territorial', 'Razão percentual'],
          limitations: ['Não representa área deduplicada de perímetros do CAR; refere-se à malha censitária agropecuária.'],
          status: 'Dado derivado',
          officialUrl: 'https://servicodados.ibge.gov.br/api/v3/agregados/6878',
        },
      },
      {
        id: `${scope.toLowerCase()}-area-colhida-2023`,
        title: 'Área colhida de lavouras (PAM 2023)',
        shortTitle: 'Área Colhida 2023',
        description: `Área colhida consolidada de lavouras temporárias e permanentes em ${scopeLabel} (IBGE PAM 2023).`,
        value: totalPam23,
        formattedValue: `${formatPtBrNumber(totalPam23, 0)} ha`,
        unit: 'hectares',
        scope,
        universe: scopeLabel,
        denominator: null,
        provenance: {
          institution: 'IBGE — Produção Agrícola Municipal (PAM)',
          dataset: 'Agregado 5457 — Área colhida (Variável 216)',
          referenceDate: '2023',
          retrievedAt: SNAPSHOT_DATE,
          version: 'PAM 2023',
          license: 'Dados Abertos Gov.br / IBGE',
          methodology: 'Levantamento anual oficial da área colhida por município e UF.',
          transformations: ['Agregação por recorte selecionado'],
          limitations: ['Contabiliza apenas culturas agrícolas monitoradas pela PAM; não inclui pastagens ou florestas nativas.'],
          status: 'Dado oficial',
          officialUrl: 'https://servicodados.ibge.gov.br/api/v3/agregados/5457',
        },
      },
      {
        id: `${scope.toLowerCase()}-populacao-2022`,
        title: 'População residente (Censo 2022)',
        shortTitle: 'População 2022',
        description: `População residente oficial segundo o Censo Demográfico 2022 em ${scopeLabel}.`,
        value: totalPop,
        formattedValue: formatPtBrNumber(totalPop, 0),
        unit: 'habitantes',
        scope,
        universe: scopeLabel,
        denominator: null,
        provenance: {
          institution: 'IBGE — Censo Demográfico 2022',
          dataset: 'Agregado 4714 — População residente (Variável 93)',
          referenceDate: '2022',
          retrievedAt: SNAPSHOT_DATE,
          version: 'Censo 2022',
          license: 'Dados Abertos Gov.br / IBGE',
          methodology: 'Contagem oficial do Censo Demográfico 2022 por código IBGE.',
          transformations: ['Soma por recorte territorial'],
          limitations: ['População total (urbana e rural agregadas).'],
          status: 'Dado oficial',
          officialUrl: 'https://servicodados.ibge.gov.br/api/v3/agregados/4714',
        },
      },
      {
        id: `${scope.toLowerCase()}-sicar-imoveis-rl-app`,
        title: 'Imóveis, Reserva Legal e APP declarados no SICAR',
        shortTitle: 'SICAR (RL / APP)',
        description:
          'Indicadores cadastrais oficiais do SICAR exigem importação do arquivo oficial baixado em car.gov.br ou credenciamento Conecta gov.br.',
        value: this.importedSicarRecords.length > 0 ? this.importedSicarRecords.length : null,
        formattedValue:
          this.importedSicarRecords.length > 0
            ? `${formatPtBrNumber(this.importedSicarRecords.length, 0)} importados`
            : 'Importação / Credencial pendente',
        unit: 'registros',
        scope,
        universe: 'Base SICAR oficial',
        denominator: null,
        provenance: sicarUnavailableProv,
      },
    ];
  }

  getTimeSeries(territoryId = 'uf-33'): TimeSeriesDataset[] {
    const years = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023];
    let territoryName = 'Estado do Rio de Janeiro (RJ)';
    let rawYearly: Record<number, number | null> = {};

    if (territoryId === 'BR') {
      territoryName = 'Brasil (soma das 27 UFs)';
      for (const y of years) {
        let sum = 0;
        let hasAny = false;
        for (const rec of this.ufPamSeries.values()) {
          const val = rec[y];
          if (val !== null && val !== undefined) {
            sum += val;
            hasAny = true;
          }
        }
        rawYearly[y] = hasAny ? sum : null;
      }
    } else if (territoryId.startsWith('uf-')) {
      const code = territoryId.replace('uf-', '');
      const uf = this.ufs.find((u) => u.codigoIbge === code);
      territoryName = uf ? `${uf.nome} (${uf.sigla})` : `UF ${code}`;
      rawYearly = this.ufPamSeries.get(code) || {};
    } else if (territoryId.startsWith('mun-')) {
      const code = territoryId.replace('mun-', '');
      const mun = this.rjMunicipalities.find((m) => m.codigoIbge === code);
      territoryName = mun ? `${mun.nome} (RJ)` : `Município ${code}`;
      rawYearly = this.rjPamSeries.get(code) || {};
    } else {
      rawYearly = this.ufPamSeries.get('33') || {};
    }

    const points: TimeSeriesPoint[] = years.map((year, idx) => {
      const val = rawYearly[year] ?? null;
      const prev = idx > 0 ? rawYearly[years[idx - 1]] ?? null : null;
      const absChange = val !== null && prev !== null ? Number((val - prev).toFixed(1)) : null;
      const pctChange =
        absChange !== null && prev && prev > 0 ? Number(((absChange / prev) * 100).toFixed(2)) : null;
      return {
        year,
        value: val,
        absoluteChange: absChange,
        percentChange: pctChange,
      };
    });

    const firstValid = points.find((p) => p.value !== null && p.value > 0)?.value ?? null;
    const baseIndexPoints: TimeSeriesPoint[] = points.map((p, idx) => {
      const indexed =
        p.value !== null && firstValid ? Number(((p.value / firstValid) * 100).toFixed(2)) : null;
      const prevIndexed =
        idx > 0 && points[idx - 1].value !== null && firstValid
          ? Number((((points[idx - 1].value as number) / firstValid) * 100).toFixed(2))
          : null;
      return {
        year: p.year,
        value: indexed,
        absoluteChange:
          indexed !== null && prevIndexed !== null ? Number((indexed - prevIndexed).toFixed(2)) : null,
        percentChange: p.percentChange,
      };
    });

    return [
      {
        id: `pam-area-${territoryId}`,
        category: 'evolucao_uso_solo_agro',
        title: 'Evolução da Área Colhida Agrícola (2015–2023)',
        description:
          'Série histórica oficial da Produção Agrícola Municipal (IBGE PAM) em hectares. Não representa desmatamento nem expansão cadastral do CAR.',
        territoryId,
        territoryName,
        unit: 'hectares',
        available: points.some((p) => p.value !== null),
        points,
        provenance: {
          institution: 'IBGE — Produção Agrícola Municipal (PAM)',
          dataset: 'Agregado 5457 — Variável 216 (Área colhida)',
          referenceDate: '2015–2023',
          retrievedAt: SNAPSHOT_DATE,
          version: 'Série oficial 2015–2023',
          license: 'Dados Abertos Gov.br / IBGE',
          methodology: 'Valores anuais consolidados pelo IBGE para lavouras temporárias e permanentes.',
          transformations: ['Cálculo de variação absoluta (ha) e percentual ano a ano'],
          limitations: [
            'Alterações em área colhida refletem dinâmica agrícola e safras, não mudanças na cobertura florestal nativa.',
          ],
          status: 'Dado oficial',
          officialUrl: 'https://servicodados.ibge.gov.br/api/v3/agregados/5457',
        },
      },
      {
        id: `pam-index-${territoryId}`,
        category: 'evolucao_indicadores_derivados',
        title: 'Índice Base 100 da Dinâmica Agrícola (2015 = 100)',
        description:
          'Indicador derivado normalizado sobre o primeiro ano válido da série oficial IBGE PAM para comparação entre escalas territoriais.',
        territoryId,
        territoryName,
        unit: 'índice (base 100)',
        available: baseIndexPoints.some((p) => p.value !== null),
        points: baseIndexPoints,
        provenance: {
          institution: 'Terra CAR (derivado de IBGE PAM 5457)',
          dataset: 'Índice de variação relativa base 100',
          referenceDate: '2015–2023',
          retrievedAt: SNAPSHOT_DATE,
          version: 'v1.0',
          license: 'Apache 2.0 / Dados Abertos IBGE',
          methodology: '(Valor do ano t ÷ Valor do primeiro ano válido) × 100.',
          transformations: ['Normalização base 100'],
          limitations: ['Sensível a municípios com área agrícola muito pequena no ano-base.'],
          status: 'Dado derivado',
          officialUrl: 'https://servicodados.ibge.gov.br/api/v3/agregados/5457',
        },
      },
      {
        id: `sicar-cadastral-${territoryId}`,
        category: 'evolucao_cadastral',
        title: 'Evolução Histórica de Inscrições e Retificações no SICAR',
        description:
          'Série temporal de inscrições, retificações e transições de status cadastral no SICAR.',
        territoryId,
        territoryName,
        unit: 'imóveis',
        available: false,
        unavailabilityReason:
          'Série histórica mensal/anual de inscrições do SICAR não está disponível via API pública aberta sem credenciamento Conecta gov.br ou snapshots históricos oficiais importados. Conforme a política de transparência, a Terra CAR não reconstrói artificialmente eventos cadastrais inexistentes.',
        points: [],
        provenance: {
          institution: 'SICAR / MGI / Serviço Florestal Brasileiro',
          dataset: 'Histórico de inscrições e análises do CAR',
          referenceDate: 'Indisponível nesta instância',
          retrievedAt: SNAPSHOT_DATE,
          version: 'Pendente de integração institucional',
          license: 'Uso institucional / Dados Públicos',
          methodology: 'Requer snapshots versionados ou acesso autorizado à API Conecta gov.br.',
          transformations: [],
          limitations: [
            'Não é tecnicamente válido inferir evolução de uso do solo a partir de variações no número de cadastros.',
          ],
          status: 'Dado indisponível',
          officialUrl: 'https://www.gov.br/conecta/catalogo/apis/sicar-imovel',
        },
      },
      {
        id: `bases-ref-${territoryId}`,
        category: 'evolucao_bases_referencia',
        title: 'Versionamento das Bases Cartográficas de Referência',
        description:
          'Registro auditável das versões oficiais de malha territorial (IBGE), Coleções MapBiomas e alertas PRODES/DETER utilizadas pela plataforma.',
        territoryId,
        territoryName,
        unit: 'versão',
        available: true,
        points: [
          {year: 2017, value: 1, absoluteChange: null, percentChange: null},
          {year: 2022, value: 2, absoluteChange: 1, percentChange: 100},
          {year: 2023, value: 3, absoluteChange: 1, percentChange: 50},
        ],
        provenance: {
          institution: 'Terra CAR — Registro de Metadados e Proveniência',
          dataset: 'Linha do tempo de marcos censitários e séries oficiais integradas (Censo Agro 2017, Censo 2022, PAM 2023)',
          referenceDate: '2017–2023',
          retrievedAt: SNAPSHOT_DATE,
          version: 'v1.0',
          license: 'Apache 2.0',
          methodology: 'Registro determinístico das versões efetivamente ingeridas no repositório oficial da instância.',
          transformations: [],
          limitations: ['Reflete apenas bases efetivamente verificadas nesta instância.'],
          status: 'Dado histórico',
          officialUrl: 'https://servicodados.ibge.gov.br/',
        },
      },
    ];
  }

  importOfficialSicarGeoJson(rawGeoJson: unknown, sourceFileName: string): {
    importedCount: number;
    strippedPiiFields: string[];
    totalGeodesicHa: number;
  } {
    const fc = rawGeoJson as {type?: string; features?: Array<{properties?: Record<string, unknown>; geometry?: unknown}>};
    if (!fc || fc.type !== 'FeatureCollection' || !Array.isArray(fc.features)) {
      throw new Error('O arquivo enviado deve ser um GeoJSON FeatureCollection válido.');
    }
    if (fc.features.length > 500) {
      throw new Error('Limite de segurança do protótipo: máximo de 500 feições por importação manual.');
    }

    const piiPattern = /(cpf|cnpj|titular|proprietario|nome_prop|email|telefone|rg)/i;
    const strippedSet = new Set<string>();
    let totalHa = 0;
    const now = new Date().toISOString();

    for (let i = 0; i < fc.features.length; i++) {
      const f = fc.features[i];
      const props = f.properties || {};
      for (const k of Object.keys(props)) {
        if (piiPattern.test(k)) {
          strippedSet.add(k);
        }
      }

      let geodesicHa: number | null = null;
      if (f.geometry) {
        try {
          geodesicHa = Number(
            (turf.area(f as unknown as turf.AllGeoJSON) / 10_000).toFixed(2)
          );
          totalHa += geodesicHa;
        } catch {
          geodesicHa = null;
        }
      }

      const areaRaw = props.num_area ?? props.AREA_HA ?? props.area_ha ?? props.areaDeclaradaHa;
      const parsedArea = areaRaw !== undefined ? Number(areaRaw) : null;

      this.importedSicarRecords.push({
        id: `imp-${Date.now()}-${i}`,
        codigoImovel: String(
          props.cod_imovel ?? props.COD_IMOVEL ?? props.codigo ?? `CAR-IMP-${i + 1}`
        ).slice(0, 80),
        municipio: String(props.municipio ?? props.NOM_MUNICI ?? props.nom_munici ?? 'Não informado').slice(0, 80),
        uf: String(props.uf ?? props.COD_ESTADO ?? props.cod_estado ?? 'RJ').slice(0, 4),
        areaDeclaradaHa: parsedArea !== null && Number.isFinite(parsedArea) ? parsedArea : null,
        areaGeodesicaHa: geodesicHa,
        situacao: String(props.ind_status ?? props.SITUACAO ?? props.situacao ?? 'Importado').slice(0, 40),
        tipo: String(props.ind_tipo ?? props.TIPO_IMOVEL ?? props.tipo ?? 'IRU').slice(0, 20),
        sourceFileName: sourceFileName.slice(0, 120),
        importedAt: now,
        geometry: f.geometry,
      });
    }

    // Keep bounded in memory
    if (this.importedSicarRecords.length > 1000) {
      this.importedSicarRecords.splice(0, this.importedSicarRecords.length - 1000);
    }

    return {
      importedCount: fc.features.length,
      strippedPiiFields: Array.from(strippedSet),
      totalGeodesicHa: Number(totalHa.toFixed(2)),
    };
  }
}

export const officialRepo = new OfficialDataRepository();
