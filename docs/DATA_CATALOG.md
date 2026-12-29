# Catálogo de Fontes e Conjuntos de Dados — Terra CAR

Este catálogo classifica cada fonte segundo sua disponibilidade técnica real verificada, sem mascarar integrações bloqueadas ou dados demonstrativos.

---

## 1. Conjuntos de Dados Embarcados no Modo A

| ID | Título | Instituição | Classificação | Cobertura | Registros |
| --- | --- | --- | --- | --- | --- |
| `municipios_rj` | Malha e Indicadores Municipais — Piloto Rio de Janeiro | IBGE (Localidades, Malhas v3, PAM 2023) | `official` | 92 municípios (UF 33) | 92 |
| `estados_br` | Unidades da Federação do Brasil | IBGE (Localidades, Malhas v3, PAM 2023) | `official` | 27 UFs (Brasil) | 27 |
| `demonstracao_parcelas_car` | Parcelas Temáticas CAR — Amostra Demonstrativa | Terra CAR (esquema inspirado no SICAR) | `demonstration` | Piloto RJ (polígonos sintéticos) | 24 |

> **Separação Rigorosa:** o conjunto `demonstracao_parcelas_car` existe exclusivamente para demonstrar filtros cadastrais (`IRU`/`AST`, faixas de Módulos Fiscais, APP, Reserva Legal, condição cadastral) enquanto o acesso automatizado ao SICAR depende de credenciamento institucional. Nunca é apresentado como dado oficial.

---

## 2. Registro de Conectores Externos (`/api/v1/sources`)

| ID do Conector | Instituição | Situação Real | Observação Técnica |
| --- | --- | --- | --- |
| `ibge-localidades` | IBGE | Verificada e funcional | API pública REST de UFs e municípios. |
| `ibge-malhas` | IBGE | Verificada e funcional | API pública GeoJSON de malhas territoriais (EPSG:4326). |
| `ibge-agregados-pam` | IBGE | Verificada e funcional | Série histórica PAM (área colhida 2014–2023). |
| `openfreemap-basemap` | OpenFreeMap / OSM | Verificada e funcional | Mapa-base vetorial aberto utilizado no Atlas. |
| `inpe-terrabrasilis` | INPE | Funcional com limitações | Serviços OGC/GeoServer públicos sujeitos a latência variável. |
| `sicar-consulta-publica` | MGI / SFB | Dependente de importação manual | Portal público utiliza verificação anti-bot (reCAPTCHA) no download de shapefiles; o Terra CAR respeita essa restrição e oferece importação controlada para quarentena. |
| `conecta-sicar-apis` | MGI / Conecta gov.br | Dependente de credenciais | Exige credenciamento formal e OAuth2 governamental para ingestão automatizada em produção. |
| `mapbiomas-colecoes` | MapBiomas | Funcional com limitações | Dados públicos abertos; integração direta em escala prevista para o Modo B. |
| `ana-hidrografia` | ANA | Funcional com limitações | Serviços públicos disponíveis para sobreposição hidrográfica no Modo B. |
| `incra-sigef` | INCRA | Funcional com limitações | Camada fundiária de referência sujeita a disponibilidade de serviços externos. |
| `mma-icmbio` | MMA / ICMBio | Funcional com limitações | Unidades de Conservação públicas para cruzamento territorial no Modo B. |

---

## 3. Taxonomia de Classificação de Dados

- `official`: dado público oficial obtido de fonte governamental verificada.
- `derived`: indicador calculado deterministicamente a partir de dados oficiais.
- `historical`: série temporal verificada com referência anual explícita.
- `demonstration`: dado sintético utilizado para demonstrar fluxos cadastrais sem simular base oficial.
- `conceptual`: representação visual didática (ex.: cenografia 3D da Jornada).
- `third_party_authorized`: dado de terceiro validado e promovido por curadoria administrativa.
- `unverified`: camada carregada pelo usuário em quarentena de sessão (não oficial).
- `unavailable`: informação cuja fonte pública não está acessível ou depende de credenciamento restrito.
