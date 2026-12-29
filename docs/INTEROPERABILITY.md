# Interoperabilidade e Padrões Abertos — Terra CAR

## 1. Padrões Implementados e Verificáveis (Modo A)

| Padrão | Implementação no Terra CAR | Endpoint / Evidência |
| --- | --- | --- |
| **OpenAPI 3.1.0** | Especificação viva e versionada da API interna | `GET /api/v1/openapi.json` |
| **GeoJSON (RFC 7946 / EPSG:4326)** | Feições cartográficas e exportação geoespacial filtrada com metadados de proveniência | `GET /api/v1/features`, `POST /api/v1/exports` (`format: "geojson"`) |
| **OOXML `.xlsx` (ECMA-376)** | Geração binária ZIP real (`PK\x03\x04`) sem dependências nativas vulneráveis, com abas `Dados` e `Proveniência` | `POST /api/v1/exports` (`format: "xlsx"`) |
| **CSV UTF-8 com BOM** | Compatível com Excel, LibreOffice, R e Python (`pandas`) preservando acentuação PT-BR | `POST /api/v1/exports` (`format: "csv"`) |
| **JSON Estruturado** | Respostas paginadas com `ETag`, `Cache-Control`, `spatialPredicateApplied` e bloco `provenance` | `POST /api/v1/query`, `GET /api/v1/*` |
| **PWA (Web App Manifest + Service Worker)** | Instalável e com suporte a contingência offline | `/manifest.webmanifest`, `/sw.js` |

---

## 2. Semântica Espacial Explícita

Toda consulta espacial via `bbox: [minLon, minLat, maxLon, maxLat]` aceita e declara explicitamente `spatialPredicate`:
- `intersects` (padrão): retorna registros cuja envoltória geográfica intersecta o recorte solicitado.
- `contains`: retorna apenas registros cuja envoltória está inteiramente contida no recorte.
- `centroid`: retorna registros cujo centroide geográfico está contido no recorte.

O predicado efetivamente aplicado é devolvido no campo `spatialPredicateApplied` da resposta JSON e registrado na aba `Proveniência` das exportações `.xlsx`.

---

## 3. Roadmap de Interoperabilidade para Produção (Modo B — Aceleração 2027)

- **OGC API — Features (Parte 1 e Parte 2 / CQL2):** camada de compatibilidade direta para QGIS, ArcGIS e bibliotecas Python (`geopandas`, `owslib`).
- **OGC API — Tiles (MVT / PMTiles):** entrega vetorial escalável para milhões de polígonos do CAR sem sobrecarga no navegador.
- **GeoParquet:** distribuição analítica colunar de alto desempenho para ciência de dados e academia.
- **Catálogo DCAT-BR / STAC:** metadados federáveis com o Portal Brasileiro de Dados Abertos (`dados.gov.br`) e a INDE (Infraestrutura Nacional de Dados Espaciais).
- **Conecta gov.br:** conectores OAuth2 institucionais para sincronização incremental autorizada com o SICAR.
