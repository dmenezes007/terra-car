# Arquitetura, Segurança, Acessibilidade e Sustentabilidade — Terra CAR

## 1. Fluxo do Núcleo

```
Fontes Oficiais (IBGE / INPE / SICAR Importação / Conecta futuro)
   ↓
Conectores com Allowlist SSRF e Registro de Estado (/api/v1/sources)
   ↓
Validação (Zod) → Normalização (Código IBGE 7 dígitos, EPSG:4326, Turf.js WGS84)
   ↓
Repositório Versionado / Snapshots Oficiais (+ PostGIS em Produção)
   ↓
Cache TTL + ETag + Compressão HTTP
   ↓
API REST Versionada (/api/v1/* — OpenAPI 3.1.0)
   ↓
Frontend PWA Mobile-First + Desktop-Ready (React 19 + MapLibre + ECharts)
```

## 2. Decisões Arquiteturais (ADRs)

- **ADR-01 — Independência de APIs pagas e IA generativa:** Todas as operações determinísticas (busca legal no Saber, consultas granulares, cartografia e métricas) operam sem Google Maps, Mapbox ou LLMs obrigatórios.
- **ADR-02 — Cálculo geodésico de área:** Áreas espaciais nunca são calculadas em graus; utiliza-se elipsoide WGS84 via `@turf/area` no protótipo e `ST_Area(geography)` em PostGIS na produção.
- **ADR-03 — Separação rigorosa de dados sintéticos:** Dados oficiais do IBGE nunca são misturados a dados demonstrativos. Polígonos sintéticos no piloto RJ exigem ativação explícita e exibem o selo `Dado de demonstração`.
- **ADR-04 — Privacy by Design (LGPD):** Acesso público sem cadastro; zero consulta por CPF/CNPJ; remoção automática de atributos pessoais (`cpf`, `cnpj`, `titular`, `proprietario`) na importação manual de GeoJSON.

## 3. Segurança e Privacidade

- Cabeçalhos de segurança (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`).
- Rate limiting por IP nas rotas `/api/v1/*`.
- Validação estrita de entrada com `zod` (sem execução arbitrária de SQL).
- Proteção contra SSRF: verificações ao vivo de conectores restringem-se à allowlist de domínios oficiais HTTPS (`servicodados.ibge.gov.br`, `terrabrasilis.dpi.inpe.br`, `www.car.gov.br`, `tiles.openfreemap.org`).
- Credenciais futuras (Conecta gov.br) mantidas exclusivamente em variáveis de ambiente no servidor.

## 4. Acessibilidade (Metas WCAG 2.2 AA e eMAG)

- Skip link (`Pular para o conteúdo principal`), navegação por teclado e `focus-visible` de alto contraste.
- Alternativa tabular acessível nos gráficos analíticos.
- Nenhum estado comunicado apenas por cor (sempre acompanhado de rótulo explícito).
- Respeito automático a `prefers-reduced-motion` + controle manual no módulo Preferências.
- Áreas de toque móveis ≥ 44×44 px e suporte a `safe-area-inset-bottom`.

## 5. Sustentabilidade Financeira (Estimativas Preliminares — Não Constituem Cotações)

| Estágio | Processamento | Banco / PostGIS | Armazenamento + Tiles | Cache / Monitoramento | Faixa Estimada Mensal (USD, ref. nuvem pública aberta) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Protótipo Funcional** | 1 instância Node (0,5–1 vCPU) | Snapshots locais | < 500 MB | Memória local | USD 0 – 25 |
| **Piloto Municipal** | 1 container (1 vCPU / 2 GB) | PostgreSQL/PostGIS básico | 10 GB S3 + PMTiles | Valkey gerenciado pequeno | USD 45 – 110 |
| **Piloto Estadual (ex.: RJ)** | 2 instâncias (2 vCPU / 4 GB) | PostGIS 4 vCPU / 16 GB | 100 GB S3 + Martin tiles | Valkey + Prometheus/Grafana | USD 220 – 480 |
| **Expansão Nacional** | Cluster autoescalável + workers | PostGIS HA particionado por UF | 1–2 TB S3 + CDN PMTiles/MVT | Valkey cluster + observabilidade | USD 1.400 – 3.500 |

*Observação: Estimativas técnicas de referência baseadas em componentes 100% open source; valores reais dependem de provedor, política de retenção e volume de requisições simultâneas.*
