import type { QueryFilterInput, SpatialPredicate } from '../../src/types/terracar.ts';

/**
 * Parameterized PostgreSQL/PostGIS SQL Query Builder & Adapter Interface (Mode B).
 *
 * Mode A (Prototype): DATABASE_URL is empty -> Terra CAR runs on deterministic in-memory
 * snapshots and reports Mode A transparently.
 * Mode B (Production): When DATABASE_URL is provisioned with PostgreSQL 16 + PostGIS 3.4,
 * this module builds strictly parameterized SQL with GiST spatial index predicates
 * (ST_Intersects, ST_Contains, ST_Within(ST_Centroid(geom), ...)) and explicit column
 * allowlists (zero string interpolation of user input).
 */

export interface ParameterizedSql {
  text: string;
  values: unknown[];
}

export interface PostGisStatus {
  mode: 'MODE_A_IN_MEMORY_SNAPSHOT' | 'MODE_B_POSTGIS_CONFIGURED';
  databaseConfigured: boolean;
  spatialIndexesExpected: string[];
  supportedPredicates: SpatialPredicate[];
}

const DATASET_TABLE_MAP: Record<QueryFilterInput['dataset'], string> = {
  municipios_rj: 'territories_municipios',
  estados_br: 'territories_ufs',
  demonstracao_parcelas_car: 'car_parcels_public',
};

const DATASET_COLUMN_ALLOWLIST: Record<QueryFilterInput['dataset'], Record<string, string>> = {
  municipios_rj: {
    ibgeCode: 'ibge_code',
    name: 'name',
    mesoregion: 'mesoregion',
    microregion: 'microregion',
    areaKm2: 'area_km2',
    areaHa: 'area_ha',
    harvestedAreaHa2023: 'harvested_area_ha_2023',
    harvestedSharePct: 'harvested_share_pct',
  },
  estados_br: {
    ibgeCode: 'ibge_code',
    uf: 'uf',
    name: 'name',
    region: 'region',
    biomePrimary: 'biome_primary',
    areaKm2: 'area_km2',
    areaHa: 'area_ha',
    harvestedAreaHa2023: 'harvested_area_ha_2023',
  },
  demonstracao_parcelas_car: {
    carDemoCode: 'car_code',
    municipalityName: 'municipality_name',
    mesoregion: 'mesoregion',
    propertyType: 'property_type',
    declaredAreaHa: 'declared_area_ha',
    appDeclaredHa: 'app_declared_ha',
    reservaLegalDeclaredHa: 'reserva_legal_declared_ha',
    fiscalModuleRange: 'fiscal_module_range',
    cadastralStatus: 'cadastral_status',
    cadastralCondition: 'cadastral_condition',
  },
};

export function getPostGisStatus(): PostGisStatus {
  const configured = Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
  return {
    mode: configured ? 'MODE_B_POSTGIS_CONFIGURED' : 'MODE_A_IN_MEMORY_SNAPSHOT',
    databaseConfigured: configured,
    spatialIndexesExpected: [
      'idx_territories_municipios_geom_gist',
      'idx_territories_ufs_geom_gist',
      'idx_car_parcels_public_geom_gist',
      'idx_car_parcels_public_filters_btree',
    ],
    supportedPredicates: ['intersects', 'contains', 'centroid'],
  };
}

/**
 * Compiles a validated QueryFilterInput into a strictly parameterized PostGIS SQL query.
 * Every identifier is mapped through static allowlists; every user value uses $N placeholders.
 */
