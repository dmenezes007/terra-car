import crypto from 'crypto';
import {Router, type Request, type Response} from 'express';
import {z} from 'zod';
import {apiCache} from '../cache/memoryCache.ts';
import {getConnectorById, listConnectors, verifyConnectorLive} from '../connectors/registry.ts';
import type {ExportJob} from '../domain/types.ts';
import {observability} from '../observability/logger.ts';
import {officialRepo} from '../repositories/officialDataRepository.ts';
import {getLastBenchmark, runPerformanceBenchmark} from '../services/benchmarkService.ts';
import {KNOWLEDGE_ARTICLES, NARRATIVE_STORIES, searchKnowledge} from '../services/knowledgeAndNarratives.ts';
import {OPENAPI_SPEC} from './openapi.ts';

export const apiRouter = Router();

const exportStore = new Map<string, ExportJob>();

function cleanupExpiredExports() {
  const now = Date.now();
  for (const [id, job] of exportStore.entries()) {
    if (new Date(job.expiresAt).getTime() < now) {
      exportStore.delete(id);
    }
  }
}

function sendCachedJson(req: Request, res: Response, cacheKey: string, ttlSeconds: number, producer: () => unknown) {
  const cached = apiCache.get<unknown>(cacheKey);
  if (cached) {
    res.setHeader('ETag', cached.etag);
    res.setHeader('Cache-Control', `public, max-age=${ttlSeconds}`);
    res.setHeader('X-Terra-Cache', 'HIT');
    if (req.headers['if-none-match'] === cached.etag) {
      res.status(304).end();
      return;
    }
    res.json(cached.value);
    return;
  }

  const data = producer();
  const etag = apiCache.set(cacheKey, data, ttlSeconds);
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', `public, max-age=${ttlSeconds}`);
  res.setHeader('X-Terra-Cache', 'MISS');
  res.json(data);
}

