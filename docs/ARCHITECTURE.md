# Arquitetura do Sistema — Terra CAR (Modo A e Modo B)

## 1. Princípios Arquiteturais

1. **Desacoplamento da fonte governamental:** leituras de alta concorrência são absorvidas por camada intermediária com projeção de atributos, paginação, cache HTTP (`ETag`, `Cache-Control`) e índices espaciais — evitando que milhares de usuários disparem downloads integrais repetidos sobre os servidores do SICAR.
2. **Separação rígida de responsabilidades:**
   - **Frontend SPA (`src/`):** React 19 + TypeScript + Vite 8 + Tailwind CSS 4, com *code splitting* estrito por rota (`three`/`gsap` carregados apenas em `/` e `/jornada`; `maplibre-gl` apenas em `/atlas`; `echarts`/`d3` apenas em `/indicadores` e `/evolucao`).
   - **Núcleo API (`server/`):** Express 4 montado sob `/api/v1/*`, com validação estrita Zod (`.strict()`), observabilidade real (`metrics.ts`), cache em memória com `ETag` (`memoryCache.ts`), exportador OOXML `.xlsx` nativo (`ooxmlXlsx.ts`), pipeline de quarentena (`territorialRepository.ts`) e adaptador SQL parametrizado PostGIS (`postgisAdapter.ts`).
3. **Integridade semântica e transparência:** toda resposta carrega `classification` (`official`, `derived`, `historical`, `demonstration`, `conceptual`, `third_party_authorized`, `unverified`, `unavailable`) e metadados completos de `provenance`.

---

## 2. Topologia dos Modos de Execução

| Camada | Modo A — Protótipo Funcional (Atual) | Modo B — Produção Escalável (Pós-Aceleração) |
| --- | --- | --- |
| Interface Web | React 19 SPA + PWA (Service Worker) | React 19 SPA + PWA via CDN |
| API Pública | Express `/api/v1/*` (OpenAPI 3.1.0) | Cluster stateless Express/Node atrás de API Gateway |
| Motor Espacial | Snapshots IBGE verificados + índice em memória (WGS 84) | PostgreSQL 16 + PostGIS 3.4 com índices GiST (`infra/migrations/001_initial_postgis.sql`) |
| Cache & Borda | Cache LRU/TTL em memória + `ETag` 304 | Valkey/Redis + CDN (Cloudflare / Serpro / GovCloud) |
| Entrega Cartográfica | GeoJSON simplificado via `/api/v1/features` | Vector Tiles binários (MVT / PMTiles via Martin/Tegola) |
| Ingestão & Quarentena | Quarentena em memória + SHA-256 + promoção via `X-TerraCAR-Admin-Token` | Workers assíncronos + tabela `ingestion_executions` + Object Storage S3/MinIO |

---

## 3. Fluxo de Consulta Granular e Exportação Seletiva

1. Cliente envia `POST /api/v1/query` com filtros combináveis (`AND`/`OR`), `bbox` WGS 84, `spatialPredicate` (`intersects`, `contains`, `centroid`), `columns`, `sortBy` e paginação.
2. Middleware valida o corpo com `querySchema.strict()` — qualquer chave desconhecida ou coordenada inválida retorna HTTP `400`.
3. O motor aplica os predicados espaciais e tabulares sobre o universo completo **antes** da projeção de colunas.
4. Na exportação (`POST /api/v1/exports`):
   - Os identificadores canônicos correspondentes ao filtro são coletados **antes** da projeção, garantindo que a seleção de colunas nunca distorça a contagem nem quebre a exportação GeoJSON.
   - Exportações `.xlsx` são geradas por `server/exports/ooxmlXlsx.ts` como arquivos binários OOXML ZIP reais (`PK\x03\x04`) contendo duas abas: `Dados` e `Proveniência`.

---

## 4. Transição Modo A → Modo B

O arquivo `server/repositories/postgisAdapter.ts` implementa `buildParameterizedPostGisQuery(input)`, mapeando tabelas e colunas por *allowlists* estáticas e parametrizando 100% dos valores (`$1..$N`) com operadores PostGIS reais:
- `intersects` → `ST_Intersects(geom, ST_MakeEnvelope(...))`
- `contains` → `ST_CoveredBy(geom, ST_MakeEnvelope(...))`
- `centroid` → `ST_Intersects(ST_Centroid(geom), ST_MakeEnvelope(...))`

Quando `DATABASE_URL` não está configurada, `getPostGisStatus()` reporta explicitamente `MODE_A_IN_MEMORY_SNAPSHOT` sem simular conectividade de banco.