export function buildParameterizedPostGisQuery(input: QueryFilterInput): ParameterizedSql {
  const table = DATASET_TABLE_MAP[input.dataset];
  const colMap = DATASET_COLUMN_ALLOWLIST[input.dataset];
  const defaultCols = Object.keys(colMap);

  const selectedKeys =
    input.columns && input.columns.length > 0
      ? input.columns.filter((c) => Object.prototype.hasOwnProperty.call(colMap, c))
      : defaultCols;
  const finalKeys = selectedKeys.length > 0 ? selectedKeys : defaultCols;

  const selectClause = finalKeys.map((k) => `${colMap[k]} AS "${k}"`).join(', ');
  const values: unknown[] = [];
  const predicates: string[] = [];

  const pushParam = (v: unknown): string => {
    values.push(v);
    return `$${values.length}`;
  };

  if (input.region) {
    predicates.push(`LOWER(region) = LOWER(${pushParam(input.region)})`);
  }
  if (input.uf) {
    predicates.push(`LOWER(uf) = LOWER(${pushParam(input.uf)})`);
  }
  if (input.ibgeCode) {
    const col = input.dataset === 'demonstracao_parcelas_car' ? 'municipality_code' : 'ibge_code';
    predicates.push(`${col} LIKE ${pushParam(`${input.ibgeCode.trim()}%`)}`);
  }
  if (input.search) {
    const p = pushParam(`%${input.search.trim()}%`);
    predicates.push(
      input.dataset === 'demonstracao_parcelas_car'
        ? `(municipality_name ILIKE ${p} OR car_code ILIKE ${p} OR mesoregion ILIKE ${p})`
        : `(name ILIKE ${p} OR ibge_code ILIKE ${p} OR COALESCE(mesoregion, '') ILIKE ${p})`,
    );
  }
  if (input.biome) {
    const col = input.dataset === 'demonstracao_parcelas_car' ? 'biome' : 'biome_primary';
    predicates.push(`${col} ILIKE ${pushParam(`%${input.biome.trim()}%`)}`);
  }
  if (input.mesoregion) {
    predicates.push(`LOWER(mesoregion) = LOWER(${pushParam(input.mesoregion)})`);
  }
  if (typeof input.minAreaHa === 'number') {
    const col = input.dataset === 'demonstracao_parcelas_car' ? 'declared_area_ha' : 'area_ha';
    predicates.push(`${col} >= ${pushParam(input.minAreaHa)}`);
  }
  if (typeof input.maxAreaHa === 'number') {
    const col = input.dataset === 'demonstracao_parcelas_car' ? 'declared_area_ha' : 'area_ha';
    predicates.push(`${col} <= ${pushParam(input.maxAreaHa)}`);
  }
  if (input.cadastralStatus && input.dataset === 'demonstracao_parcelas_car') {
    predicates.push(`cadastral_status ILIKE ${pushParam(`%${input.cadastralStatus}%`)}`);
  }
  if (input.cadastralCondition && input.dataset === 'demonstracao_parcelas_car') {
    predicates.push(`cadastral_condition ILIKE ${pushParam(`%${input.cadastralCondition}%`)}`);
  }
  if (input.propertyType && input.dataset === 'demonstracao_parcelas_car') {
    predicates.push(`property_type = ${pushParam(input.propertyType)}`);
  }
  if (input.fiscalModuleRange && input.dataset === 'demonstracao_parcelas_car') {
    predicates.push(`fiscal_module_range = ${pushParam(input.fiscalModuleRange)}`);
  }
  if (input.bbox) {
    const [minLon, minLat, maxLon, maxLat] = input.bbox;
    const p1 = pushParam(minLon);
    const p2 = pushParam(minLat);
    const p3 = pushParam(maxLon);
    const p4 = pushParam(maxLat);
    const env = `ST_MakeEnvelope(${p1}, ${p2}, ${p3}, ${p4}, 4326)`;
    const sp: SpatialPredicate = input.spatialPredicate ?? 'intersects';
    if (sp === 'contains') {
      predicates.push(`ST_CoveredBy(geom, ${env})`);
    } else if (sp === 'centroid') {
      predicates.push(`ST_Intersects(ST_Centroid(geom), ${env})`);
    } else {
      predicates.push(`ST_Intersects(geom, ${env})`);
    }
  }

  const joiner = input.operator === 'OR' ? ' OR ' : ' AND ';
  const whereClause = predicates.length > 0 ? `WHERE ${predicates.join(joiner)}` : '';

  const sortKey = input.sortBy && Object.prototype.hasOwnProperty.call(colMap, input.sortBy) ? input.sortBy : defaultCols[0];
  const sortCol = colMap[sortKey];
  const sortDir = input.sortOrder === 'desc' ? 'DESC' : 'ASC';

  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 20));
  const limitParam = pushParam(pageSize);
  const offsetParam = pushParam((page - 1) * pageSize);

  const text = `SELECT ${selectClause}, COUNT(*) OVER() AS "__total_matching" FROM ${table} ${whereClause} ORDER BY ${sortCol} ${sortDir} NULLS LAST LIMIT ${limitParam} OFFSET ${offsetParam};`;

  return { text, values };
}