// Datasets catalog with real data dictionary
const DATASETS_CATALOG = [
  {
    id: 'ibge-rj-municipios-piloto',
    title: 'Território-Piloto RJ — Malha Municipal e Indicadores Oficiais (IBGE)',
    institution: 'IBGE',
    status: 'Dado oficial',
    coverage: 'Estado do Rio de Janeiro (92 municípios)',
    referenceDate: '2010–2023 (Censo Agro 2017, Censo 2022, PAM 2015–2023)',
    format: ['JSON', 'GeoJSON (EPSG:4326)', 'CSV'],
    license: 'Dados Abertos Gov.br / IBGE',
    recordCount: officialRepo.rjMunicipalities.length,
    updateFrequency: 'Anual / Decenal (conforme pesquisa IBGE)',
    attributes: [
      {field: 'codigoIbge', type: 'string', unit: 'código', description: 'Código oficial IBGE de 7 dígitos'},
      {field: 'nome', type: 'string', unit: 'texto', description: 'Nome oficial do município'},
      {field: 'biomaPredominante', type: 'string', unit: 'classe', description: 'Bioma predominante segundo IBGE'},
      {field: 'areaTerritorialHa', type: 'number', unit: 'hectares', description: 'Área territorial oficial convertida de km² (IBGE 1301)'},
      {field: 'areaGeodesicaHa', type: 'number', unit: 'hectares', description: 'Área geodésica elipsoidal WGS84 calculada via Turf.js'},
      {field: 'estabelecimentosAgro2017', type: 'integer', unit: 'unidades', description: 'Número de estabelecimentos agropecuários (Censo Agro 2017)'},
      {field: 'areaEstabelecimentosHa2017', type: 'number', unit: 'hectares', description: 'Área total dos estabelecimentos agropecuários (Censo Agro 2017)'},
      {field: 'taxaOcupacaoAgroPct', type: 'number', unit: '%', description: 'Indicador derivado: área agropecuária ÷ área territorial'},
      {field: 'areaColhidaHa2023', type: 'number', unit: 'hectares', description: 'Área colhida de lavouras (IBGE PAM 2023)'},
      {field: 'populacao2022', type: 'integer', unit: 'habitantes', description: 'População residente (Censo Demográfico 2022)'},
    ],
  },
  {
    id: 'ibge-br-ufs',
    title: 'Brasil por Unidade da Federação — Malha e Estatísticas Oficiais (IBGE)',
    institution: 'IBGE',
    status: 'Dado oficial',
    coverage: 'Brasil (27 UFs e 5 Regiões)',
    referenceDate: '2010–2023',
    format: ['JSON', 'GeoJSON (EPSG:4326)', 'CSV'],
    license: 'Dados Abertos Gov.br / IBGE',
    recordCount: officialRepo.ufs.length,
    updateFrequency: 'Anual / Decenal',
    attributes: [
      {field: 'codigoIbge', type: 'string', unit: 'código', description: 'Código oficial IBGE da UF (2 dígitos)'},
      {field: 'sigla', type: 'string', unit: 'sigla', description: 'Sigla da UF'},
      {field: 'regiao', type: 'string', unit: 'texto', description: 'Grande Região brasileira'},
      {field: 'biomas', type: 'string[]', unit: 'classes', description: 'Biomas com ocorrência na UF'},
      {field: 'areaTerritorialHa', type: 'number', unit: 'hectares', description: 'Área oficial da UF em hectares'},
      {field: 'estabelecimentosAgro2017', type: 'integer', unit: 'unidades', description: 'Estabelecimentos agropecuários (IBGE 2017)'},
      {field: 'areaEstabelecimentosHa2017', type: 'number', unit: 'hectares', description: 'Área de estabelecimentos agropecuários (IBGE 2017)'},
    ],
  },
  {
    id: 'ibge-pam-series-2015-2023',
    title: 'Série Histórica Agrícola Municipal e Estadual (IBGE PAM 2015–2023)',
    institution: 'IBGE — SIDRA',
    status: 'Dado oficial',
    coverage: '27 UFs e 92 municípios do Rio de Janeiro',
    referenceDate: '2015–2023',
    format: ['JSON', 'CSV'],
    license: 'Dados Abertos Gov.br / IBGE',
    recordCount: 9,
    updateFrequency: 'Anual',
    attributes: [
      {field: 'year', type: 'integer', unit: 'ano', description: 'Ano de referência da safra (2015 a 2023)'},
      {field: 'value', type: 'number', unit: 'hectares', description: 'Área colhida total (Variável 216)'},
      {field: 'absoluteChange', type: 'number', unit: 'hectares', description: 'Variação absoluta em relação ao ano anterior'},
      {field: 'percentChange', type: 'number', unit: '%', description: 'Variação percentual em relação ao ano anterior'},
    ],
  },
  {
    id: 'sicar-perimetros-importacao',
    title: 'SICAR / CAR — Base Pública de Imóveis e Temas Ambientais (Importação Oficial)',
    institution: 'MGI / Serviço Florestal Brasileiro (SICAR)',
    status: 'Dado indisponível',
    coverage: 'Sob demanda via arquivo oficial baixado em car.gov.br ou futura API Conecta gov.br',
    referenceDate: 'Conforme arquivo importado',
    format: ['GeoJSON', 'CSV'],
    license: 'Dados Públicos (Lei nº 12.651/2012)',
    recordCount: 0,
    updateFrequency: 'Sob demanda / Contínua após credenciamento Conecta gov.br',
    attributes: [
      {field: 'codigoImovel', type: 'string', unit: 'código CAR', description: 'Identificador público do imóvel no SICAR (sem dados pessoais)'},
      {field: 'municipio', type: 'string', unit: 'texto', description: 'Município de localização'},
      {field: 'areaDeclaradaHa', type: 'number', unit: 'hectares', description: 'Área declarada do perímetro'},
      {field: 'areaGeodesicaHa', type: 'number', unit: 'hectares', description: 'Área geodésica recalculada pela Terra CAR'},
      {field: 'situacao', type: 'string', unit: 'classe', description: 'Situação cadastral pública'},
    ],
  },
  {
    id: 'demo-imoveis-rj-sintetico',
    title: 'Amostra Demonstrativa de Polígonos Rurais — Piloto RJ (Sintético)',
    institution: 'Terra CAR (Amostra Sintética de Demonstração)',
    status: 'Dado de demonstração',
    coverage: '5 municípios do RJ (Petrópolis, Nova Friburgo, Campos, Teresópolis, Resende)',
    referenceDate: 'Amostra sintética — NÃO representa imóveis reais do SICAR',
    format: ['GeoJSON', 'JSON', 'CSV'],
    license: 'Apache 2.0 (uso demonstrativo e testes)',
    recordCount: officialRepo.demoProperties.length,
    updateFrequency: 'Estática para demonstração de interface e filtros',
    attributes: [
      {field: 'codigoDemo', type: 'string', unit: 'id demo', description: 'Identificador sintético prefixado com DEMO-RJ'},
      {field: 'tipoImovel', type: 'enum', unit: 'IRU|AST|PCT', description: 'Tipo simulado de imóvel rural'},
      {field: 'faixaModulosFiscais', type: 'string', unit: 'faixa MF', description: 'Faixa simulada de módulos fiscais'},
      {field: 'reservaLegalDeclaradaHa', type: 'number', unit: 'hectares', description: 'Área demonstrativa de Reserva Legal'},
      {field: 'appDeclaradaHa', type: 'number', unit: 'hectares', description: 'Área demonstrativa de APP'},
    ],
  },
];

// 1. Health & Readiness
apiRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'terra-car-nucleo',
    mode: 'prototipo-funcional',
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get('/readiness', (_req, res) => {
  res.json({
    ready: true,
    mode: 'prototipo-funcional',
    pilotTerritory: 'Estado do Rio de Janeiro (UF 33 — 92 municípios)',
    officialSnapshotsLoaded: {
      ufs: officialRepo.ufs.length,
      rjMunicipalities: officialRepo.rjMunicipalities.length,
      brUfPolygons: officialRepo.brUfGeoJson.features.length,
      rjMunPolygons: officialRepo.rjMunGeoJson.features.length,
    },
    productionServicesProvisioned: {
      postgis: false,
      duckdbGeoparquet: false,
      martinTileServer: false,
      conectaSicarCredentials: Boolean(process.env.CONECTA_SICAR_CLIENT_ID),
    },
  });
});

// 2. Sources Registry & Live Allowlisted Verification
apiRouter.get('/sources', (_req, res) => {
  res.json({
    items: listConnectors(),
    summary: {
      total: listConnectors().length,
      verifiedAndFunctional: listConnectors().filter((c) => c.status === 'Verificada e funcional').length,
      withLimitations: listConnectors().filter((c) => c.status === 'Funcional com limitações').length,
      manualImportRequired: listConnectors().filter((c) => c.status === 'Dependente de importação manual').length,
      credentialsRequired: listConnectors().filter((c) => c.status === 'Dependente de credenciais').length,
    },
  });
});

