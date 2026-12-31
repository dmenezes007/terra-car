import http from 'node:http';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiRouter } from '../server/api/routes';
import { searchKnowledgeBase } from '../server/domain/knowledgeBase';
import { buildParameterizedPostGisQuery } from '../server/repositories/postgisAdapter';
import {
  computeGeodesicAreaHectares,
  territorialRepository,
} from '../server/repositories/territorialRepository';
import {
  groundHeightAt,
  isPointInParcel,
  PARCEL_POLYGON_2D,
  signedParcelDistance,
} from '../src/cinematic/engine/proceduralTextures';
import { elevation, river } from '../src/cinematic/engine/landscape';
import { evaluateNarrativeTimeline, NARRATIVE_MOVEMENTS } from '../src/cinematic/timeline/narrativeTimeline';

describe('Terra CAR — Geodesic, Spatial Semantics, Exports & Quarantine', () => {
  it('calculates realistic WGS84 spherical-excess area for ~1x1 degree near Equator', () => {
    const ring = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 0],
    ];
    const ha = computeGeodesicAreaHectares(ring);
    expect(ha).toBeGreaterThan(1_200_000);
    expect(ha).toBeLessThan(1_260_000);
  });

  it('loads verified IBGE UF (27) and Pilot RJ municipalities (92)', () => {
    expect(territorialRepository.ufs.length).toBe(27);
    expect(territorialRepository.rjMunicipios.length).toBe(92);
  });

  it('executes granular selective query with column projection and measurable byte reduction', () => {
    const result = territorialRepository.executeQuery({
      dataset: 'municipios_rj',
      operator: 'AND',
      minAreaHa: 50000,
      columns: ['ibgeCode', 'name', 'areaHa'],
      pageSize: 10,
    });
    expect(result.classification).toBe('official');
    expect(result.totalMatching).toBeGreaterThan(0);
    expect(result.rows.length).toBeLessThanOrEqual(10);
    expect(Object.keys(result.rows[0] || {})).toEqual(['ibgeCode', 'name', 'areaHa']);
    expect(result.transferMetrics.reductionPct).toBeGreaterThan(50);
  });

  it('applies explicit spatial semantics (intersects vs contains vs centroid) deterministically', () => {
    const bbox: [number, number, number, number] = [-42.2, -22.5, -40.95, -21.15];

    const intersectsRes = territorialRepository.executeQuery({
      dataset: 'municipios_rj',
      operator: 'AND',
      bbox,
      spatialPredicate: 'intersects',
      pageSize: 100,
    });
    const centroidRes = territorialRepository.executeQuery({
      dataset: 'municipios_rj',
      operator: 'AND',
      bbox,
      spatialPredicate: 'centroid',
      pageSize: 100,
    });
    const containsRes = territorialRepository.executeQuery({
      dataset: 'municipios_rj',
      operator: 'AND',
      bbox,
      spatialPredicate: 'contains',
      pageSize: 100,
    });

    expect(intersectsRes.spatialPredicateApplied).toBe('intersects');
    expect(centroidRes.spatialPredicateApplied).toBe('centroid');
    expect(containsRes.spatialPredicateApplied).toBe('contains');
    expect(intersectsRes.totalMatching).toBeGreaterThanOrEqual(centroidRes.totalMatching);
    expect(centroidRes.totalMatching).toBeGreaterThanOrEqual(containsRes.totalMatching);
    expect(intersectsRes.totalMatching).toBeGreaterThan(containsRes.totalMatching);
  });

  it('applies cadastralCondition explicitly on demonstracao_parcelas_car', () => {
    const allDemo = territorialRepository.executeQuery({
      dataset: 'demonstracao_parcelas_car',
      operator: 'AND',
      pageSize: 50,
    });
    const filteredDemo = territorialRepository.executeQuery({
      dataset: 'demonstracao_parcelas_car',
      operator: 'AND',
      cadastralCondition: 'Em análise',
      pageSize: 50,
    });
    expect(filteredDemo.totalMatching).toBeGreaterThan(0);
    expect(filteredDemo.totalMatching).toBeLessThan(allDemo.totalMatching);
  });

  it('preserves exact filtered record count and GeoJSON geometry selection even when ID columns are omitted', () => {
    const fullQuery = {
      dataset: 'municipios_rj' as const,
      operator: 'AND' as const,
      mesoregion: 'Norte Fluminense',
    };
    const withoutIdProjection = {
      ...fullQuery,
      columns: ['areaHa'], // deliberately omit ibgeCode and name
    };

    const qFull = territorialRepository.executeQuery(fullQuery);
    const qProjected = territorialRepository.executeQuery(withoutIdProjection);
    expect(qProjected.totalMatching).toBe(qFull.totalMatching);
    expect(qProjected.totalMatching).toBeGreaterThan(0);
    expect(qProjected.totalMatching).toBeLessThan(92);

    const geoExport = territorialRepository.createExport(withoutIdProjection, 'geojson');
    const parsedFc = JSON.parse(String(geoExport.content)) as { features: unknown[] };
    expect(parsedFc.features.length).toBe(qFull.totalMatching);
  });

  it('generates genuine binary OOXML .xlsx ZIP archives (PK\\x03\\x04) with Dados & Proveniência sheets', () => {
    const exp = territorialRepository.createExport(
      {
        dataset: 'municipios_rj',
        operator: 'AND',
        mesoregion: 'Norte Fluminense',
        columns: ['ibgeCode', 'name', 'areaHa'],
      },
      'xlsx',
    );

    expect(exp.filename.endsWith('.xlsx')).toBe(true);
    expect(exp.mimeType).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(Buffer.isBuffer(exp.content)).toBe(true);

    const buf = exp.content as Buffer;
    // PKZIP local file header signature PK\x03\x04
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);
    expect(buf[2]).toBe(0x03);
    expect(buf[3]).toBe(0x04);

    // Central directory contains required OOXML parts
    const ascii = buf.toString('latin1');
    expect(ascii).toContain('[Content_Types].xml');
    expect(ascii).toContain('xl/workbook.xml');
    expect(ascii).toContain('xl/worksheets/sheet1.xml');
    expect(ascii).toContain('xl/worksheets/sheet2.xml');
  });

  it('creates real CSV exports with UTF-8 BOM', () => {
    const exp = territorialRepository.createExport(
      {
        dataset: 'municipios_rj',
        operator: 'AND',
        search: 'Campos',
        columns: ['ibgeCode', 'name', 'areaHa'],
        pageSize: 5,
      },
      'csv',
    );
    expect(exp.recordCount).toBeGreaterThanOrEqual(1);
    expect(exp.byteLength).toBeGreaterThan(30);
    const fetched = territorialRepository.getExport(exp.id);
    expect(fetched).not.toBeNull();
    expect(String(fetched?.content)).toContain('ibgeCode');
  });

  it('isolates manual GeoJSON uploads in quarantine (unverified), blocks PII, and rejects invalid geometries', () => {
    // 1. Invalid geometry (open ring + out-of-range longitude) must be rejected
    const rejected = territorialRepository.ingestGeoJsonToQuarantine({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { cod_imovel: 'INVALID-1' },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [250, -21.75],
                [-41.3, -21.75],
                [-41.3, -21.73],
              ],
            ],
          },
        },
      ],
    });
    expect(rejected.status).toBe('rejected');
    expect(rejected.acceptedCount).toBe(0);
    expect(rejected.rejectedCount).toBe(1);
    expect(rejected.validationErrors.length).toBeGreaterThan(0);

    // 2. Valid polygon with PII must enter quarantine as unverified (NEVER official) and strip PII
    const quarantined = territorialRepository.ingestGeoJsonToQuarantine({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {
            cod_imovel: 'RJ-3301009-TEST0001',
            cpf: '123.456.789-00',
            proprietario: 'Pessoa Teste',
            email: 'teste@example.com',
            campo_arbitrario_nao_listado: 'descartar',
          },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [-41.32, -21.75],
                [-41.3, -21.75],
                [-41.3, -21.73],
                [-41.32, -21.73],
                [-41.32, -21.75],
              ],
            ],
          },
        },
      ],
    });

    expect(quarantined.status).toBe('quarantined');
    expect(quarantined.classification).toBe('unverified');
    expect(quarantined.sha256).toHaveLength(64);
    expect(quarantined.acceptedCount).toBe(1);
    expect(quarantined.piiFieldsBlocked).toBe(3);
    expect(quarantined.strippedAttributesCount).toBe(1);
    expect(quarantined.geodesicAreaTotalHa).toBeGreaterThan(100);

    expect(territorialRepository.getGeoJsonByLayer('imported_user_geojson')?.features).toEqual([]);
    const layer = territorialRepository.previewBatch(quarantined.executionId);
    expect(layer).not.toBeNull();
    const props = (layer?.features[0]?.properties ?? {}) as Record<string, unknown>;
    expect(props.classification).toBe('unverified');
    expect(props.cpf).toBeUndefined();
    expect(props.proprietario).toBeUndefined();
    expect(props.email).toBeUndefined();
    expect(props.campo_arbitrario_nao_listado).toBeUndefined();
    expect(props.cod_imovel).toBe('RJ-3301009-TEST0001');
  });

  it('builds strictly parameterized PostGIS SQL with GiST spatial predicates and zero value interpolation', () => {
    const sql = buildParameterizedPostGisQuery({
      dataset: 'municipios_rj',
      operator: 'AND',
      search: "'; DROP TABLE territories_municipios; --",
      bbox: [-42.2, -22.5, -40.95, -21.15],
      spatialPredicate: 'contains',
      columns: ['ibgeCode', 'name'],
      page: 1,
      pageSize: 10,
    });

    expect(sql.text).toContain('ST_CoveredBy(geom, ST_MakeEnvelope(');
    expect(sql.text).not.toContain('DROP TABLE');
    expect(sql.values).toContain("%'; DROP TABLE territories_municipios; --%");
  });
});

