import {national} from './national.ts';
import { carRouter } from './car.ts';
import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { apiCache } from '../cache/memoryCache.ts';
import { probeAllowedSource, SOURCE_REGISTRY, VERIFICATION_DATE } from '../connectors/sourceRegistry.ts';
import { REGULATORY_KNOWLEDGE, searchKnowledgeBase } from '../domain/knowledgeBase.ts';
import { EDITORIAL_NARRATIVES } from '../domain/narratives.ts';
import { metricsCollector } from '../observability/metrics.ts';
import { buildParameterizedPostGisQuery, getPostGisStatus } from '../repositories/postgisAdapter.ts';
import { territorialRepository } from '../repositories/territorialRepository.ts';
import { createRateLimiter } from '../security/middleware.ts';
import { OPENAPI_SPEC } from './openapi.ts';

const querySchema = z
  .object({
    dataset: z.enum(['municipios_rj', 'estados_br', 'demonstracao_parcelas_car']).default('municipios_rj'),
    operator: z.enum(['AND', 'OR']).default('AND'),
    region: z.string().max(60).optional(),
    uf: z.string().max(4).optional(),
    ibgeCode: z.string().regex(/^\d{1,7}$/).optional(),
    search: z.string().max(100).optional(),
    biome: z.string().max(60).optional(),
    mesoregion: z.string().max(80).optional(),
    minAreaHa: z.number().min(0).max(500_000_000).optional(),
    maxAreaHa: z.number().min(0).max(500_000_000).optional(),
    cadastralStatus: z.string().max(60).optional(),
    cadastralCondition: z.string().max(60).optional(),
    propertyType: z.enum(['IRU', 'AST', 'PCT']).optional(),
    fiscalModuleRange: z.string().max(30).optional(),
    bbox: z
      .tuple([
        z.number().min(-180).max(180),
        z.number().min(-90).max(90),
        z.number().min(-180).max(180),
        z.number().min(-90).max(90),
      ])
      .refine(([minLon, minLat, maxLon, maxLat]) => minLon <= maxLon && minLat <= maxLat, {
        message: 'bbox inválido: minLon deve ser <= maxLon e minLat <= maxLat',
      })
      .optional(),
    spatialPredicate: z.enum(['intersects', 'contains', 'centroid']).optional(),
    columns: z.array(z.string().max(40)).max(15).optional(),
    sortBy: z.string().max(40).optional(),
    sortOrder: z.enum(['asc', 'desc']).optional(),
    page: z.number().int().min(1).max(1000).optional(),
    pageSize: z.number().int().min(1).max(100).optional(),
  })
  .strict();

const exportSchema = z
  .object({
    format: z.enum(['csv', 'json', 'geojson', 'xlsx']),
    query: querySchema,
  })
  .strict();

const importGeoJsonSchema = z.object({
  type: z.literal('FeatureCollection'),
  sourceLabel: z.string().max(120).optional(),
  features: z.array(z.record(z.string(), z.unknown())).min(1).max(250),
});

const adminPublishSchema = z
  .object({
    reviewedBy: z.string().min(2).max(80).default('Curadoria Técnica Terra CAR'),
    attestedClassification: z.enum(['third_party_authorized', 'official']).default('third_party_authorized'),
    reviewNotes: z.string().max(240).optional(),
  })
  .strict();

function verifyAdminToken(providedHeader: string | undefined): { authorized: boolean; reason?: string } {
  const configuredToken = process.env.TERRACAR_ADMIN_TOKEN?.trim();
  if (!configuredToken) {
    return {
      authorized: false,
      reason: 'Publicação administrativa desabilitada neste ambiente (TERRACAR_ADMIN_TOKEN não configurado).',
    };
  }
  if (!providedHeader || providedHeader.trim().length === 0) {
    return {
      authorized: false,
      reason: 'Credencial administrativa ausente no cabeçalho X-TerraCAR-Admin-Token.',
    };
  }
  const expectedDigest = crypto.createHash('sha256').update(configuredToken).digest();
  const providedDigest = crypto.createHash('sha256').update(providedHeader.trim()).digest();
  const ok = crypto.timingSafeEqual(expectedDigest, providedDigest);
  return ok
    ? { authorized: true }
    : { authorized: false, reason: 'Credencial administrativa inválida.' };
}

