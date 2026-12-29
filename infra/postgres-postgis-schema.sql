-- Terra CAR — Esquema PostgreSQL + PostGIS (Modo B: Produção)
-- Preparado para implantação em escala nacional; não ativo no protótipo local (Modo A).

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Malha territorial oficial (IBGE UFs e Municípios) em SIRGAS 2000 / EPSG:4326
CREATE TABLE IF NOT EXISTS territories (
  ibge_code VARCHAR(7) PRIMARY KEY,
  name TEXT NOT NULL,
  level VARCHAR(16) NOT NULL CHECK (level IN ('pais', 'regiao', 'uf', 'municipio')),
  uf CHAR(2),
  region TEXT NOT NULL,
  mesoregion TEXT,
  biome_primary TEXT,
  area_km2 DOUBLE PRECISION NOT NULL,
  area_ha DOUBLE PRECISION NOT NULL,
  harvested_area_ha_2023 DOUBLE PRECISION,
  geom GEOMETRY(MultiPolygon, 4326) NOT NULL,
  source_id VARCHAR(64) NOT NULL,
  reference_date DATE NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_territories_geom ON territories USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_territories_uf ON territories (uf);
CREATE INDEX IF NOT EXISTS idx_territories_name_trgm ON territories USING GIN (name gin_trgm_ops);

-- 2. Parcelas CAR (importação oficial/manual — SEM campos pessoais LGPD)
CREATE TABLE IF NOT EXISTS car_parcels (
  car_code VARCHAR(64) PRIMARY KEY,
  ibge_code VARCHAR(7) NOT NULL REFERENCES territories(ibge_code),
  uf CHAR(2) NOT NULL,
  property_type VARCHAR(8) NOT NULL CHECK (property_type IN ('IRU', 'AST', 'PCT')),
  cadastral_status VARCHAR(16) NOT NULL CHECK (cadastral_status IN ('AT', 'PE', 'SU', 'CA')),
  cadastral_condition TEXT,
  area_ha DOUBLE PRECISION NOT NULL,
  fiscal_modules DOUBLE PRECISION,
  biome TEXT,
  classification VARCHAR(24) NOT NULL DEFAULT 'official',
  geom GEOMETRY(MultiPolygon, 4326) NOT NULL,
  source_batch_id TEXT,
  ingested_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_car_parcels_geom ON car_parcels USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_car_parcels_ibge ON car_parcels (ibge_code);
CREATE INDEX IF NOT EXISTS idx_car_parcels_status ON car_parcels (uf, cadastral_status, property_type);

-- 3. Registro de proveniência e lotes de ingestão
CREATE TABLE IF NOT EXISTS ingestion_batches (
  batch_id UUID PRIMARY KEY,
  source_id VARCHAR(64) NOT NULL,
  sha256_checksum CHAR(64) NOT NULL,
  record_count INTEGER NOT NULL,
  reference_date DATE NOT NULL,
  ingested_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
