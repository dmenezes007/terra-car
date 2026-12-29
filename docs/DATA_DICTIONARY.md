# Dicionário de Dados — Terra CAR

Todos os dados espaciais adotam **EPSG:4326 (WGS 84)** no formato GeoJSON (RFC 7946) e áreas geodésicas calculadas em hectares (ha) ou quilômetros quadrados (km²), nunca em graus quadrados.

---

## 1. Conjunto `municipios_rj` (Oficial — IBGE)

| Campo API | Tipo | Unidade | Descrição |
| --- | --- | --- | --- |
| `ibgeCode` | `string` | Código 7 dígitos | Código oficial do município no IBGE (ex.: `3301009`). |
| `name` | `string` | Texto | Nome oficial do município no Estado do Rio de Janeiro. |
| `mesoregion` | `string` | Texto | Mesorregião geográfica IBGE (6 divisões no RJ). |
| `microregion` | `string` | Texto | Microrregião geográfica IBGE. |
| `areaKm2` | `number` | km² | Área territorial oficial segundo metadados IBGE. |
| `areaHa` | `number` | ha | Área territorial convertida (`areaKm2 × 100`). |
| `harvestedAreaHa2023` | `number \| null` | ha | Área colhida total na PAM IBGE (referência 2023). |
| `harvestedSharePct` | `number \| null` | % | Razão derivada `harvestedAreaHa2023 / areaHa × 100`. |
| `centroid` | `[lon, lat]` | Graus decimais | Centroide municipal em EPSG:4326. |
| `bbox` | `[minLon, minLat, maxLon, maxLat]` | Graus decimais | Envoltória espacial utilizada em predicados `intersects` e `contains`. |

---

## 2. Conjunto `estados_br` (Oficial — IBGE)

| Campo API | Tipo | Unidade | Descrição |
| --- | --- | --- | --- |
| `ibgeCode` | `string` | Código 2 dígitos | Código oficial da Unidade da Federação (ex.: `33`). |
| `uf` | `string` | Sigla | Sigla oficial da UF (`RJ`, `SP`, `PA`, etc.). |
| `name` | `string` | Texto | Nome oficial do estado. |
| `region` | `string` | Texto | Grande Região brasileira (`Norte`, `Nordeste`, `Centro-Oeste`, `Sudeste`, `Sul`). |
| `biomePrimary` | `string` | Texto | Bioma(s) predominante(s) de referência. |
| `areaKm2` / `areaHa` | `number` | km² / ha | Área territorial oficial IBGE. |
| `harvestedAreaHa2023` | `number \| null` | ha | Área colhida PAM IBGE 2023. |

---

## 3. Conjunto `demonstracao_parcelas_car` (Demonstração — Não Oficial)

| Campo API | Tipo | Unidade | Descrição |
| --- | --- | --- | --- |
| `carDemoCode` | `string` | Código sintético | Identificador demonstrativo (prefixo `RJ-DEMO-...`), distinto de recibos reais do SICAR. |
| `municipalityName` | `string` | Texto | Município fluminense de referência espacial. |
| `mesoregion` | `string` | Texto | Mesorregião IBGE correspondente. |
| `propertyType` | `'IRU' \| 'AST' \| 'PCT'` | Categoria | Tipo demonstrativo de imóvel (Imóvel Rural, Assentamento ou Povos/Comunidades Tradicionais). |
| `declaredAreaHa` | `number` | ha | Área total demonstrativa do polígono. |
| `appDeclaredHa` | `number` | ha | Área demonstrativa de Preservação Permanente (APP). |
| `reservaLegalDeclaredHa` | `number` | ha | Área demonstrativa de Reserva Legal. |
| `fiscalModuleRange` | `string` | Faixa MF | Enquadramento demonstrativo (`Até 4 MF`, `4 a 15 MF`, `Acima de 15 MF`). |
| `cadastralStatus` | `string` | Status | Situação demonstrativa (`Ativo (Demonstração)` ou `Pendente (Demonstração)`). |
| `cadastralCondition` | `string` | Condição | Condição demonstrativa (`Aguardando análise (Demo)` ou `Em análise (Demo)`). |

---

## 4. Atributos Permitidos na Quarentena de Importação (`POST /api/v1/import/geojson`)

Por minimização LGPD, o pipeline aplica **allowlist positiva** apenas para campos públicos cadastrais/territoriais (`cod_imovel`, `car_code`, `ibgeCode`, `cod_municipio`, `nom_municipio`, `uf`, `bioma`, `ind_status`, `des_condic`, `ind_tipo`, `mod_fiscal`, `num_area`, `area_ha`, `tema`, `classe`, `label`, `ano` e equivalentes canônicos). Campos pessoais (`cpf`, `cnpj`, `proprietario`, `titular`, `email`, `telefone`, `rg`, `endereco`) são bloqueados e contabilizados em `piiFieldsBlocked`.
