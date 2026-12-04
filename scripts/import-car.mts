import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {dirname, resolve} from 'node:path';
import {createInterface} from 'node:readline';
import pg from 'pg';
import {z} from 'zod';

const manifestSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,64}$/),
  referenceDate: z.iso.date(),
  datasets: z.array(z.object({
    uf: z.enum(['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']),
    theme: z.enum(['imoveis','app','reserva-legal','vegetacao-nativa']),
    sourceUrl: z.url({protocol: /^https$/}),
    file: z.string().min(1),
    expectedCount: z.number().int().nonnegative().optional(),
    fields: z.object({publicId: z.string().optional(), municipality: z.string().optional(), status: z.string().optional()}).default({}),
  })).min(1),
});

const [manifestPath] = process.argv.slice(2);
if (!manifestPath || !process.env.DATABASE_URL) {
  throw new Error('Informe o manifesto e configure DATABASE_URL.');
}

const manifest = manifestSchema.parse(JSON.parse(await readFile(manifestPath, 'utf8')));
const datasetKeys = manifest.datasets.map(({uf, theme}) => `${uf}/${theme}`);
if (new Set(datasetKeys).size !== datasetKeys.length) throw new Error('O manifesto repete um par UF/tema.');
const hash = createHash('sha256').update(JSON.stringify(manifest)).digest('hex');
const pool = new pg.Pool({connectionString: process.env.DATABASE_URL});
const connection = await pool.connect();

try {
  await connection.query(await readFile(new URL('../infra/car-schema.sql', import.meta.url), 'utf8'));
  await connection.query('SELECT pg_advisory_lock(hashtextextended($1,0))', [manifest.id]);
  await connection.query(`INSERT INTO car_snapshot(id, reference_date, published_at, manifest_hash)
    VALUES ($1, $2, NULL, $3) ON CONFLICT (id) DO NOTHING`, [manifest.id, manifest.referenceDate, hash]);
  const {rows: [snapshot]} = await connection.query('SELECT published_at, manifest_hash FROM car_snapshot WHERE id=$1', [manifest.id]);
  if (snapshot.published_at) throw new Error('A edição já foi publicada. Use um novo identificador.');
  if (snapshot.manifest_hash !== hash) throw new Error('O manifesto difere do usado para iniciar esta edição.');
  for (const dataset of manifest.datasets) {
    const key = [manifest.id, dataset.uf, dataset.theme];
    const complete = await connection.query('SELECT 1 FROM car_coverage WHERE snapshot=$1 AND uf=$2 AND theme=$3', key);
    if (complete.rowCount) continue;
    await connection.query('BEGIN');
    await connection.query('INSERT INTO car_coverage(snapshot, uf, theme, source_url) VALUES ($1, $2, $3, $4)', [...key, dataset.sourceUrl]);
    const lines = createInterface({input: createReadStream(resolve(dirname(manifestPath), dataset.file)), crlfDelay: Infinity});
    let batch: unknown[] = [];
    let count = 0;
    async function flush() {
      if (!batch.length) return;
      const result = await connection.query(`
        INSERT INTO car_feature(snapshot,uf,theme,public_id,municipality,status,geom)
        SELECT $1,$2,$3,public_id,municipality,status,geom
        FROM (
          SELECT public_id,municipality,status,
            ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(geometry),4326)),3)) AS geom
          FROM jsonb_to_recordset($4::jsonb) AS t(public_id text,municipality text,status text,geometry jsonb)
        ) AS validated
        WHERE NOT ST_IsEmpty(geom) AND ST_XMin(geom) >= -180 AND ST_XMax(geom) <= 180
          AND ST_YMin(geom) >= -85.0511 AND ST_YMax(geom) <= 85.0511
      `, [...key, JSON.stringify(batch)]);
      if (result.rowCount !== batch.length) throw new Error(`Geometria vazia ou fora do domínio no arquivo ${dataset.file}`);
      count += batch.length;
      batch = [];
    }
    for await (const line of lines) {
      const json = line.replace(/^\x1e/, '').trim();
      if (!json) continue;
      const {type, geometry, properties} = JSON.parse(json);
      if (type !== 'Feature' || !['Polygon', 'MultiPolygon'].includes(geometry?.type)) throw new Error(`Feição inválida em ${dataset.file}`);
      const field = (name?: string) => {
        const value = name && properties?.[name];
        return typeof value === 'string' || typeof value === 'number' ? String(value).slice(0, 150) : null;
      };
      batch.push({geometry, public_id: field(dataset.fields.publicId), municipality: field(dataset.fields.municipality), status: field(dataset.fields.status)});
      if (batch.length === 500) await flush();
    }
    await flush();
    if (dataset.expectedCount !== undefined && count !== dataset.expectedCount) {
      throw new Error(`Contagem de ${dataset.uf}/${dataset.theme}: ${count} de ${dataset.expectedCount} registros esperados.`);
    }
    await connection.query('UPDATE car_coverage SET feature_count=$4, bounds=(SELECT ARRAY[ST_XMin(b),ST_YMin(b),ST_XMax(b),ST_YMax(b)] FROM (SELECT ST_Extent(geom) AS b FROM car_feature WHERE snapshot=$1 AND uf=$2 AND theme=$3) AS ext WHERE b IS NOT NULL) WHERE snapshot=$1 AND uf=$2 AND theme=$3', [...key, count]);
    await connection.query('COMMIT');
    console.log(dataset.uf, dataset.theme, count);
  }
  await connection.query('BEGIN');
  await connection.query('SELECT car_build_density($1)', [manifest.id]);
  await connection.query('UPDATE car_snapshot SET published_at=now() WHERE id=$1', [manifest.id]);
  await connection.query('COMMIT');
} catch (error) {
  await connection.query('ROLLBACK');
  throw error;
} finally {
  connection.release();
  await pool.end();
}
