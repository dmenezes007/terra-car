# Terra CAR — Plataforma Aberta de Inteligência Territorial e Acesso Granular ao CAR

> **Aviso de Independência Institucional:** Terra CAR é uma solução tecnológica independente e de código aberto (proposta sob licença **Apache-2.0**), desenvolvida com foco no **Desafio 3 — Ampliando o acesso aos dados do CAR** do **InovaCAR — Ciclo 1 (Edital nº 299/2026)**. Não representa nem substitui sistema oficial do Governo Federal, do Ministério da Gestão e da Inovação em Serviços Públicos (MGI), do Serviço Florestal Brasileiro (SFB), da Enap, da FBDS ou do Impact Hub Brasil.

---

[Homologação da V3 com SICAR, Neon e Vercel](docs/HOMOLOGACAO_V3.md)

[Atlas nacional, arquivos do SICAR e execução local](docs/CAR_NACIONAL.md)

## 1. Visão Geral

O **Terra CAR** responde diretamente à pergunta central do **Desafio 3 do InovaCAR**:

> *"Como podemos ampliar e simplificar o acesso aos dados do CAR, disponibilizando um conjunto mais abrangente de informações de forma ágil, transparente e intuitiva, com alta disponibilidade, requisitos burocráticos mínimos e baixo processamento operacional para o sistema?"*

A plataforma combina duas camadas integradas:

- **Camada A — Experiência Imersiva 3D (`/`, `/jornada`):** narrativa territorial em cinco movimentos reversíveis (WebGL/Three.js + GSAP ScrollTrigger), com fallback acessível WCAG sem WebGL e respeito a `prefers-reduced-motion`. O motor 3D é carregado sob demanda apenas na rota da jornada.
- **Camada B — 8 Módulos de Inteligência Territorial + Sala de Evidências:**
  1. **Atlas (`/atlas`)** — exploração cartográfica com MapLibre GL JS, controle de camadas, área geodésica WGS 84 e importação controlada de GeoJSON para quarentena.
  2. **Indicadores (`/indicadores`)** — estatísticas determinísticas (IBGE 27 UFs e 92 municípios do RJ) com metodologia, denominador e limitações.
  3. **Evolução (`/evolucao`)** — séries históricas verificadas IBGE PAM 2014–2023.
  4. **Consulta (`/consulta`)** — motor de consultas granulares (`AND`/`OR`, semântica espacial explícita `intersects`/`contains`/`centroid`, projeção de colunas, URL reproduzível, equivalente API e exportação seletiva em **CSV UTF-8 BOM**, **JSON**, **GeoJSON** e **OOXML `.xlsx` binário real**).
  5. **Narrativas (`/narrativas`)** — storytelling territorial estruturado.
  6. **Monitor (`/monitor`)** — telemetria real da instância, sondagem de conectores públicos (allowlist), benchmark reproduzível (Cenário A vs. Cenário B) e trilha de quarentena de ingestão.
  7. **Saber (`/saber`)** — base determinística sobre legislação ambiental vigente (Lei nº 12.651/2012, LGPD, resoluções).
  8. **Dados (`/dados`)** — catálogo de datasets, dicionário de campos e especificação **OpenAPI 3.1.0** (`/api/v1/openapi.json`).
  9. **Sala de Evidências (`/evidencias`)** — painel de verificação ao vivo para avaliação no InovaCAR (Critérios do Edital nº 299/2026, prova espacial ao vivo, benchmark, adaptador PostGIS, governança LGPD, TCO em 3 cenários e matriz honesta de maturidade).
  10. **Perspectivas:** barra transversal de contexto que adapta orientações para 5 perfis (Administração Pública, Pesquisa e Academia, Meio Ambiente e Restauração, Crédito Sustentável e Conformidade — sem pontuação/aprovação automatizada de crédito — e Sociedade).

---

## 2. Modos de Operação (Transparência Técnica)

- **Modo A — Protótipo Funcional (Atual / AI Studio):** executa sobre snapshots oficiais verificados do IBGE (27 UFs, 92 municípios do RJ, PAM 2014–2023) e 24 parcelas demonstrativas explicitamente rotuladas como `demonstration` (não oficiais), com Express + cache em memória + ETag.
- **Atlas do CAR com PostGIS** — O painel em /atlas consulta edições publicadas via /api/v1/car. Configure DATABASE_URL, aplique infra/car-schema.sql e siga o [guia de ingestão](docs/CAR.md). Consulte [Oracle ARM64](docs/ORACLE.md) para implantação. A rota /api/v1/car/catalog verifica a conexão e lista as edições. Sem banco, ela retorna 503 e o núcleo continua acessível. As rotas /api/v1/query e /api/v1/exports usam amostras em memória. Para polígonos oficiais, use /api/v1/car/query e /api/v1/car/export. Tiles MVT usam /api/v1/car/tiles/{snapshot}/{layer}/{z}/{x}/{y}.mvt.

---

## 3. Execução Local e Testes

```bash
# Instalar dependências
npm ci

# Executar em modo de desenvolvimento (porta 3000)
npm run dev

# Executar suíte automatizada de testes (Vitest)
npm test

# Verificação de tipos TypeScript
npm run lint

# Build de produção
npm run build
```

Consulte `.env.example` para as variáveis de ambiente (`TERRACAR_ADMIN_TOKEN` para promoção administrativa de lotes em quarentena e `DATABASE_URL` para Modo B PostGIS).

---

## 4. Índice da Documentação Técnica e de Candidatura InovaCAR

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Arquitetura Modo A / Modo B, separação de camadas e fluxos
- [`docs/DATA_CATALOG.md`](docs/DATA_CATALOG.md) — Catálogo de fontes verificadas, limitações e classificações
- [`docs/DATA_DICTIONARY.md`](docs/DATA_DICTIONARY.md) — Dicionário completo de atributos e unidades
- [`docs/DATA_GOVERNANCE.md`](docs/DATA_GOVERNANCE.md) — Pipeline de ingestão, quarentena, auditoria e promoção administrativa
- [`docs/SECURITY.md`](docs/SECURITY.md) — Modelo de ameaças, LGPD, allowlists, fail-closed e segurança de exportações
- [`docs/INTEROPERABILITY.md`](docs/INTEROPERABILITY.md) — OpenAPI 3.1.0, RFC 7946, OOXML ECMA-376 e roadmap OGC/DCAT/STAC
- [`docs/BENCHMARK.md`](docs/BENCHMARK.md) — Protocolo de benchmark reproduzível (Cenário A vs. Cenário B)
- [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md) — Conformidade WCAG 2.1 AA, teclado, fallback 3D e movimento reduzido
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — Guia de implantação (Modo A e Modo B PostGIS)
- [`docs/SUSTAINABILITY.md`](docs/SUSTAINABILITY.md) — TCO transparente em 3 cenários e sustentabilidade aberta
- [`docs/INOVACAR_COMPLIANCE.md`](docs/INOVACAR_COMPLIANCE.md) — Matriz de rastreabilidade do Edital nº 299/2026 (Desafio 3)
- [`docs/INOVACAR_PITCH.md`](docs/INOVACAR_PITCH.md) — Roteiro de pitch institucional (~2m55s)
- [`docs/INOVACAR_DEMO.md`](docs/INOVACAR_DEMO.md) — Roteiro de demonstração técnica ao vivo (~2m55s)
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — Cronograma Jan–Jun 2027 e guia de perguntas/respostas para banca de 15 min
