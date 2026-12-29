import {buildOoxmlXlsx} from '../exports/ooxmlXlsx.ts';
import {Router, type Request, type Response, type NextFunction} from 'express';
import {observability} from '../observability/logger.ts';
import pg from 'pg';
import {z} from 'zod';

export const carRouter = Router();
const theme = z.enum(['imoveis', 'app', 'reserva-legal', 'vegetacao-nativa']);
const snapshot = z.string().regex(/^[a-z0-9-]{1,64}$/);
const position = z.tuple([z.number().min(-180).max(180), z.number().min(-85.0511).max(85.0511)]);
const ring = z.array(position).min(4).max(300).refine((points) => {
  if (points.length < 4) return false;
  const [x, y] = points[0];
  const end = points[points.length - 1];
  return end[0] === x && end[1] === y;
});
const selection = z.object({
  snapshot,
  theme,
  area: z.object({type: z.literal('Polygon'), coordinates: z.tuple([ring])}),
  relation: z.enum(['intersects', 'inside']).default('intersects'),
  format: z.enum(['geojson','xlsx']).default('geojson'),
  clip: z.boolean().default(false),
  after: z.string().regex(/^\d{1,18}$/).default('0'),
});
let pool: pg.Pool | undefined;

function route(fn: (db: pg.Pool, req: Request, res: Response) => Promise<unknown>) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!process.env.DATABASE_URL) {
      res.status(503).json({error: {code: 'CAR_NOT_CONFIGURED', message: 'A base oficial do CAR ainda não foi conectada.'}});
      return;
    }
    if (!pool) {
      pool = new pg.Pool({
        connectionString: process.env.DATABASE_URL,
        max: 4,
        statement_timeout: 12000,
        connectionTimeoutMillis: 5000,
        idleTimeoutMillis: 10000,
      });
      pool.on('error', (error: Error) => observability.log('error', 'car_postgis_connection_error', {name: error.name}));
    }
    try {
      await fn(pool, req, res);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({error: {code: 'INVALID_CAR_REQUEST', message: 'Parâmetros geoespaciais inválidos.'}});
        return;
      }
      observability.log('error', 'car_query_failed', {route: req.route?.path});
      res.status(503).json({error: {code: 'CAR_UNAVAILABLE', message: 'Base do CAR temporariamente indisponível.'}});
    }
  };
}

carRouter.get('/readiness', route(async (db, _req, res) => {
  const {rows: [state]} = await db.query(`
    SELECT postgis_lib_version() AS postgis, count(distinct s.id)::int AS snapshots,
      coalesce(sum(c.feature_count),0)::bigint::text AS features
    FROM car_snapshot s JOIN car_coverage c ON c.snapshot=s.id
    WHERE s.published_at IS NOT NULL AND c.feature_count>0
      AND EXISTS (SELECT 1 FROM car_feature f WHERE f.snapshot=c.snapshot AND f.theme=c.theme AND f.uf=c.uf)
  `);
  res.setHeader('Cache-Control', 'no-store');
  res.status(state.snapshots > 0 ? 200 : 503).json({...state, ready: state.snapshots > 0});
}));

carRouter.get('/catalog', route(async (db, _req, res) => {
  const {rows} = await db.query(`
    SELECT s.id, s.reference_date::text AS date, json_agg(json_build_object(
      'uf',c.uf,'theme',c.theme,'count',c.feature_count,'source',c.source_url,'bounds',c.bounds
    ) ORDER BY c.uf,c.theme) AS coverage
    FROM car_snapshot s JOIN car_coverage c ON s.id=c.snapshot
    WHERE s.published_at IS NOT NULL
    GROUP BY s.id ORDER BY s.reference_date DESC,s.id DESC
  `);
  res.json({snapshots: rows});
}));

carRouter.get('/compare', route(async (db, req, res) => {
  const query = z.object({
    theme,
    uf: z.string().regex(/^[A-Z]{2}$/),
    otherUf: z.string().regex(/^[A-Z]{2}$/).optional(),
  }).parse(req.query);
  const {rows} = await db.query(`
    SELECT c.snapshot,s.reference_date::text AS date,c.uf,c.feature_count AS count
    FROM car_coverage c JOIN car_snapshot s ON s.id=c.snapshot
    WHERE s.published_at IS NOT NULL AND c.theme=$1 AND c.uf=ANY($2::text[])
    ORDER BY s.reference_date,s.id,c.uf
  `, [query.theme, [query.uf, query.otherUf ?? query.uf]]);
  res.json({items: rows});
}));

