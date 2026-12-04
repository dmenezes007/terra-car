import http from 'http';
import type {AddressInfo} from 'net';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {createApp} from '../server.ts';
import {assertSafeExternalUrl} from '../server/security/middleware.ts';

let server: http.Server;
let baseUrl = '';

beforeAll(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const {port} = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('Terra CAR API v1 — Contratos, Segurança e Desempenho', () => {
  it('retorna health e readiness com 27 UFs e 92 municípios oficiais do RJ', async () => {
    const h = await fetch(`${baseUrl}/api/v1/health`);
    expect(h.status).toBe(200);
    const hJson = await h.json();
    expect(hJson.status).toBe('ok');

    const r = await fetch(`${baseUrl}/api/v1/readiness`);
    expect(r.status).toBe(200);
    const rJson = await r.json();
    expect(rJson.officialSnapshotsLoaded.ufs).toBe(27);
    expect(rJson.officialSnapshotsLoaded.rjMunicipalities).toBe(92);
  });

  it('executa consulta granular validada com projeção de colunas e redução real de payload', async () => {
    const res = await fetch(`${baseUrl}/api/v1/query`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        dataset: 'rj-municipios',
        combinator: 'AND',
        filters: {municipio: 'Petrópolis'},
        columns: ['codigoIbge', 'nome', 'areaTerritorialHa'],
        page: 1,
        pageSize: 10,
      }),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.items.length).toBe(1);
    expect(data.items[0].codigoIbge).toBe('3303906');
    expect(Object.keys(data.items[0])).toEqual(['codigoIbge', 'nome', 'areaTerritorialHa']);
    expect(data.telemetry.estimatedReductionPct).toBeGreaterThan(95);
  });

  it('gera e entrega exportação seletiva CSV e retorna 501 explícito para GeoParquet e MVT', async () => {
    const exp = await fetch(`${baseUrl}/api/v1/exports`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        format: 'csv',
        query: {
          dataset: 'rj-municipios',
          combinator: 'AND',
          filters: {municipio: 'Nova Friburgo'},
          columns: ['codigoIbge', 'nome'],
          page: 1,
          pageSize: 10,
        },
      }),
    });
    expect(exp.status).toBe(201);
    const job = await exp.json();
    expect(job.recordCount).toBe(1);

    const dl = await fetch(`${baseUrl}${job.downloadUrl}`);
    expect(dl.status).toBe(200);
    const csv = await dl.text();
    expect(csv).toContain('3303401');

    const gp = await fetch(`${baseUrl}/api/v1/exports`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        format: 'geoparquet',
        query: {dataset: 'rj-municipios', combinator: 'AND', filters: {}, page: 1, pageSize: 5},
      }),
    });
    expect(gp.status).toBe(501);

    const mvt = await fetch(`${baseUrl}/api/v1/tiles/rj-municipios/8/96/144`);
    expect(mvt.status).toBe(501);
  });

  it('remove automaticamente campos pessoais (LGPD) ao importar GeoJSON oficial SICAR', async () => {
    const sampleGeo = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {
            cod_imovel: 'RJ-3303906-TESTE',
            municipio: 'Petrópolis',
            cpf_titular: '000.000.000-00',
            nome_proprietario: 'Dado Pessoal Removível',
            num_area: 12.5,
          },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [-43.18, -22.51],
                [-43.17, -22.51],
                [-43.17, -22.5],
                [-43.18, -22.5],
                [-43.18, -22.51],
              ],
            ],
          },
        },
      ],
    };

    const res = await fetch(`${baseUrl}/api/v1/imports/sicar`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({fileName: 'teste_petropolis.geojson', geojson: sampleGeo}),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.importedCount).toBe(1);
    expect(body.strippedPiiFields).toContain('cpf_titular');
    expect(body.totalGeodesicHa).toBeGreaterThan(0);
  });

  it('bloqueia URLs fora da allowlist institucional contra SSRF', () => {
    expect(() => assertSafeExternalUrl('http://127.0.0.1:8080/admin')).toThrow();
    expect(() => assertSafeExternalUrl('https://169.254.169.254/latest/meta-data')).toThrow();
    expect(() => assertSafeExternalUrl('https://evil.example.com/data')).toThrow();
    expect(assertSafeExternalUrl('https://servicodados.ibge.gov.br/api/v1/localidades/estados').hostname).toBe(
      'servicodados.ibge.gov.br'
    );
  });

  it('executa Laboratório de Desempenho reproduzível e retorna OpenAPI 3.1.0 válido', async () => {
    const bench = await fetch(`${baseUrl}/api/v1/benchmark/run`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({repetitions: 8}),
    });
    expect(bench.status).toBe(200);
    const m = await bench.json();
    expect(m.results.byteReductionPct).toBeGreaterThan(95);
    expect(m.results.granularP95Ms).toBeLessThan(2000);

    const specRes = await fetch(`${baseUrl}/api/v1/openapi.json`);
    expect(specRes.status).toBe(200);
    const spec = await specRes.json();
    expect(spec.openapi).toBe('3.1.0');
  });
});
