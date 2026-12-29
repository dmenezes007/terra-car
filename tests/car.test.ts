import pg from 'pg';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import app from '../api/terra.ts';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

let server: Server;
let root: string;
beforeEach(async () => {
  vi.stubEnv('DATABASE_URL', 'postgres://localhost/fixture');
  await new Promise<void>(resolve => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  root = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api/v1/car';
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await new Promise<void>(resolve => server.close(() => resolve()));
});

it('entrega o catálogo publicado pela função da Vercel', async () => {
  const rows = [{id: 'teste', coverage: []}];
  const query = vi.spyOn(pg.Pool.prototype, 'query').mockImplementation(async () => ({rows}));
  const res = await fetch(root + '/catalog');
  expect(await res.json()).toEqual({snapshots: rows});
  expect(query.mock.calls[0][0]).toContain('published_at IS NOT NULL');
});

it('consulta o polígono no PostGIS e aplica o cursor da página', async () => {
  const area = {type: 'Polygon', coordinates: [[[0,0],[1,0],[1,1],[0,0]]]};
  const query = vi.spyOn(pg.Pool.prototype, 'query')
    .mockImplementationOnce(async () => ({rows: [{valid: true, available: true}]}))
    .mockImplementationOnce(async () => ({rows: [{id: '7'}]}));
  const res = await fetch(root + '/query', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({area, snapshot: 'teste', theme: 'imoveis', after: '5', relation: 'inside'}),
  });
  expect(await res.json()).toEqual({items: [{id: '7'}], next: null});
  expect(query).toHaveBeenLastCalledWith(expect.stringContaining('ST_CoveredBy'),
    ['teste','imoveis',JSON.stringify(area),'5',101]);
});

it('impede a entrega de tiles de edições não publicadas', async () => {
  const query = vi.spyOn(pg.Pool.prototype, 'query').mockImplementation(async () => ({rowCount: 0}));
  const res = await fetch(root + '/tiles/teste/imoveis/8/96/144.mvt');
  expect(res.status).toBe(404);
  expect(query).toHaveBeenCalledTimes(1);
});

it('retorna 503 sem edições publicadas, mesmo com conexão configurada', async () => {
  vi.spyOn(pg.Pool.prototype, 'query').mockImplementation(async () => ({rows:[{snapshots:0, features:'0'}]}));
  const res = await fetch(root + '/readiness');
  expect(res.status).toBe(503);
  expect((await res.json()).ready).toBe(false);
});

it('rejeita um anel vazio antes de chamar o banco', async () => {
  const query = vi.spyOn(pg.Pool.prototype, 'query');
  const res = await fetch(root + '/query', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({snapshot:'teste',theme:'imoveis',area:{type:'Polygon',coordinates:[[]]}}),
  });
  expect(res.status).toBe(400);
  expect(query).not.toHaveBeenCalled();
});
