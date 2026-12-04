CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS car_snapshot (
  id text PRIMARY KEY,
  reference_date date NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE car_snapshot ALTER COLUMN published_at DROP NOT NULL;
ALTER TABLE car_snapshot ADD COLUMN IF NOT EXISTS manifest_hash text;

CREATE TABLE IF NOT EXISTS car_coverage (
  snapshot text REFERENCES car_snapshot(id),
  uf text CHECK (uf ~ '^[A-Z]{2}$'),
  theme text CHECK (theme IN ('imoveis','app','reserva-legal','vegetacao-nativa')),
  source_url text NOT NULL,
  feature_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (snapshot, uf, theme)
);

CREATE TABLE IF NOT EXISTS car_feature (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  snapshot text NOT NULL,
  uf text NOT NULL,
  theme text NOT NULL,
  public_id text,
  municipality text,
  status text,
  geom geometry(MultiPolygon, 4326) NOT NULL,
  geom3857 geometry(MultiPolygon, 3857) GENERATED ALWAYS AS (ST_Transform(geom,3857)) STORED,
  point3857 geometry(Point, 3857) GENERATED ALWAYS AS (ST_Transform(ST_PointOnSurface(geom),3857)) STORED,
  FOREIGN KEY (snapshot, uf, theme) REFERENCES car_coverage(snapshot, uf, theme)
);

CREATE INDEX IF NOT EXISTS car_feature_dataset ON car_feature(snapshot, theme, uf, id);
CREATE INDEX IF NOT EXISTS car_feature_geom ON car_feature USING gist(geom);
CREATE INDEX IF NOT EXISTS car_feature_geom3857 ON car_feature USING gist(geom3857);
CREATE INDEX IF NOT EXISTS car_feature_point3857 ON car_feature USING gist(point3857) WHERE theme = 'imoveis';

ALTER TABLE car_coverage ADD COLUMN IF NOT EXISTS bounds double precision[];

CREATE TABLE IF NOT EXISTS car_density (
  snapshot text REFERENCES car_snapshot(id),
  z integer NOT NULL,
  x integer NOT NULL,
  y integer NOT NULL,
  col integer NOT NULL,
  row integer NOT NULL,
  count integer NOT NULL,
  PRIMARY KEY (snapshot, z, x, y, col, row)
);

CREATE OR REPLACE FUNCTION car_build_density(version text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO car_density(snapshot,z,x,y,col,row,count)
  SELECT version,z,gx/8,gy/8,gx%8,gy%8,count(*)::integer
  FROM (
    SELECT z,
      least(cells-1,greatest(0,floor((ST_X(point3857)+half)/(2*half)*cells)::integer)) AS gx,
      least(cells-1,greatest(0,floor((half-ST_Y(point3857))/(2*half)*cells)::integer)) AS gy
    FROM car_feature
    CROSS JOIN (SELECT z, 8*(1<<z) AS cells, 20037508.342789244::double precision AS half FROM generate_series(0,7) z) levels
    WHERE snapshot=version AND theme='imoveis'
  ) grid GROUP BY z,gx,gy;
$$;