apiRouter.post('/sources/:id/verify', async (req, res) => {
  const id = String(req.params.id || '');
  if (!getConnectorById(id)) {
    res.status(404).json({error: {code: 'SOURCE_NOT_FOUND', message: 'Conector não encontrado.'}});
    return;
  }
  try {
    const result = await verifyConnectorLive(id);
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: {
        code: 'VERIFICATION_FAILED',
        message: err instanceof Error ? err.message : 'Erro ao verificar conector.',
      },
    });
  }
});

// 3. Datasets Catalog
apiRouter.get('/datasets', (_req, res) => {
  const dynamicCatalog = DATASETS_CATALOG.map((ds) =>
    ds.id === 'sicar-perimetros-importacao'
      ? {
          ...ds,
          recordCount: officialRepo.importedSicarRecords.length,
          status: officialRepo.importedSicarRecords.length > 0 ? 'Dado oficial' : 'Dado indisponível',
        }
      : ds
  );
  res.json({items: dynamicCatalog, total: dynamicCatalog.length});
});

apiRouter.get('/datasets/:id', (req, res) => {
  const ds = DATASETS_CATALOG.find((d) => d.id === req.params.id);
  if (!ds) {
    res.status(404).json({error: {code: 'DATASET_NOT_FOUND', message: 'Conjunto de dados não encontrado.'}});
    return;
  }
  res.json(ds);
});