carRouter.get('/tiles/:snapshot/:layer/:z/:x/:y.mvt', route(async (db, req, res) => {
  const tile = z.object({
    snapshot,
    layer: z.union([theme, z.literal('densidade')]),
    z: z.coerce.number().int().min(0).max(20),
    x: z.coerce.number().int().nonnegative(),
    y: z.coerce.number().int().nonnegative(),
  }).parse(req.params);
  if (tile.x >= 2 ** tile.z || tile.y >= 2 ** tile.z) return res.sendStatus(400);
  const published = await db.query('SELECT 1 FROM car_snapshot WHERE id=$1 AND published_at IS NOT NULL', [tile.snapshot]);
  if (!published.rowCount) return res.sendStatus(404);
  const density = tile.layer === 'densidade';
  if (!density && tile.z < 8) return res.status(204).end();

  const {rows: [row]} = await db.query(density && tile.z <= 7 ? `
    WITH bounds AS (SELECT ST_TileEnvelope($1,$2,$3) AS geom), tile_rows AS (
      SELECT d.count,
        ST_AsMVTGeom(ST_SetSRID(ST_MakePoint(
          ST_XMin(geom)+(d.col+0.5)*(ST_XMax(geom)-ST_XMin(geom))/8,
          ST_YMax(geom)-(d.row+0.5)*(ST_YMax(geom)-ST_YMin(geom))/8
        ),3857),geom) AS geom
      FROM car_density d CROSS JOIN bounds
      WHERE d.snapshot=$4 AND d.z=$1 AND d.x=$2 AND d.y=$3
    ) SELECT ST_AsMVT(tile_rows,'car') AS tile FROM tile_rows
  ` : density ? `
    WITH bounds AS (SELECT ST_TileEnvelope($1,$2,$3) AS geom),
    points AS (
      SELECT floor((ST_X(f.point3857)-ST_XMin(b.geom))/(ST_XMax(b.geom)-ST_XMin(b.geom))*8) AS x,
             floor((ST_Y(f.point3857)-ST_YMin(b.geom))/(ST_YMax(b.geom)-ST_YMin(b.geom))*8) AS y,
             b.geom
      FROM car_feature f CROSS JOIN bounds b
      WHERE f.snapshot=$4 AND f.theme='imoveis' AND f.point3857 && b.geom
        AND ST_X(f.point3857)<ST_XMax(b.geom) AND ST_Y(f.point3857)<ST_YMax(b.geom)
    ), tile_rows AS (
      SELECT count(*)::integer AS count,
        ST_AsMVTGeom(ST_SetSRID(ST_MakePoint(
          ST_XMin(geom)+(x+0.5)*(ST_XMax(geom)-ST_XMin(geom))/8,
          ST_YMin(geom)+(y+0.5)*(ST_YMax(geom)-ST_YMin(geom))/8
        ),3857),geom) AS geom
      FROM points GROUP BY x,y,geom
    ) SELECT ST_AsMVT(tile_rows,'car') AS tile FROM tile_rows
  ` : `
    WITH bounds AS (SELECT ST_TileEnvelope($1,$2,$3) AS geom),
    tile_rows AS (
      SELECT f.id,f.uf,f.municipality,f.status,
        ST_AsMVTGeom(ST_SimplifyPreserveTopology(f.geom3857,(ST_XMax(b.geom)-ST_XMin(b.geom))/4096),b.geom) AS geom
      FROM car_feature f CROSS JOIN bounds b
      WHERE f.snapshot=$4 AND f.theme=$5
        AND f.geom3857 && ST_TileEnvelope($1,$2,$3,margin=>0.0625)
    ) SELECT ST_AsMVT(tile_rows,'car',4096,'geom','id') AS tile FROM tile_rows
  `, density ? [tile.z,tile.x,tile.y,tile.snapshot] : [tile.z,tile.x,tile.y,tile.snapshot,tile.layer]);
  res.set('Cache-Control', 'public, max-age=3600, s-maxage=86400');
  res.type('application/vnd.mapbox-vector-tile').send(row.tile);
}));

