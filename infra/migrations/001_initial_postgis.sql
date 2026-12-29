-- Terra CAR — Migration 001: Initial PostgreSQL 16 + PostGIS 3.4 Schema (Mode B — Production)
-- Standards: EPSG:4326 (WGS 84), LGPD data minimization (zero personal data columns)

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Dataset provenance & cataloging
CREATE TABLE IF NOT EXISTS dataset_provenance (
  id TEXT PRIMARY KEY,
  institution TEXT NOT NULL,
  dataset_name TEXT NOT NULL,
  version TEXT NOT NULL,
  reference_date DATE NOT NULL,
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  license TEXT NOT NULL,
  classification TEXT NOT NULL CHECK (
    classification IN ('official', 'derived', 'historical', 'demonstration', 'conceptual', 'third_party_authorized', 'unverified', 'unavailable')
  ),
  official_url TEXT NOT NULL,
  methodology TEXT NOT NULL
);

-- 2. Official Brazilian States (UFs)
CREATE TABLE IF NOT EXISTS territories_ufs (
  id TEXT PRIMARY KEY,
  ibge_code CHAR(2) NOT NULL UNIQUE,
  uf CHAR(2) NOT NULL UNIQUE,
  name TEXT NOT NULL,
  region TEXT NOT NULL,
  biome_primary TEXT NOT NULL,
  area_km2 DOUBLE PRECISION NOT NULL,
  area_ha DOUBLE PRECISION NOT NULL,
  harvested_area_ha_2023 DOUBLE PRECISION,
  geom GEOMETRY(MultiPolygon, 4326) NOT NULL,
  provenance_id TEXT REFERENCES dataset_provenance(id)
);

CREATE INDEX IF NOT EXISTS idx_territories_ufs_geom_gist
  ON territories_ufs USING GIST (geom);

-- 3. Official Municipalities (starting with RJ pilot, scalable to 5,570 municipalities)
CREATE TABLE IF NOT EXISTS territories_municipios (
  id TEXT PRIMARY KEY,
  ibge_code CHAR(7) NOT NULL UNIQUE,
  uf CHAR(2) NOT NULL,
  name TEXT NOT NULL,
  region TEXT NOT NULL,
  mesoregion TEXT,
  microregion TEXT,
  biome_primary TEXT NOT NULL,
  area_km2 DOUBLE PRECISION NOT NULL,
  area_ha DOUBLE PRECISION NOT NULL,
  harvested_area_ha_2023 DOUBLE PRECISION,
  harvested_share_pct DOUBLE PRECISION,
  geom GEOMETRY(MultiPolygon, 4326) NOT NULL,
  provenance_id TEXT REFERENCES dataset_provenance(id)
);

CREATE INDEX IF NOT EXISTS idx_territories_municipios_geom_gist
  ON territories_municipios USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_territories_municipios_filters_btree
  ON territories_municipios (uf, mesoregion, area_ha);

-- 4. Public CAR Parcels (LGPD-compliant: strictly no CPF, CNPJ, owner name or contact fields)
CREATE TABLE IF NOT EXISTS car_parcels_public (
  id TEXT PRIMARY KEY,
  car_code TEXT NOT NULL UNIQUE,
  municipality_code CHAR(7) NOT NULL,
  municipality_name TEXT NOT NULL,
  uf CHAR(2) NOT NULL,
  region TEXT NOT NULL,
  mesoregion TEXT,
  biome TEXT NOT NULL,
  property_type TEXT NOT NULL CHECK (property_type IN ('IRU', 'AST', 'PCT')),
  declared_area_ha DOUBLE PRECISION NOT NULL CHECK (declared_area_ha >= 0),
  app_declared_ha DOUBLE PRECISION NOT NULL DEFAULT 0,
  reserva_legal_declared_ha DOUBLE PRECISION NOT NULL DEFAULT 0,
  native_vegetation_declared_ha DOUBLE PRECISION NOT NULL DEFAULT 0,
  consolidated_area_declared_ha DOUBLE PRECISION NOT NULL DEFAULT 0,
  fiscal_module_range TEXT NOT NULL,
  cadastral_status TEXT NOT NULL,
  cadastral_condition TEXT NOT NULL,
  registration_year SMALLINT,
  classification TEXT NOT NULL CHECK (classification IN ('official', 'demonstration', 'third_party_authorized')),
  geom GEOMETRY(MultiPolygon, 4326) NOT NULL,
  provenance_id TEXT REFERENCES dataset_provenance(id),
  ingested_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_car_parcels_public_geom_gist
  ON car_parcels_public USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_car_parcels_public_filters_btree
  ON car_parcels_public (uf, municipality_code, property_type, cadastral_status, fiscal_module_range);

-- 5. Controlled Ingestion Quarantine & Administrative Audit Log
CREATE TABLE IF NOT EXISTS ingestion_executions (
  execution_id TEXT PRIMARY KEY,
  source_label TEXT NOT NULL,
  sha256_checksum CHAR(64) NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('quarantined', 'rejected', 'published')),
  classification TEXT NOT NULL CHECK (classification IN ('unverified', 'third_party_authorized', 'official')),
  submitted_features INT NOT NULL,
  accepted_features INT NOT NULL,
  rejected_features INT NOT NULL,
  duplicate_features INT NOT NULL DEFAULT 0,
  pii_fields_blocked INT NOT NULL DEFAULT 0,
  geodesic_area_total_ha DOUBLE PRECISION NOT NULL DEFAULT 0,
  validation_errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ,
  reviewed_by TEXT,
  review_notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_ingestion_executions_status_created
  ON ingestion_executions (status, created_at DESC);