describe('Terra CAR — HTTP API Strict Contracts & Admin Security Boundary', () => {
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/v1', createApiRouter());
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('strictly rejects unknown query parameters with HTTP 400', async () => {
    const res = await fetch(`${baseUrl}/api/v1/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dataset: 'municipios_rj',
        operator: 'AND',
        unsupportedFilterKey: 'should-fail',
      }),
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('INVALID_QUERY_INPUT');
  });

  it('blocks non-admin callers from publishing quarantined datasets (fail-closed HTTP 403)', async () => {
    const prevToken = process.env.TERRACAR_ADMIN_TOKEN;
    delete process.env.TERRACAR_ADMIN_TOKEN;

    try {
      // 1. Fails closed when env token is not set
      const resUnset = await fetch(`${baseUrl}/api/v1/admin/ingestions/ing_fake/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TerraCAR-Admin-Token': 'anything' },
        body: JSON.stringify({ reviewedBy: 'Teste' }),
      });
      expect(resUnset.status).toBe(403);

      // 2. Rejects wrong token when env token IS set
      process.env.TERRACAR_ADMIN_TOKEN = 'test-admin-secret-inova-car';
      const resWrong = await fetch(`${baseUrl}/api/v1/admin/ingestions/ing_fake/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TerraCAR-Admin-Token': 'wrong-token' },
        body: JSON.stringify({ reviewedBy: 'Teste' }),
      });
      expect(resWrong.status).toBe(403);

      // 3. Allows legitimate admin promotion on a real quarantined execution
      const qRec = territorialRepository.ingestGeoJsonToQuarantine({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: { cod_imovel: 'RJ-ADMIN-PROMOTE-1' },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [-41.5, -21.8],
                  [-41.48, -21.8],
                  [-41.48, -21.78],
                  [-41.5, -21.78],
                  [-41.5, -21.8],
                ],
              ],
            },
          },
        ],
      });

      const resOk = await fetch(`${baseUrl}/api/v1/admin/ingestions/${qRec.executionId}/publish`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-TerraCAR-Admin-Token': 'test-admin-secret-inova-car',
        },
        body: JSON.stringify({
          reviewedBy: 'Curadoria InovaCAR',
          attestedClassification: 'third_party_authorized',
          reviewNotes: 'Validado em teste automatizado.',
        }),
      });
      expect(resOk.status).toBe(200);
      const promoted = (await resOk.json()) as { status: string; execution: { classification: string } };
      expect(promoted.status).toBe('published');
      expect(promoted.execution.classification).toBe('third_party_authorized');
    } finally {
      if (prevToken === undefined) delete process.env.TERRACAR_ADMIN_TOKEN;
      else process.env.TERRACAR_ADMIN_TOKEN = prevToken;
    }
  });
});

describe('Terra CAR — Deterministic Regulatory Knowledge Base', () => {
  it('finds verified Forest Code entries for APP and Reserva Legal', () => {
    const results = searchKnowledgeBase('Reserva Legal');
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((r) => r.legalProvision.includes('12.651'))).toBe(true);
  });

  it('finds LGPD / LAI governance entries', () => {
    const results = searchKnowledgeBase('LGPD');
    expect(results.length).toBeGreaterThan(0);
  });
});

describe('Terra CAR — Reversible 3D Narrative Timeline & Polygonal Parcel', () => {
  it('links all five chapters to visible anchors without gaps or overlaps', () => {
    const ids = ['origem', 'territorio', 'floresta', 'camadas', 'futuro'];
    expect(NARRATIVE_MOVEMENTS.map(m => m.id)).toEqual(ids);
    NARRATIVE_MOVEMENTS.forEach((m, i) => {
      expect(m.start).toBe(i ? NARRATIVE_MOVEMENTS[i - 1].end : 0);
      const frame = evaluateNarrativeTimeline(m.anchor, false);
      expect(frame.movement.id).toBe(m.id);
      expect(frame.editorialOpacity).toBe(1);
    });
    expect(NARRATIVE_MOVEMENTS.at(-1)?.end).toBe(1);
  });

  it('produces identical deterministic state regardless of evaluation order (strict reversibility)', () => {
    const samples = [0.02, 0.28, 0.49, 0.72, 0.96];
    const forward = samples.map((t) => evaluateNarrativeTimeline(t, false));
    const reversed = [...samples].reverse().map((t) => evaluateNarrativeTimeline(t, false)).reverse();

    expect(reversed).toEqual(forward);
    expect(forward[0].movementIndex).toBe(0);
    expect(forward[0].boundaryReveal).toBe(0);
    expect(forward[2].movementIndex).toBe(2);
    expect(forward[3].movement.id).toBe('camadas');
    expect(forward[3].boundaryReveal).toBe(1);
    expect(forward[4].movement.id).toBe('futuro');
    expect(forward[4].boundaryReveal).toBe(0);
  });

  it('descends from clouds to the river without an aerial pullback', () => {
    for (const mobile of [false,true]) {
      let height = Infinity;
      for (let i = 0; i <= 500; i++) {
        const [x,y,z] = evaluateNarrativeTimeline(i / 500, mobile).cameraPos;
        expect(y).toBeLessThan(height);
        height = y;
        if(i===500){
          expect(y).toBeLessThan(10);
          expect(Math.abs(x-river(z))).toBeLessThan(4);
        }
      }
    }
  });

  it('keeps the flight above the valley and the water level on both viewports', () => {
    for (const mobile of [false, true]) {
      for (let i = 0; i <= 500; i++) {
        const { cameraPos: [x, y, z] } = evaluateNarrativeTimeline(i / 500, mobile);
        expect(y - elevation(x, z)).toBeGreaterThan(2);
        expect(elevation(river(z), z)).toBe(0);
      }
    }
  });

  it('frames mobile viewports independently from desktop to prevent headline-parcel overlap', () => {
    const desktop = evaluateNarrativeTimeline(0.1, false);
    const mobile = evaluateNarrativeTimeline(0.1, true);
    expect(mobile.cameraPos[2]).toBeGreaterThan(desktop.cameraPos[2]);
    expect(mobile.cameraTarget[1]).toBeLessThan(desktop.cameraTarget[1]);
  });

  it('defines a non-square irregular rural parcel polygon with continuous heightfield', () => {
    expect(PARCEL_POLYGON_2D.length).toBeGreaterThanOrEqual(8);
    expect(isPointInParcel(0, 0)).toBe(true);
    expect(isPointInParcel(4.1, 4.1)).toBe(false);
    expect(signedParcelDistance(0, 0)).toBeGreaterThan(2);
    expect(signedParcelDistance(4.1, 4.1)).toBeLessThan(0);
    expect(Number.isFinite(groundHeightAt(0, 0))).toBe(true);
  });

  it('clamps out-of-bounds progress cleanly to [0, 1]', () => {
    const start = evaluateNarrativeTimeline(-0.5, false);
    const end = evaluateNarrativeTimeline(2.4, false);
    expect(start.progress).toBe(0);
    expect(start.movementIndex).toBe(0);
    expect(end.progress).toBe(1);
    expect(end.movementIndex).toBe(4);
  });
});