// 4. Territories
const territoriesQuerySchema = z.object({
  nivel: z.enum(['regiao', 'uf', 'municipio', 'bioma']).optional(),
  regiao: z.string().max(60).optional(),
  uf: z.string().max(10).optional(),
  bioma: z.string().max(60).optional(),
  q: z.string().max(100).optional(),
  sortBy: z.enum(['nome', 'areaTerritorialHa', 'estabelecimentosAgro2017', 'taxaOcupacaoAgroPct', 'populacao2022']).optional(),
  sortDir: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

apiRouter.get('/territories', (req, res) => {
  const parsed = territoriesQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({error: {code: 'INVALID_PARAMS', message: 'Parâmetros inválidos.', details: parsed.error.flatten()}});
    return;
  }

  const p = parsed.data;
  const cacheKey = `territories:${JSON.stringify(p)}`;
  sendCachedJson(req, res, cacheKey, 300, () => {
    let items = officialRepo.getAllTerritories();
    if (p.nivel) items = items.filter((t) => t.nivel === p.nivel);
    if (p.regiao) items = items.filter((t) => t.regiao.toLowerCase() === p.regiao!.toLowerCase());
    if (p.uf) items = items.filter((t) => t.ufSigla?.toLowerCase() === p.uf!.toLowerCase() || t.ufCodigo === p.uf);
    if (p.bioma) {
      items = items.filter((t) =>
        t.biomas.some((b) => b.toLowerCase().includes(p.bioma!.toLowerCase()))
      );
    }
    if (p.q && p.q.trim()) {
      const needle = p.q.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      items = items.filter((t) => {
        const hay = `${t.nome} ${t.codigoIbge} ${t.ufSigla || ''} ${t.regiao} ${t.biomaPredominante}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        return hay.includes(needle);
      });
    }

    const sortBy = p.sortBy || 'nome';
    const dir = p.sortDir === 'desc' ? -1 : 1;
    items = [...items].sort((a, b) => {
      if (sortBy === 'nome') return a.nome.localeCompare(b.nome, 'pt-BR') * dir;
      const va = (a[sortBy] as number | null) ?? -1;
      const vb = (b[sortBy] as number | null) ?? -1;
      return (va - vb) * dir;
    });

    const total = items.length;
    const start = (p.page - 1) * p.pageSize;
    const paged = items.slice(start, start + p.pageSize);

    return {
      items: paged,
      pagination: {
        page: p.page,
        pageSize: p.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / p.pageSize)),
      },
      provenance: {
        institution: 'IBGE (Localidades, Malhas v3, Agregados 1301, 6878, 4714 e 5457)',
        referenceDate: '2010–2023',
        status: 'Dado oficial',
      },
    };
  });
});

apiRouter.get('/territories/:id', (req, res) => {
  const item = officialRepo.getTerritoryById(req.params.id);
  if (!item) {
    res.status(404).json({error: {code: 'TERRITORY_NOT_FOUND', message: 'Território não encontrado.'}});
    return;
  }
  const series = officialRepo.getTimeSeries(item.id);
  res.json({territory: item, timeSeries: series});
});

// 5. Indicators
apiRouter.get('/indicators', (req, res) => {
  const scope = req.query.scope === 'BR' ? 'BR' : 'RJ';
  sendCachedJson(req, res, `indicators:${scope}:${officialRepo.importedSicarRecords.length}`, 180, () => ({
    scope,
    items: officialRepo.getIndicators(scope),
  }));
});

apiRouter.get('/indicators/:id', (req, res) => {
  const all = [...officialRepo.getIndicators('RJ'), ...officialRepo.getIndicators('BR')];
  const found = all.find((i) => i.id === req.params.id);
  if (!found) {
    res.status(404).json({error: {code: 'INDICATOR_NOT_FOUND', message: 'Indicador não encontrado.'}});
    return;
  }
  res.json(found);
});

// 6. Time series
apiRouter.get('/timeseries', (req, res) => {
  const territoryId = typeof req.query.territoryId === 'string' && req.query.territoryId.length <= 32
    ? req.query.territoryId
    : 'uf-33';
  sendCachedJson(req, res, `timeseries:${territoryId}`, 300, () => ({
    territoryId,
    series: officialRepo.getTimeSeries(territoryId),
  }));
});

// 7. Layers catalog
apiRouter.get('/layers', (_req, res) => {
  res.json({
    items: [
      {
        id: 'rj-municipios',
        name: 'Municípios do Rio de Janeiro (Piloto Oficial IBGE)',
        type: 'vector-geojson',
        status: 'Dado oficial',
        source: 'IBGE Malhas Geográficas v3',
        featureCount: officialRepo.rjMunGeoJson.features.length,
        defaultVisible: true,
        colorScale: ['#DFE9D4', '#86C98C', '#00A83B', '#004D32'],
      },
      {
        id: 'br-ufs',
        name: 'Unidades da Federação do Brasil (Oficial IBGE)',
        type: 'vector-geojson',
        status: 'Dado oficial',
        source: 'IBGE Malhas Geográficas v3',
        featureCount: officialRepo.brUfGeoJson.features.length,
        defaultVisible: false,
        colorScale: ['#E7D3B2', '#86C98C', '#00A83B', '#004D32'],
      },
      {
        id: 'inpe-prodes-wms',
        name: 'INPE TerraBrasilis (Referência WMS Externa)',
        type: 'ogc-wms',
        status: 'Dado oficial',
        source: 'INPE TerraBrasilis',
        wmsUrl: 'https://terrabrasilis.dpi.inpe.br/geoserver/ows',
        defaultVisible: false,
        limitations: 'Serviço externo com latência variável; alertas DETER não configuram comprovação automática de infração.',
      },
      {
        id: 'demo-imoveis-rj',
        name: 'Polígonos Demonstrativos de Imóveis (Sintético — Opt-in)',
        type: 'vector-geojson',
        status: 'Dado de demonstração',
        source: 'Amostra Sintética Terra CAR (Petrópolis, Nova Friburgo, Campos, Teresópolis, Resende)',
        featureCount: officialRepo.demoProperties.length,
        defaultVisible: false,
        isSynthetic: true,
      },
      {
        id: 'sicar-importados',
        name: 'Perímetros SICAR Importados Manualmente',
        type: 'vector-geojson',
        status: officialRepo.importedSicarRecords.length > 0 ? 'Dado oficial' : 'Dado indisponível',
        source: 'Upload manual validado pelo usuário (arquivo oficial car.gov.br)',
        featureCount: officialRepo.importedSicarRecords.length,
        defaultVisible: officialRepo.importedSicarRecords.length > 0,
      },
    ],
  });
});

// 8. Features GeoJSON with BBOX filtering and attribute projection
apiRouter.get('/features', (req, res) => {
  const layer = typeof req.query.layer === 'string' ? req.query.layer : 'rj-municipios';
  const bboxParam = typeof req.query.bbox === 'string' ? req.query.bbox : '';
  const fieldsParam = typeof req.query.fields === 'string' ? req.query.fields : '';

  let bbox: [number, number, number, number] | null = null;
  if (bboxParam) {
    const parts = bboxParam.split(',').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
      res.status(400).json({error: {code: 'INVALID_BBOX', message: 'Formato bbox inválido. Use minLon,minLat,maxLon,maxLat.'}});
      return;
    }
    bbox = [parts[0], parts[1], parts[2], parts[3]];
  }

  const allowedFields = fieldsParam
    ? fieldsParam.split(',').map((s) => s.trim()).filter(Boolean)
    : null;

  let rawFeatures: Array<{type: 'Feature'; id?: string; properties: Record<string, unknown>; geometry: unknown}> = [];
  let provenanceStatus = 'Dado oficial';
  let sourceName = 'IBGE Malhas Geográficas v3';

  if (layer === 'rj-municipios') {
    rawFeatures = officialRepo.rjMunGeoJson.features as unknown as typeof rawFeatures;
  } else if (layer === 'br-ufs') {
    rawFeatures = officialRepo.brUfGeoJson.features as unknown as typeof rawFeatures;
  } else if (layer === 'demo-imoveis-rj') {
    rawFeatures = officialRepo.demoProperties as unknown as typeof rawFeatures;
    provenanceStatus = 'Dado de demonstração';
    sourceName = 'Terra CAR — Amostra Sintética Piloto RJ (NÃO OFICIAL)';
  } else if (layer === 'sicar-importados') {
    rawFeatures = officialRepo.importedSicarRecords
      .filter((r) => r.geometry)
      .map((r) => ({
        type: 'Feature' as const,
        id: r.id,
        properties: {
          codigoImovel: r.codigoImovel,
          municipio: r.municipio,
          uf: r.uf,
          areaDeclaradaHa: r.areaDeclaradaHa,
          areaGeodesicaHa: r.areaGeodesicaHa,
          situacao: r.situacao,
          tipo: r.tipo,
          sourceFileName: r.sourceFileName,
          dataStatus: 'Dado oficial',
        },
        geometry: r.geometry,
      }));
    sourceName = 'Importação Manual SICAR (GeoJSON Oficial)';
  } else {
    res.status(404).json({error: {code: 'LAYER_NOT_FOUND', message: 'Camada cartográfica desconhecida.'}});
    return;
  }

  let filtered = rawFeatures;
  if (bbox) {
    const [minLon, minLat, maxLon, maxLat] = bbox;
    filtered = rawFeatures.filter((f) => {
      const code = String(f.properties.codigoIbge || f.properties.codarea || '');
      const territory = officialRepo.getTerritoryById(code);
      if (territory?.centroid) {
        const [cx, cy] = territory.centroid;
        return cx >= minLon && cx <= maxLon && cy >= minLat && cy <= maxLat;
      }
      // For demo polygon check first coordinate
      const geom = f.geometry as {coordinates?: number[][][]};
      const pt = geom?.coordinates?.[0]?.[0];
      if (Array.isArray(pt) && pt.length >= 2) {
        return pt[0] >= minLon && pt[0] <= maxLon && pt[1] >= minLat && pt[1] <= maxLat;
      }
      return true;
    });
  }

  const projected = allowedFields
    ? filtered.map((f) => {
        const nextProps: Record<string, unknown> = {};
        for (const key of allowedFields) {
          if (key in f.properties) nextProps[key] = f.properties[key];
        }
        return {...f, properties: nextProps};
      })
    : filtered;

  res.setHeader('Cache-Control', 'public, max-age=180');
  res.json({
    type: 'FeatureCollection',
    metadata: {
      layer,
      crs: 'EPSG:4326',
      featureCount: projected.length,
      totalInLayer: rawFeatures.length,
      source: sourceName,
      status: provenanceStatus,
      bboxApplied: bbox,
    },
    features: projected,
  });
});

apiRouter.get('/features/:id', (req, res) => {
  const id = req.params.id;
  const mun = officialRepo.rjMunGeoJson.features.find(
    (f) => f.properties.id === id || f.properties.codigoIbge === id || f.properties.codarea === id
  );
  if (mun) {
    res.json(mun);
    return;
  }
  const uf = officialRepo.brUfGeoJson.features.find(
    (f) => f.properties.id === id || f.properties.codigoIbge === id || f.properties.codarea === id
  );
  if (uf) {
    res.json(uf);
    return;
  }
  const demo = officialRepo.demoProperties.find((d) => d.id === id || d.properties.codigoDemo === id);
  if (demo) {
    res.json(demo);
    return;
  }
  res.status(404).json({error: {code: 'FEATURE_NOT_FOUND', message: 'Feição geográfica não encontrada.'}});
});

// 9. Vector Tiles endpoint — honest explicit 501 in prototype mode
apiRouter.get('/tiles/:layer/:z/:x/:y', (req, res) => {
  res.status(501).json({
    error: {
      code: 'VECTOR_TILES_PRODUCTION_ONLY',
      message:
        'A entrega dinâmica de Mapbox Vector Tiles (MVT) em /tiles/{layer}/{z}/{x}/{y} requer servidor de tiles Martin/Tegola conectado ao PostgreSQL/PostGIS (Modalidade Produção Escalável). No Protótipo Funcional, utilize /api/v1/features com recorte bbox e projeção de campos.',
      requested: {
        layer: req.params.layer,
        z: req.params.z,
        x: req.params.x,
        y: req.params.y,
      },
      alternativeEndpoint: `/api/v1/features?layer=${encodeURIComponent(req.params.layer)}`,
    },
  });
});

// 10. Granular Query Engine (Consulta Inteligente)
const granularQuerySchema = z.object({
  dataset: z.enum(['rj-municipios', 'br-ufs', 'demo-imoveis-rj', 'sicar-importados']).default('rj-municipios'),
  combinator: z.enum(['AND', 'OR']).default('AND'),
  filters: z
    .object({
      regiao: z.string().max(50).optional(),
      uf: z.string().max(10).optional(),
      municipio: z.string().max(100).optional(),
      codigoIbge: z.string().max(12).optional(),
      bioma: z.string().max(50).optional(),
      tipoImovel: z.enum(['IRU', 'AST', 'PCT']).optional(),
      situacaoCadastral: z.enum(['Ativo', 'Pendente', 'Em análise']).optional(),
      faixaModulosFiscais: z.enum(['Até 4 MF', '4 a 15 MF', 'Acima de 15 MF']).optional(),
      areaMinHa: z.number().min(0).max(200_000_000).optional(),
      areaMaxHa: z.number().min(0).max(200_000_000).optional(),
      anoMin: z.number().int().min(2012).max(2026).optional(),
      anoMax: z.number().int().min(2012).max(2026).optional(),
      temaAmbiental: z.string().max(60).optional(),
    })
    .default({}),
  columns: z.array(z.string().max(40)).max(20).optional(),
  sortBy: z.string().max(40).optional(),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
});

function executeStructuredQuery(input: z.infer<typeof granularQuerySchema>) {
  const start = performance.now();
  let sourceRows: Array<Record<string, unknown>> = [];
  let fullReferenceBytes = 0;
  let dataStatus = 'Dado oficial';
  let sourceLabel = 'IBGE (Malhas v3, Censo Agro 2017, Censo 2022, PAM 2023)';

  if (input.dataset === 'rj-municipios') {
    sourceRows = officialRepo.rjMunicipalities as unknown as Array<Record<string, unknown>>;
    fullReferenceBytes = Buffer.byteLength(JSON.stringify(officialRepo.rjMunGeoJson), 'utf8');
  } else if (input.dataset === 'br-ufs') {
    sourceRows = officialRepo.ufs as unknown as Array<Record<string, unknown>>;
    fullReferenceBytes = Buffer.byteLength(JSON.stringify(officialRepo.brUfGeoJson), 'utf8');
  } else if (input.dataset === 'demo-imoveis-rj') {
    sourceRows = officialRepo.demoProperties.map((f) => ({
      id: f.id,
      ...f.properties,
    }));
    fullReferenceBytes = Buffer.byteLength(JSON.stringify(officialRepo.demoProperties), 'utf8');
    dataStatus = 'Dado de demonstração';
    sourceLabel = 'Terra CAR — Amostra Sintética de Demonstração (NÃO OFICIAL)';
  } else {
    sourceRows = officialRepo.importedSicarRecords.map((r) => ({
      id: r.id,
      codigoImovel: r.codigoImovel,
      municipio: r.municipio,
      uf: r.uf,
      areaDeclaradaHa: r.areaDeclaradaHa,
      areaGeodesicaHa: r.areaGeodesicaHa,
      situacao: r.situacao,
      tipo: r.tipo,
      sourceFileName: r.sourceFileName,
      importedAt: r.importedAt,
      dataStatus: 'Dado oficial',
    }));
    fullReferenceBytes = Buffer.byteLength(JSON.stringify(officialRepo.importedSicarRecords), 'utf8');
    sourceLabel = 'Importação Manual Oficial SICAR';
  }

  const f = input.filters;
  const activeChecks: Array<(row: Record<string, unknown>) => boolean> = [];

  if (f.regiao) {
    const val = f.regiao.toLowerCase();
    activeChecks.push((r) => String(r.regiao || '').toLowerCase() === val);
  }
  if (f.uf) {
    const val = f.uf.toLowerCase();
    activeChecks.push(
      (r) => String(r.ufSigla || r.uf || r.sigla || '').toLowerCase() === val
    );
  }
  if (f.municipio) {
    const needle = f.municipio.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    activeChecks.push((r) =>
      String(r.nome || r.municipio || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .includes(needle)
    );
  }
  if (f.codigoIbge) {
    activeChecks.push((r) => String(r.codigoIbge || '').startsWith(f.codigoIbge!));
  }
  if (f.bioma) {
    const val = f.bioma.toLowerCase();
    activeChecks.push((r) => {
      const biomas = Array.isArray(r.biomas) ? (r.biomas as string[]) : [String(r.bioma || r.biomaPredominante || '')];
      return biomas.some((b) => b.toLowerCase().includes(val));
    });
  }
  if (f.tipoImovel) {
    activeChecks.push((r) => String(r.tipoImovel || r.tipo || '') === f.tipoImovel);
  }
  if (f.situacaoCadastral) {
    activeChecks.push((r) => String(r.situacaoCadastral || r.situacao || '') === f.situacaoCadastral);
  }
  if (f.faixaModulosFiscais) {
    activeChecks.push((r) => String(r.faixaModulosFiscais || '') === f.faixaModulosFiscais);
  }
  if (f.areaMinHa !== undefined) {
    activeChecks.push((r) => {
      const area = Number(r.areaDeclaradaHa ?? r.areaEstabelecimentosHa2017 ?? r.areaTerritorialHa ?? 0);
      return area >= f.areaMinHa!;
    });
  }
  if (f.areaMaxHa !== undefined) {
    activeChecks.push((r) => {
      const area = Number(r.areaDeclaradaHa ?? r.areaEstabelecimentosHa2017 ?? r.areaTerritorialHa ?? 0);
      return area <= f.areaMaxHa!;
    });
  }
  if (f.anoMin !== undefined) {
    activeChecks.push((r) => Number(r.anoInscricao ?? 2023) >= f.anoMin!);
  }
  if (f.anoMax !== undefined) {
    activeChecks.push((r) => Number(r.anoInscricao ?? 2023) <= f.anoMax!);
  }
  if (f.temaAmbiental) {
    activeChecks.push((r) => {
      const temas = Array.isArray(r.temasAmbientais) ? (r.temasAmbientais as string[]) : [];
      return temas.some((t) => t.toLowerCase().includes(f.temaAmbiental!.toLowerCase()));
    });
  }

  const matched =
    activeChecks.length === 0
      ? sourceRows
      : sourceRows.filter((row) =>
          input.combinator === 'AND'
            ? activeChecks.every((fn) => fn(row))
            : activeChecks.some((fn) => fn(row))
        );

  // Sorting
  const sortBy = input.sortBy || (input.dataset === 'demo-imoveis-rj' ? 'areaDeclaradaHa' : 'areaEstabelecimentosHa2017');
  const dir = input.sortDir === 'asc' ? 1 : -1;
  const sorted = [...matched].sort((a, b) => {
    const va = a[sortBy];
    const vb = b[sortBy];
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
    return String(va ?? '').localeCompare(String(vb ?? ''), 'pt-BR') * dir;
  });

  const total = sorted.length;
  const startIdx = (input.page - 1) * input.pageSize;
  const sliced = sorted.slice(startIdx, startIdx + input.pageSize);

  const projected =
    input.columns && input.columns.length > 0
      ? sliced.map((row) => {
          const out: Record<string, unknown> = {};
          for (const col of input.columns!) {
            if (col in row) out[col] = row[col];
          }
          return out;
        })
      : sliced;

  const responsePayloadBytes = Buffer.byteLength(JSON.stringify(projected), 'utf8');
  const reductionPct =
    fullReferenceBytes > 0
      ? Number(Math.max(0, ((fullReferenceBytes - responsePayloadBytes) / fullReferenceBytes) * 100).toFixed(2))
      : 0;
  observability.recordGranularSaving(fullReferenceBytes, responsePayloadBytes);

  return {
    items: projected,
    allMatchedCount: total,
    allMatchedRows: sorted,
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
    },
    telemetry: {
      executionMs: Number((performance.now() - start).toFixed(2)),
      payloadBytes: responsePayloadBytes,
      fullDatasetReferenceBytes: fullReferenceBytes,
      estimatedReductionPct: reductionPct,
      activeFilterCount: activeChecks.length,
      combinator: input.combinator,
    },
    provenance: {
      dataset: input.dataset,
      source: sourceLabel,
      status: dataStatus,
      referenceDate: input.dataset === 'demo-imoveis-rj' ? 'Amostra sintética' : '2017–2023',
    },
  };
}

apiRouter.post('/query', (req, res) => {
  const parsed = granularQuerySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'INVALID_QUERY',
        message: 'Os filtros enviados não atendem ao dicionário de dados validado.',
        details: parsed.error.flatten(),
      },
    });
    return;
  }

  const result = executeStructuredQuery(parsed.data);
  res.json({
    items: result.items,
    pagination: result.pagination,
    telemetry: result.telemetry,
    provenance: result.provenance,
  });
});

// 11. Selective Exports (CSV, JSON, GeoJSON + explicit 501 for GeoParquet)
const exportSchema = z.object({
  format: z.enum(['csv', 'json', 'geojson', 'geoparquet']),
  query: granularQuerySchema,
});

function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return '';
  const keys = Object.keys(rows[0]).filter((k) => k !== 'geometry' && k !== 'bbox' && k !== 'centroid');
  const escapeCell = (v: unknown) => {
    const str = Array.isArray(v) ? v.join('; ') : v === null || v === undefined ? '' : String(v);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const header = keys.join(',');
  const lines = rows.map((r) => keys.map((k) => escapeCell(r[k])).join(','));
  return [header, ...lines].join('\n');
}

apiRouter.post('/exports', (req, res) => {
  cleanupExpiredExports();
  const parsed = exportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: 'INVALID_EXPORT_REQUEST',
        message: 'Solicitação de exportação inválida.',
        details: parsed.error.flatten(),
      },
    });
    return;
  }

  if (parsed.data.format === 'geoparquet') {
    res.status(501).json({
      error: {
        code: 'GEOPARQUET_PRODUCTION_ONLY',
        message:
          'A exportação binária em GeoParquet requer DuckDB/Apache Arrow configurados na Modalidade Produção Escalável. Utilize CSV, JSON ou GeoJSON nesta instância.',
      },
    });
    return;
  }

  const result = executeStructuredQuery({
    ...parsed.data.query,
    page: 1,
    pageSize: 100,
  });

  const rows = result.allMatchedRows.slice(0, 500);
  const cols = parsed.data.query.columns;
  const projectedRows =
    cols && cols.length > 0
      ? rows.map((r) => {
          const out: Record<string, unknown> = {};
          for (const c of cols) {
            if (c in r) out[c] = r[c];
          }
          return out;
        })
      : rows;

  let content = '';
  let contentType = 'application/json; charset=utf-8';
  let ext = 'json';

  if (parsed.data.format === 'csv') {
    content = toCsv(projectedRows);
    contentType = 'text/csv; charset=utf-8';
    ext = 'csv';
  } else if (parsed.data.format === 'json') {
    content = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        provenance: result.provenance,
        totalRecords: projectedRows.length,
        items: projectedRows,
      },
      null,
      2
    );
    contentType = 'application/json; charset=utf-8';
    ext = 'json';
  } else if (parsed.data.format === 'geojson') {
    const dataset = parsed.data.query.dataset;
    const idSet = new Set(rows.map((r) => String(r.codigoIbge || r.id || r.codigoDemo || '')));
    let feats: unknown[] = [];
    if (dataset === 'rj-municipios') {
      feats = officialRepo.rjMunGeoJson.features.filter((f) => idSet.has(String(f.properties.codigoIbge)));
    } else if (dataset === 'br-ufs') {
      feats = officialRepo.brUfGeoJson.features.filter((f) => idSet.has(String(f.properties.codigoIbge)));
    } else if (dataset === 'demo-imoveis-rj') {
      feats = officialRepo.demoProperties.filter((f) => idSet.has(f.id) || idSet.has(f.properties.codigoDemo));
    } else {
      feats = officialRepo.importedSicarRecords
        .filter((r) => r.geometry && idSet.has(r.id))
        .map((r) => ({type: 'Feature', id: r.id, properties: {...r, geometry: undefined}, geometry: r.geometry}));
    }
    content = JSON.stringify(
      {
        type: 'FeatureCollection',
        metadata: {
          exportedAt: new Date().toISOString(),
          crs: 'EPSG:4326',
          provenance: result.provenance,
        },
        features: feats,
      },
      null,
      2
    );
    contentType = 'application/geo+json; charset=utf-8';
    ext = 'geojson';
  }

  const id = `exp-${crypto.randomBytes(6).toString('hex')}`;
  const now = Date.now();
  const job: ExportJob = {
    id,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 15 * 60 * 1000).toISOString(),
    format: parsed.data.format,
    recordCount: projectedRows.length,
    bytes: Buffer.byteLength(content, 'utf8'),
    filename: `terra-car-${parsed.data.query.dataset}-${id}.${ext}`,
    contentType,
    content,
    querySummary: `Dataset ${parsed.data.query.dataset} (${projectedRows.length} registros)`,
  };
  exportStore.set(id, job);

  res.status(201).json({
    id: job.id,
    format: job.format,
    filename: job.filename,
    recordCount: job.recordCount,
    bytes: job.bytes,
    createdAt: job.createdAt,
    expiresAt: job.expiresAt,
    downloadUrl: `/api/v1/exports/${job.id}?download=1`,
  });
});

apiRouter.get('/exports/:id', (req, res) => {
  cleanupExpiredExports();
  const job = exportStore.get(req.params.id);
  if (!job) {
    res.status(404).json({
      error: {code: 'EXPORT_NOT_FOUND', message: 'Exportação não encontrada ou expirada (TTL 15 min).'},
    });
    return;
  }

  if (req.query.download === '1') {
    res.setHeader('Content-Type', job.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${job.filename}"`);
    res.send(job.content);
    return;
  }

  res.json({
    id: job.id,
    format: job.format,
    filename: job.filename,
    recordCount: job.recordCount,
    bytes: job.bytes,
    createdAt: job.createdAt,
    expiresAt: job.expiresAt,
    querySummary: job.querySummary,
    downloadUrl: `/api/v1/exports/${job.id}?download=1`,
  });
});

// 12. Official SICAR Manual GeoJSON Importer (with automatic PII stripping)
apiRouter.post('/imports/sicar', (req, res) => {
  const schema = z.object({
    fileName: z.string().min(1).max(120),
    geojson: z.unknown(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({error: {code: 'INVALID_IMPORT', message: 'Envie fileName e um objeto geojson válido.'}});
    return;
  }

  try {
    const result = officialRepo.importOfficialSicarGeoJson(parsed.data.geojson, parsed.data.fileName);
    apiCache.invalidate('indicators:');
    res.status(201).json({
      status: 'imported',
      ...result,
      privacyNote:
        result.strippedPiiFields.length > 0
          ? `Campos pessoais removidos automaticamente (LGPD): ${result.strippedPiiFields.join(', ')}`
          : 'Nenhum campo pessoal detectado no arquivo enviado.',
    });
  } catch (err) {
    res.status(400).json({
      error: {
        code: 'IMPORT_VALIDATION_ERROR',
        message: err instanceof Error ? err.message : 'Falha na validação do arquivo GeoJSON.',
      },
    });
  }
});

// 13. Narratives & Knowledge (Saber)
apiRouter.get('/narratives', (_req, res) => {
  res.json({items: NARRATIVE_STORIES, total: NARRATIVE_STORIES.length});
});

apiRouter.get('/knowledge', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : undefined;
  const category = typeof req.query.category === 'string' ? req.query.category.slice(0, 80) : undefined;
  const items = searchKnowledge(q, category);
  const categories = Array.from(new Set(KNOWLEDGE_ARTICLES.map((a) => a.category)));
  res.json({items, total: items.length, categories});
});

// 14. Metadata & InovaCAR Traceability Matrix
apiRouter.get('/metadata', (_req, res) => {
  res.json({
    product: {
      name: 'Terra CAR',
      technicalTitle:
        'Plataforma Aberta de Inteligência Territorial e Democratização dos Dados do Cadastro Ambiental Rural',
      signature: 'Inteligência territorial aberta.',
      slogan: 'Conhecer a terra. Transformar o futuro.',
      editorialConcept: 'O Brasil em todas as suas dimensões.',
      disclaimer:
        'Solução independente em desenvolvimento para o InovaCAR (Enap e instituições parceiras — Desafio 3). Não constitui plataforma oficial do Governo Federal.',
      license: 'Apache-2.0 (código original)',
      executionMode: 'Modalidade Protótipo Funcional (preparada para Produção Escalável PostGIS/Martin)',
      pilotTerritory: 'Estado do Rio de Janeiro (92 municípios — Bioma Mata Atlântica)',
    },
    inovaCarTraceability: [
      {
        criterion: 'Aderência ao Desafio 3 (Acesso ágil e simplificado)',
        feature: 'Consulta Inteligente com filtros combináveis AND/OR, projeção de colunas e exportação seletiva',
        component: 'POST /api/v1/query + POST /api/v1/exports + Módulo Consulta',
        status: 'Implementado e testado',
      },
      {
        criterion: 'Eficiência computacional comprovada',
        feature: 'Laboratório de Desempenho comparando carga integral vs consulta granular (cache frio e aquecido)',
        component: 'POST /api/v1/benchmark/run + MemoryCache + ETag + Compression',
        status: 'Implementado e mensurável ao vivo',
      },
      {
        criterion: 'Capacidade de desenvolvimento e padrões abertos',
        feature: 'API REST versionada OpenAPI 3.1, MapLibre GL JS, Turf.js geodésico, ECharts, PWA instalável',
        component: 'Express Núcleo + React 19 + TypeScript strict + VitePWA',
        status: 'Implementado e testado',
      },
      {
        criterion: 'Transparência, LGPD e rigor normativo',
        feature: 'Componente transversal de proveniência, distinção oficial vs demo, busca determinística na Lei 12.651/2012',
        component: 'ProvenanceFooter + Módulo Saber + Privacy by Design (sem CPF/CNPJ)',
        status: 'Implementado e testado',
      },
      {
        criterion: 'Potencial de escala e sustentabilidade financeira',
        feature: 'Stack 100% open source sem APIs pagas obrigatórias + Docker/PostGIS/Martin prontos para produção',
        component: 'infra/docker-compose.production.yml + docs/DEPLOYMENT.md',
        status: 'Protótipo ativo; infraestrutura de produção especificada',
      },
    ],
  });
});

// 15. Metrics & Performance Lab
apiRouter.get('/metrics', (_req, res) => {
  res.json({
    runtime: observability.getMetrics(),
    cache: apiCache.stats(),
    lastBenchmark: getLastBenchmark(),
    activeExportJobs: exportStore.size,
  });
});

apiRouter.post('/benchmark/run', (req, res) => {
  const reps = Number(req.body?.repetitions ?? 12);
  const measurement = runPerformanceBenchmark(Number.isFinite(reps) ? reps : 12);
  res.json(measurement);
});

// 16. OpenAPI 3.1.0 Specification
apiRouter.get('/openapi.json', (_req, res) => {
  res.json(OPENAPI_SPEC);
});