export function createApiRouter(): Router {
  const router = Router();
  router.use(createRateLimiter(180));

  // Instrumentation middleware
  router.use((req, res, next) => {
    const start = performance.now();
    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      const duration = performance.now() - start;
      const bytes = Buffer.byteLength(JSON.stringify(body ?? {}), 'utf8');
      const baseline =
        typeof body === 'object' &&
        body !== null &&
        'transferMetrics' in body &&
        typeof (body as { transferMetrics?: { fullDatasetBytes?: number } }).transferMetrics?.fullDatasetBytes === 'number'
          ? (body as { transferMetrics: { fullDatasetBytes: number } }).transferMetrics.fullDatasetBytes
          : bytes;
      metricsCollector.recordRequest(duration, bytes, baseline, res.statusCode >= 400);
      return originalJson(body);
    }) as typeof res.json;
    next();
  });

  function sendCached(req: Parameters<Router['get']>[1] extends (a: infer A, ...rest: never[]) => unknown ? A : never, res: any, cacheKey: string, producer: () => unknown, ttlMs = 300_000) {
    let entry = apiCache.get(cacheKey);
    let cacheState = 'HIT';
    if (!entry) {
      entry = apiCache.set(cacheKey, producer(), ttlMs);
      cacheState = 'MISS';
    }
    res.setHeader('ETag', entry.etag);
    res.setHeader('X-TerraCAR-Cache', cacheState);
    res.setHeader('Cache-Control', 'public, max-age=60');
    if (req.headers['if-none-match'] === entry.etag) {
      res.status(304).end();
      return;
    }
    res.json(entry.value);
  }

  router.use('/national', national);
  router.use('/car', carRouter);

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'terra-car-nucleo',
      mode: process.env.TERRA_CAR_MODE === 'production' ? 'production' : 'prototype',
      timestamp: new Date().toISOString(),
      uptimeSeconds: metricsCollector.getUptimeSeconds(),
    });
  });

  router.get('/readiness', (_req, res) => {
    const ready =
      territorialRepository.ufs.length === 27 &&
      territorialRepository.rjMunicipios.length === 92 &&
      territorialRepository.timeSeries.length >= 2;
    res.status(ready ? 200 : 503).json({
      ready,
      mode: 'prototype',
      datasetsLoaded: {
        ufs: territorialRepository.ufs.length,
        rjMunicipios: territorialRepository.rjMunicipios.length,
        timeSeries: territorialRepository.timeSeries.length,
        demoCarParcels: territorialRepository.demoCarParcels.length,
      },
      dataVerifiedAt: VERIFICATION_DATE,
    });
  });

  // Cached releases of the PWA still consume items and summary on first navigation.
  router.get('/sources', (req, res) => {
    sendCached(req, res, 'sources:all', () => ({
      total: SOURCE_REGISTRY.length,
      verifiedAt: VERIFICATION_DATE,
      sources: SOURCE_REGISTRY,
      items: SOURCE_REGISTRY.map(s => ({...s, format: s.dataFormat})),
      summary: {
        total: SOURCE_REGISTRY.length,
        verifiedAndFunctional: SOURCE_REGISTRY.filter(s => s.status === 'Verificada e funcional').length,
      },
    }));
  });

  router.post('/sources/:id/probe', async (req, res) => {
    const result = await probeAllowedSource(req.params.id);
    res.json(result);
  });

  router.get('/datasets', (req, res) => {
    sendCached(req, res, 'datasets:all', () => ({
      total: territorialRepository.datasets.length,
      datasets: territorialRepository.datasets,
      items: territorialRepository.datasets.map(d => ({...d, attributes:d.dictionary})),
    }));
  });

  router.get('/datasets/:id', (req, res) => {
    const ds = territorialRepository.datasets.find((d) => d.id === req.params.id);
    if (!ds) {
      res.status(404).json({ error: 'Conjunto de dados não encontrado', code: 'DATASET_NOT_FOUND' });
      return;
    }
    res.json(ds);
  });

  router.get('/territories', (req, res) => {
    const level = String(req.query.level || req.query.nivel || 'all');
    const search = String(req.query.search || '').toLowerCase().trim();
    const key = `territories:${level}:${search}`;

    sendCached(req, res, key, () => {
      let items =
        level === 'uf'
          ? territorialRepository.ufs
          : level === 'municipio'
            ? territorialRepository.rjMunicipios
            : [...territorialRepository.ufs, ...territorialRepository.rjMunicipios];
      if (search) {
        items = items.filter(
          (t) =>
            t.name.toLowerCase().includes(search) ||
            t.ibgeCode.startsWith(search) ||
            (t.uf && t.uf.toLowerCase() === search) ||
            (t.mesoregion && t.mesoregion.toLowerCase().includes(search)),
        );
      }
      return {
        total: items.length,
        pilotState: { ibgeCode: '33', uf: 'RJ', name: 'Rio de Janeiro', municipalitiesCount: 92 },
        territories: items,
        items: items.map(t => ({
          id:t.id, codigoIbge:t.ibgeCode, nome:t.name, nivel:t.level, ufSigla:t.uf,
          areaTerritorialHa:t.areaHa, biomaPredominante:t.biomePrimary,
        })),
      };
    });
  });

  router.get('/territories/:id', (req, res) => {
    const needle = req.params.id;
    const found =
      territorialRepository.rjMunicipios.find((t) => t.id === needle || t.ibgeCode === needle) ||
      territorialRepository.ufs.find((t) => t.id === needle || t.ibgeCode === needle || t.uf?.toLowerCase() === needle.toLowerCase());
    if (!found) {
      res.status(404).json({ error: 'Território não encontrado', code: 'TERRITORY_NOT_FOUND' });
      return;
    }
    res.json(found);
  });

  router.get('/indicators', (req, res) => {
    const category = String(req.query.category || '');
    const key = `indicators:${category}`;
    sendCached(req, res, key, () => {
      const items = category
        ? territorialRepository.indicators.filter((i) => i.category === category)
        : territorialRepository.indicators;
      return { total: items.length, indicators: items, items };
    });
  });

  router.get('/indicators/:id', (req, res) => {
    const found = territorialRepository.indicators.find((i) => i.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Indicador não encontrado', code: 'INDICATOR_NOT_FOUND' });
      return;
    }
    res.json(found);
  });

  router.get('/timeseries', (req, res) => {
    const territoryId = String(req.query.territoryId || '');
    sendCached(req, res, `timeseries:${territoryId}`, () => {
      const items = territoryId
        ? territorialRepository.timeSeries.filter((ts) => ts.territoryId === territoryId)
        : territorialRepository.timeSeries;
      return { total: items.length, series: items };
    });
  });

  router.get('/layers', (req, res) => {
    sendCached(req, res, 'layers:all', () => {
      const layers = [...territorialRepository.layers];
      if (territorialRepository.importedGeoJsonFeatures.length > 0) {
        const latestIng = territorialRepository.ingestionHistory.find((i) => i.status === 'published');
        const layerClass = latestIng?.classification ?? 'unverified';
        const isPublished = latestIng?.status === 'published';
        layers.push({
          id: 'imported_user_geojson',
          name: isPublished
            ? 'Camada GeoJSON Promovida (Curadoria Administrativa)'
            : 'Camada GeoJSON em Quarentena (Sessão · Não Oficial)',
          category: 'referencia',
          description: isPublished
            ? 'Camada validada e promovida administrativamente após quarentena e sanitização LGPD.'
            : 'Feições GeoJSON carregadas manualmente pelo usuário na sessão atual, isoladas em quarentena (não oficial) com allowlist de atributos públicos e bloqueio de campos pessoais (LGPD).',
          color: '#FFB43B',
          crs: 'EPSG:4326',
          geometryType: 'GeoJSON',
          defaultVisible: true,
          defaultOpacity: 0.85,
          featureCount: territorialRepository.importedGeoJsonFeatures.length,
          classification: layerClass,
          provenance: {
            institution: isPublished ? 'Curadoria Administrativa Terra CAR' : 'Importação manual de sessão (não verificada)',
            dataset: isPublished ? 'Camada promovida após quarentena' : 'GeoJSON em quarentena de sessão local',
            version: latestIng?.executionId ?? 'sessão atual',
            referenceDate: new Date().toISOString().slice(0, 10),
            retrievedAt: latestIng?.createdAt ?? new Date().toISOString(),
            license: 'Conforme fonte original fornecida pelo operador',
            methodology:
              'Pipeline de quarentena: SHA-256, validação WGS 84, anéis fechados, área geodésica e allowlist estrita de atributos públicos (LGPD).',
            transformations: [
              'Bloqueio preventivo de campos pessoais (CPF/CNPJ/proprietário/contato)',
              'Retenção apenas de atributos públicos da allowlist',
            ],
            limitations: [
              'Nunca marcada automaticamente como dado oficial governamental.',
              'Mantida isolada na sessão local no Modo A até validação administrativa.',
            ],
            classification: layerClass,
            officialUrl: 'https://consultapublica.car.gov.br/',
          },
        });
      }
      return { total: layers.length, layers };
    }, 30_000);
  });

  router.get('/features', (req, res) => {
    const layer = String(req.query.layer || 'rj_municipios');
    let bbox: [number, number, number, number] | undefined;
    if (typeof req.query.bbox === 'string') {
      const parts = req.query.bbox.split(',').map(Number);
      if (parts.length === 4 && parts.every(Number.isFinite)) {
        bbox = parts as [number, number, number, number];
      }
    }
    const cacheKey = `features:${layer}:${bbox ? bbox.join(',') : 'all'}`;
    if (layer === 'imported_user_geojson') {
      const fc = territorialRepository.getGeoJsonByLayer(layer, bbox);
      res.json(fc);
      return;
    }
    sendCached(req, res, cacheKey, () => {
      const fc = territorialRepository.getGeoJsonByLayer(layer, bbox);
      if (!fc) return { error: 'Camada não encontrada', code: 'LAYER_NOT_FOUND' };
      return fc;
    });
  });

  router.get('/features/:id', (req, res) => {
    const needle = req.params.id;
    const allLayers = ['rj_municipios', 'uf_limites', 'car_demo_parcelas'];
    for (const lid of allLayers) {
      const fc = territorialRepository.getGeoJsonByLayer(lid);
      const feat = fc?.features.find(
        (f) => String(f.id) === needle || String(f.properties.ibgeCode) === needle || String(f.properties.carDemoCode) === needle,
      );
      if (feat) {
        res.json(feat);
        return;
      }
    }
    res.status(404).json({ error: 'Feição geográfica não encontrada', code: 'FEATURE_NOT_FOUND' });
  });

  router.get('/tiles/:layer/:z/:x/:y', (req, res) => {
    res.status(501).json({
      error: 'Servidor de Vector Tiles binários (MVT/PMTiles) disponível apenas no Modo B (Produção com PostGIS + Martin/Tegola).',
      code: 'MVT_MODE_B_REQUIRED',
      requestedTile: req.params,
      prototypeAlternative: `/api/v1/features?layer=${encodeURIComponent(req.params.layer)}`,
    });
  });

  router.post('/query', (req, res) => {
    const parsed = querySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Parâmetros de consulta inválidos',
        code: 'INVALID_QUERY_INPUT',
        details: parsed.error.flatten(),
      });
      return;
    }
    const cacheKey = `query:${JSON.stringify(parsed.data)}`;
    const cached = apiCache.get(cacheKey);
    if (cached) {
      res.setHeader('X-TerraCAR-Cache', 'HIT');
      res.setHeader('ETag', cached.etag);
      const value = cached.value as ReturnType<typeof territorialRepository.executeQuery>;
      res.json({
        ...value,
        transferMetrics: { ...value.transferMetrics, cacheHit: true },
      });
      return;
    }
    const result = territorialRepository.executeQuery(parsed.data, false);
    const entry = apiCache.set(cacheKey, result, 120_000);
    res.setHeader('X-TerraCAR-Cache', 'MISS');
    res.setHeader('ETag', entry.etag);
    res.json(result);
  });

  router.post('/exports', (req, res) => {
    const parsed = exportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Solicitação de exportação inválida',
        code: 'INVALID_EXPORT_INPUT',
        details: parsed.error.flatten(),
      });
      return;
    }
    const artifact = territorialRepository.createExport(parsed.data.query, parsed.data.format);
    if (req.query.download === '1') {
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Record-Count', String(artifact.recordCount));
      res.attachment(artifact.filename).type(artifact.mimeType).send(artifact.content);
      return;
    }
    res.status(201).json({
      id: artifact.id,
      filename: artifact.filename,
      format: artifact.format,
      recordCount: artifact.recordCount,
      byteLength: artifact.byteLength,
      createdAt: artifact.createdAt,
      expiresInSeconds: 900,
      downloadUrl: `/api/v1/exports/${artifact.id}`,
    });
  });

  router.get('/exports/:id', (req, res) => {
    const artifact = territorialRepository.getExport(req.params.id);
    if (!artifact) {
      res.status(404).json({ error: 'Exportação não encontrada ou expirada', code: 'EXPORT_NOT_FOUND' });
      return;
    }
    res.setHeader('Content-Type', artifact.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${artifact.filename}"`);
    res.setHeader('Content-Length', String(artifact.byteLength));
    res.send(artifact.content);
  });

  router.post('/import/geojson', (req, res) => {
    const parsed = importGeoJsonSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Arquivo GeoJSON inválido. Forneça um FeatureCollection EPSG:4326 com até 250 feições.',
        code: 'INVALID_GEOJSON',
        details: parsed.error.flatten(),
      });
      return;
    }

    const execution = territorialRepository.ingestGeoJsonToQuarantine(
      parsed.data as any,
      parsed.data.sourceLabel,
    );
    apiCache.invalidatePrefix('layers:');

    if (execution.status === 'rejected') {
      res.status(422).json({
        error: 'Nenhuma feição válida encontrada. Todas as geometrias falharam na validação WGS 84 e foram rejeitadas na quarentena.',
        code: 'QUARANTINE_REJECTED',
        execution,
      });
      return;
    }

    res.setHeader('Cache-Control', 'private, no-store');
    res.status(201).json({
      preview: territorialRepository.previewBatch(execution.executionId),
      status: execution.status,
      classification: execution.classification,
      executionId: execution.executionId,
      sha256: execution.sha256,
      layerId: 'imported_user_geojson',
      acceptedCount: execution.acceptedCount,
      rejectedCount: execution.rejectedCount,
      duplicateCount: execution.duplicateCount,
      piiFieldsBlocked: execution.piiFieldsBlocked,
      strippedAttributesCount: execution.strippedAttributesCount,
      geodesicAreaTotalHa: execution.geodesicAreaTotalHa,
      validationErrors: execution.validationErrors,
      privacyNote:
        'Camada isolada em quarentena (não oficial). Somente atributos públicos da allowlist foram retidos; campos pessoais (LGPD) foram bloqueados. Publicação no catálogo oficial exige aprovação administrativa.',
    });
  });

  router.get('/ingestions', (_req, res) => {
    res.json({
      total: territorialRepository.listIngestions().length,
      postgis: getPostGisStatus(),
      executions: territorialRepository.listIngestions().map(record => ({
        ...record, sourceLabel: 'GeoJSON', reviewedBy: null, reviewNotes: null, validationErrors: [],
      })),
    });
  });

  router.post('/admin/ingestions/:id/publish', (req, res) => {
    const authCheck = verifyAdminToken(req.header('X-TerraCAR-Admin-Token'));
    if (!authCheck.authorized) {
      res.status(403).json({
        error: authCheck.reason,
        code: 'ADMIN_FORBIDDEN',
      });
      return;
    }

    const parsed = adminPublishSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Parâmetros de publicação administrativa inválidos.',
        code: 'INVALID_ADMIN_PUBLISH_INPUT',
        details: parsed.error.flatten(),
      });
      return;
    }

    const promoted = territorialRepository.publishQuarantinedIngestion(
      req.params.id,
      parsed.data.reviewedBy,
      parsed.data.attestedClassification,
      parsed.data.reviewNotes,
    );
    if (!promoted) {
      res.status(404).json({
        error: 'Execução em quarentena não encontrada ou já promovida/rejeitada.',
        code: 'QUARANTINE_NOT_FOUND',
      });
      return;
    }

    apiCache.invalidatePrefix('layers:');
    res.json({
      status: 'published',
      execution: promoted,
    });
  });

  router.get('/narratives', (req, res) => {
    sendCached(req, res, 'narratives:all', () => ({
      total: EDITORIAL_NARRATIVES.length,
      narratives: EDITORIAL_NARRATIVES,
      items: EDITORIAL_NARRATIVES.map(n => ({...n, id:n.slug})),
    }));
  });

  router.get('/narratives/:slug', (req, res) => {
    const found = EDITORIAL_NARRATIVES.find((n) => n.slug === req.params.slug);
    if (!found) {
      res.status(404).json({ error: 'Narrativa não encontrada', code: 'NARRATIVE_NOT_FOUND' });
      return;
    }
    res.json(found);
  });

  router.get('/knowledge', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const topic = typeof req.query.topic === 'string' ? req.query.topic : undefined;
    const results = searchKnowledgeBase(q, topic);
    const topics = Array.from(new Set(REGULATORY_KNOWLEDGE.map((r) => r.topic)));
    res.json({
      total: results.length,
      topics,
      disclaimer:
        'Busca determinística sobre legislação ambiental pública vigente. Não utiliza IA generativa nem substitui análise técnica, jurídica ou decisão de órgão ambiental competente.',
      entries: results,
    });
  });

  router.get('/metadata', (req, res) => {
    sendCached(req, res, 'metadata:app', () => ({
      name: 'Terra CAR',
      designation: 'Plataforma Aberta de Inteligência Territorial e Democratização dos Dados do Cadastro Ambiental Rural',
      independentSolutionNotice:
        'Terra CAR é uma solução tecnológica independente e não representa sistema oficial do Governo Federal ou de órgãos estaduais.',
      executionMode: 'MODE_A_FUNCTIONAL_PROTOTYPE',
      carCatalog: '/api/v1/car/catalog',
      postgis: getPostGisStatus(),
      pilotTerritory: {
        ibgeCode: '33',
        uf: 'RJ',
        name: 'Rio de Janeiro',
        municipalities: 92,
      },
      standards: {
        implemented: [
          'OpenAPI 3.1.0',
          'GeoJSON (RFC 7946 / EPSG:4326)',
          'CSV UTF-8 BOM',
          'OOXML .xlsx (ECMA-376)',
          'PWA Manifest + Service Worker',
        ],
        roadmapModeB: ['PostgreSQL/PostGIS GiST', 'OGC API Features', 'OGC API Tiles', 'MVT / PMTiles', 'GeoParquet', 'STAC', 'DCAT'],
      },
      dataVerifiedAt: VERIFICATION_DATE,
    }));
  });

  router.get('/impact-metrics', (_req, res) => {
    const totalCacheOps = apiCache.hits + apiCache.misses;
    const cacheHitRatePct = totalCacheOps > 0 ? Number(((apiCache.hits / totalCacheOps) * 100).toFixed(1)) : 0;
    const samplePostGisSql = buildParameterizedPostGisQuery({
      dataset: 'municipios_rj',
      operator: 'AND',
      mesoregion: 'Norte Fluminense',
      bbox: [-42.2, -22.5, -40.9, -21.1],
      spatialPredicate: 'intersects',
      columns: ['ibgeCode', 'name', 'areaHa', 'harvestedAreaHa2023'],
      page: 1,
      pageSize: 20,
    });

    res.json({
      editalReference: 'InovaCAR — Ciclo 1 · Edital nº 299/2026 · Desafio 3 (Ampliando o acesso aos dados do CAR)',
      measuredInCurrentInstance: {
        latencyP50Ms: metricsCollector.getPercentile(50),
        latencyP95Ms: metricsCollector.getPercentile(95),
        cacheHitRatePct,
        totalRequests: metricsCollector.totalRequests,
        quarantinedIngestions: territorialRepository.listIngestions().length,
        verifiedSourcesCount: SOURCE_REGISTRY.filter((s) => s.status === 'Verificada e funcional').length,
        totalRegisteredSources: SOURCE_REGISTRY.length,
      },
      engineeringTargets: [
        {
          id: 'payload-reduction',
          metric: 'Redução de bytes transferidos em consultas granulares (Cenário B vs A)',
          target: '≥ 75% de redução frente ao conjunto completo local',
          status: 'Mensurável ao vivo via /api/v1/benchmark',
        },
        {
          id: 'p95-latency',
          metric: 'Latência p95 para consultas filtradas em cache quente',
          target: '< 50 ms no Modo A · < 200 ms em PostGIS + Valkey (Modo B)',
          status: 'Instrumentado ao vivo via /api/v1/metrics',
        },
        {
          id: 'zero-pii-leak',
          metric: 'Bloqueio preventivo de campos pessoais (LGPD)',
          target: '0 atributos pessoais (CPF/CNPJ/nome/contato) expostos em API ou exportações',
          status: 'Verificado por testes automatizados (allowlist pública)',
        },
        {
          id: 'ooxml-fidelity',
          metric: 'Fidelidade de exportação analítica (CSV, JSON, GeoJSON, OOXML .xlsx)',
          target: '100% conformidade estrutural (ZIP PK\\x03\\x04 + aba Proveniência)',
          status: 'Verificado por testes automatizados',
        },
      ],
      postgisAdapterPreview: {
        status: getPostGisStatus(),
        sampleParameterizedQuery: samplePostGisSql.text,
        parameterCount: samplePostGisSql.values.length,
      },
    });
  });

  router.get('/metrics', (_req, res) => {
    const totalCacheOps = apiCache.hits + apiCache.misses;
    const cacheHitRatePct = totalCacheOps > 0 ? Number(((apiCache.hits / totalCacheOps) * 100).toFixed(1)) : 0;
    const transferReductionPct =
      metricsCollector.baselineFullBytes > 0
        ? Number(
            Math.max(
              0,
              ((metricsCollector.baselineFullBytes - metricsCollector.bytesTransferred) /
                metricsCollector.baselineFullBytes) *
                100,
            ).toFixed(1),
          )
        : 0;

    res.json({
      mode: 'prototype',
      uptimeSeconds: metricsCollector.getUptimeSeconds(),
      totalRequests: metricsCollector.totalRequests,
      cacheHits: apiCache.hits,
      cacheMisses: apiCache.misses,
      cacheHitRatePct,
      latencyP50Ms: metricsCollector.getPercentile(50),
      latencyP95Ms: metricsCollector.getPercentile(95),
      bytesTransferred: metricsCollector.bytesTransferred,
      baselineFullBytes: metricsCollector.baselineFullBytes,
      transferReductionPct,
      errorCount: metricsCollector.errorCount,
      activeExports: territorialRepository.getActiveExportsCount(),
      sourcesSummary: {
        verified: SOURCE_REGISTRY.filter((s) => s.status === 'Verificada e funcional').length,
        limited: SOURCE_REGISTRY.filter((s) => s.status === 'Funcional com limitações').length,
        manualImport: SOURCE_REGISTRY.filter((s) => s.status === 'Dependente de importação manual').length,
        credentialsRequired: SOURCE_REGISTRY.filter((s) => s.status === 'Dependente de credenciais').length,
        unverified: SOURCE_REGISTRY.filter((s) => s.status === 'Não verificada').length,
      },
    });
  });

  router.post('/benchmark', (_req, res) => {
    // Reproducible Performance Laboratory benchmark (real measurements, never fabricated)
    const repetitions = 10;
    const fullBytes = Buffer.byteLength(JSON.stringify(territorialRepository.rjMunGeoJson), 'utf8');
    const fullTabularBytes = territorialRepository.fullDatasetByteSizes.municipios_rj;

    const coldTimes: number[] = [];
    const warmTimes: number[] = [];
    let selectiveBytes = 0;
    let selectiveRecords = 0;

    const selectiveQuery = {
      dataset: 'municipios_rj' as const,
      operator: 'AND' as const,
      mesoregion: 'Norte Fluminense',
      columns: ['ibgeCode', 'name', 'areaHa', 'harvestedAreaHa2023'],
      page: 1,
      pageSize: 20,
    };

    const benchCacheKey = `bench:${JSON.stringify(selectiveQuery)}`;
    apiCache.invalidatePrefix('bench:');

    for (let i = 0; i < repetitions; i++) {
      const t0 = performance.now();
      const out = territorialRepository.executeQuery(selectiveQuery, false);
      coldTimes.push(performance.now() - t0);
      selectiveBytes = out.transferMetrics.responseBytes;
      selectiveRecords = out.totalMatching;
      if (i === 0) apiCache.set(benchCacheKey, out, 60_000);
    }

    for (let i = 0; i < repetitions; i++) {
      const t0 = performance.now();
      apiCache.get(benchCacheKey);
      warmTimes.push(performance.now() - t0);
    }

    const avg = (arr: number[]) => Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(3));
    const reductionVsTabularPct = Number((((fullTabularBytes - selectiveBytes) / fullTabularBytes) * 100).toFixed(1));
    const reductionVsGeoJsonPct = Number((((fullBytes - selectiveBytes) / fullBytes) * 100).toFixed(1));

    res.json({
      executedAt: new Date().toISOString(),
      environment: `Node.js ${process.version} (${process.platform}/${process.arch}) — Modo A Protótipo`,
      repetitions,
      dataset: 'municipios_rj (IBGE UF 33 — 92 municípios oficiais)',
      queryTested: 'Mesorregião = Norte Fluminense + projeção de 4 colunas',
      results: {
        fullGeoJsonBytes: fullBytes,
        fullTabularBytes,
        selectiveQueryBytes: selectiveBytes,
        matchingRecords: selectiveRecords,
        reductionVsTabularPct,
        reductionVsGeoJsonPct,
        coldQueryAvgMs: avg(coldTimes),
        warmCacheAvgMs: avg(warmTimes),
        heapUsedMb: Number((process.memoryUsage().heapUsed / (1024 * 1024)).toFixed(2)),
      },
      limitations: [
        'A redução medida refere-se ao volume transferido ao usuário final pelo Núcleo Terra CAR frente ao conjunto completo local; não prova isoladamente redução de carga nos servidores originais do governo.',
      ],
    });
  });

  router.get('/openapi.json', (_req, res) => {
    res.json(OPENAPI_SPEC);
  });

  return router;
}

