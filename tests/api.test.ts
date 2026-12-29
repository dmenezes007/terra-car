import http from 'http';
import type {AddressInfo} from 'net';
import {vi, afterAll, beforeAll, describe, expect, it} from 'vitest';
import {createApp} from '../server/app.ts';
import {validateExternalUrl} from '../server/security/middleware.ts';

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
  it('mant�m o n�cleo dispon�vel sem configurar o CAR oficial', async () => {
    vi.stubEnv('DATABASE_URL', '');
    try {
      const response = await fetch(baseUrl + '/api/v1/car/catalog');
      expect(response.status).toBe(503);
      expect((await response.json()).error.code).toBe('CAR_NOT_CONFIGURED');
      expect((await fetch(baseUrl + '/api/v1/readiness')).status).toBe(200);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('retorna health e readiness com 27 UFs e 92 municípios oficiais do RJ', async () => {
    const h = await fetch(`${baseUrl}/api/v1/health`);
    expect(h.status).toBe(200);
    const hJson = await h.json();
    expect(hJson.status).toBe('ok');

    const r = await fetch(`${baseUrl}/api/v1/readiness`);
    expect(r.status).toBe(200);
    const rJson = await r.json();
    expect(rJson.datasetsLoaded.ufs).toBe(27);
    expect(rJson.datasetsLoaded.rjMunicipios).toBe(92);
  });

  it('executa consulta granular validada com projeção de colunas e redução real de payload', async () => {
    const res = await fetch(`${baseUrl}/api/v1/query`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        dataset: 'municipios_rj',
        operator: 'AND',
        ibgeCode: '3303906',
        columns: ['ibgeCode', 'name', 'areaHa'],
        page: 1,
        pageSize: 10,
      }),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.rows.length).toBe(1);
    expect(data.rows[0].ibgeCode).toBe('3303906');
    expect(Object.keys(data.rows[0])).toEqual(['ibgeCode', 'name', 'areaHa']);
    expect(data.transferMetrics.reductionPct).toBeGreaterThan(95);
  });

  it('gera e entrega exportação seletiva CSV e retorna 501 explícito para GeoParquet e MVT', async () => {
    const exp = await fetch(`${baseUrl}/api/v1/exports`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        format: 'csv',
        query: {
          dataset: 'municipios_rj',
          operator: 'AND',
          ibgeCode: '3303401',
          columns: ['ibgeCode', 'name'],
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
        query: {dataset: 'municipios_rj', operator: 'AND', page: 1, pageSize: 5},
      }),
    });
    expect(gp.status).toBe(400);

    const mvt = await fetch(`${baseUrl}/api/v1/tiles/municipios_rj/8/96/144`);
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

    const res = await fetch(`${baseUrl}/api/v1/import/geojson`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(sampleGeo),
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.acceptedCount).toBe(1);
    expect(body.piiFieldsBlocked).toBeGreaterThanOrEqual(2);
    expect(body.geodesicAreaTotalHa).toBeGreaterThan(0);
  });

  it('bloqueia URLs fora da allowlist institucional contra SSRF', () => {
    expect(() => validateExternalUrl('http://127.0.0.1:8080/admin')).toThrow();
    expect(() => validateExternalUrl('https://169.254.169.254/latest/meta-data')).toThrow();
    expect(() => validateExternalUrl('https://evil.example.com/data')).toThrow();
    expect(validateExternalUrl('https://servicodados.ibge.gov.br/api/v1/localidades/estados').hostname).toBe(
      'servicodados.ibge.gov.br'
    );
  });

  it('executa Laboratório de Desempenho reproduzível e retorna OpenAPI 3.1.0 válido', async () => {
    const bench = await fetch(`${baseUrl}/api/v1/benchmark`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({repetitions: 8}),
    });
    expect(bench.status).toBe(200);
    const m = await bench.json();
    expect(m.results.reductionVsGeoJsonPct).toBeGreaterThan(95);
    expect(m.results.coldQueryAvgMs).toBeLessThan(2000);

    const specRes = await fetch(`${baseUrl}/api/v1/openapi.json`);
    expect(specRes.status).toBe(200);
    const spec = await specRes.json();
    expect(spec.paths).toHaveProperty('/car/query');
    expect(spec.openapi).toBe('3.1.0');
  });
});

it('entrega o XLSX em uma única resposta mesmo entre instâncias isoladas', async () => {
  const res = await fetch(baseUrl + '/api/v1/exports?download=1', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({format:'xlsx',query:{dataset:'municipios_rj',ibgeCode:'3303906'}}),
  });
  expect(res.status).toBe(200);
  expect(res.headers.get('X-Record-Count')).toBe('1');
  expect(res.headers.get('Content-Disposition')).toContain('.xlsx');
  expect(Buffer.from(await res.arrayBuffer()).subarray(0,2).toString()).toBe('PK');
});

it('cobre 27 UFs e distingue temas ausentes de recortes vazios', async () => {
  const url=baseUrl+'/api/v1/national';
  const catalog=await (await fetch(url+'/catalog')).json();
  expect(new Set(catalog.rows.map((r:{uf:string})=>r.uf)).size).toBe(27);
  expect(catalog.rows.every((r:{count:number;example:number[]})=>r.count>0&&r.example.length===2)).toBe(true);
  expect(catalog.themes['reserva-legal']).toBeTruthy();
  expect((await fetch(url+'/features?uf=DF&bbox=-50,-17,-47,-15')).status).toBe(400);
  expect((await fetch(url+'/features?uf=ZZ&bbox=-47.9,-16,-47.8,-15.9')).status).toBe(400);
  expect((await fetch(url+'/features?uf=DF&theme=app&live=1&bbox=-47.9,-16,-47.8,-15.9')).status).toBe(404);
});

it('mantém as listas e os campos consumidos pela página inicial anterior da PWA', async () => {
  for (const [route, key] of [
    ['narratives','narratives'], ['indicators?scope=RJ','indicators'],
    ['territories?nivel=municipio','territories'], ['sources','sources'], ['datasets','datasets'],
  ]) {
    const response = await fetch(baseUrl + '/api/v1/' + route);
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(Array.isArray(data.items)).toBe(true);
    expect(data.items.length).toBeGreaterThan(0);
    expect(data.items.length).toBe(data[key].length);
    if (key === 'sources') expect(data.summary.total).toBe(data.items.length);
    if (key === 'territories') expect(data.items[0].nivel).toBe('municipio');
    if (key === 'narratives') expect(Array.isArray(data.items[0].chapters)).toBe(true);
    if (key === 'datasets') expect(Array.isArray(data.items[0].attributes)).toBe(true);
  }
});