carRouter.post(['/query', '/export'], route(async (db, req, res) => {
  const input = selection.parse(req.body);
  const geometry = JSON.stringify(input.area);
  const {rows: [shape]} = await db.query(
    `SELECT ST_IsValid(g) AND ST_Area(g)>0 AS valid,
      (SELECT reference_date::text FROM car_snapshot WHERE id=$2) AS date,
      (SELECT source_url FROM car_coverage WHERE snapshot=$2 AND theme=$3 ORDER BY uf LIMIT 1) AS source,
      EXISTS (SELECT 1 FROM car_coverage c JOIN car_snapshot s ON c.snapshot=s.id
        WHERE c.snapshot=$2 AND c.theme=$3 AND s.published_at IS NOT NULL) AS available
      FROM (SELECT ST_SetSRID(ST_GeomFromGeoJSON($1),4326) AS g) a`,
    [geometry, input.snapshot, input.theme],
  );
  if (!shape.valid) return res.status(422).json({error: {message: 'Desenhe um polígono simples e com área positiva.'}});
  if (!shape.available) return res.status(404).json({error: {message: 'O tema não tem cobertura publicada nesta edição.'}});
  const exporting = req.path === '/export';
  const limit = exporting ? 5000 : 100;
  const area = 'ST_SetSRID(ST_GeomFromGeoJSON($3),4326)';
  const predicate = input.relation === 'inside' ? 'ST_CoveredBy(f.geom,a.geom)' : 'ST_Intersects(f.geom,a.geom)';
  const geom = input.clip ? 'ST_Intersection(f.geom,a.geom)' : 'f.geom';
  const {rows} = await db.query(`
    WITH area AS (SELECT ${area} AS geom)
    SELECT f.id::text, f.public_id AS "publicId", f.uf, f.municipality, f.status
      ${exporting && input.format === 'geojson' ? `, ST_AsGeoJSON(${geom})::json AS geometry` : ''}
    FROM car_feature f CROSS JOIN area a
    WHERE f.snapshot=$1 AND f.theme=$2 AND f.id>$4 AND ${predicate}
    ORDER BY f.id LIMIT $5
  `, [input.snapshot,input.theme,geometry,exporting ? '0' : input.after,limit+1]);

  if (exporting) {
    if (rows.length > limit) return res.status(422).json({error: {message: 'A exportação excede 5.000 registros. Reduza a área para exportar a seleção completa.'}});
    if (input.format === 'xlsx') {
      const file = buildOoxmlXlsx({
        dataset: input.theme, columns: ['id','publicId','uf','municipality','status'],
        rows, totalMatching: rows.length, spatialPredicate: input.relation,
        provenance: {
          institution: 'SICAR', dataset: input.theme, version: input.snapshot,
          referenceDate: shape.date, retrievedAt: new Date().toISOString(),
          license: 'Consultar a fonte de cada UF no catálogo', classification: 'official',
          methodology: 'Seleção espacial PostGIS em EPSG:4326',
          transformations: ['Projeção tabular sem geometrias'],
          limitations: ['Cadastros declaratórios. A origem indicada corresponde à primeira UF do tema.'],
          officialUrl: shape.source,
        },
      });
      if (file.length > 4_000_000) return res.status(422).json({error: {message: 'Reduza a seleção para até 4 MB.'}});
      return res.attachment(`terra-car-${input.theme}-${input.snapshot}.xlsx`).send(file);
    }
    const body = JSON.stringify({type:'FeatureCollection', features:rows.map(({geometry: g, ...properties}) => ({
      type:'Feature', id:properties.id, geometry:g, properties,
    }))});
    if (Buffer.byteLength(body) > 4_000_000) return res.status(422).json({error: {message: 'O arquivo excede 4 MB. Reduza a área para exportar a seleção completa.'}});
    res.attachment(`terra-car-${input.theme}-${input.snapshot}.geojson`).type('application/geo+json');
    return res.send(body);
  }
  const items = rows.slice(0,limit);
  res.json({items, next: rows.length > limit ? items.at(-1)?.id : null});
}));
