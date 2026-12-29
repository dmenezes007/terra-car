# Matriz de Aderência ao Edital — InovaCAR Ciclo 1 (Edital nº 299/2026)

- **Programa:** InovaCAR — Ciclo 1 (MGI, FBDS, Enap, Impact Hub Brasil; apoio Governo da Noruega)
- **Portal oficial de submissão:** `https://desafios.enap.gov.br/desafios/inova-car/`
- **Desafio escolhido:** **Desafio 3 — Ampliando o acesso aos dados do CAR**
- **Prazo oficial de inscrição (Fase 1):** 22/01/2027 (meta interna de congelamento e submissão: 19/01/2027)
- **Status institucional:** Solução tecnológica independente e aberta (não vinculada oficialmente ao governo)

> **Campos de identificação do proponente (`[PREENCHER PELO PROPONENTE]`):**
> - Nome da organização / equipe proponente: `[PREENCHER PELO PROPONENTE]`
> - CNPJ / CPF do responsável legal: `[PREENCHER PELO PROPONENTE]`
> - Equipe técnica (nomes, papéis e minicurrículos reais): `[PREENCHER PELO PROPONENTE]`
> - Links públicos (repositório Git, vídeo pitch e vídeo demo): `[PREENCHER PELO PROPONENTE]`

---

## 1. Resposta Estruturada aos 5 Critérios Oficiais de Avaliação

### Critério 1 — Aderência ao Desafio 3 (Peso 2 · 1º critério de desempate)
- **Problema público enfrentado:** o acesso atual a recortes do CAR impõe downloads integrais pesados, barreiras manuais (como reCAPTCHA em lotes estaduais), baixa granularidade para pesquisa/gestão e ausência de API pública aberta pronta para consultas filtradas, elevando o custo operacional e excluindo usuários não especialistas em SIG.
- **Como o Terra CAR resolve:** entrega uma camada intermediária aberta (API REST OpenAPI 3.1.0 + 8 módulos web + PWA) que oferece consulta granular por atributos e recorte espacial explícito (`intersects`, `contains`, `centroid`), projeção seletiva de colunas, cache HTTP (`ETag`), exportação real em CSV/JSON/GeoJSON/OOXML `.xlsx` (com aba de Proveniência), sem exigir conta, burocracia ou download integral.

### Critério 2 — Capacidade de desenvolvimento (Peso 2 · 2º critério de desempate)
- **Evidência concreta no repositório:** protótipo funcional executável em produção local (`server.ts` + React 19 + TypeScript + Vite 8 + MapLibre GL JS + Three.js + ECharts/D3), com:
  - gerador binário OOXML `.xlsx` nativo sem CVEs (`server/exports/ooxmlXlsx.ts`);
  - pipeline de ingestão em quarentena com SHA-256, validação WGS 84, allowlist LGPD e promoção administrativa fail-closed (`server/repositories/territorialRepository.ts`, `server/api/routes.ts`);
  - migração PostGIS + adaptador SQL parametrizado prontos para Modo B (`infra/migrations/001_initial_postgis.sql`, `server/repositories/postgisAdapter.ts`);
  - suíte automatizada de aceitação (`tests/terracar.test.ts`) cobrindo filtros, semântica espacial, projeção, OOXML, LGPD e bloqueio HTTP 403 administrativo.

### Critério 3 — Criatividade e inovação (Peso 1 · 3º critério de desempate)
- **Diferencial:** une rigor técnico-geoespacial com democratização real de compreensão pública — combinando uma Jornada Territorial 3D reversível e acessível (com fallback WCAG sem WebGL) a 8 módulos analíticos, sistema transversal de **5 Perspectivas** (Administração Pública, Pesquisa, Meio Ambiente, Crédito Sustentável sem automação decisória e Sociedade) e **Sala de Evidências** (`/evidencias`) auditável ao vivo.

### Critério 4 — Potencial de escala (Peso 1)
- **Caminho do piloto RJ (92 municípios) para o Brasil (5.570 municípios):** arquitetura desacoplada projetada para migrar do Modo A (snapshots em memória) ao Modo B (PostgreSQL/PostGIS com índices GiST, Valkey, Vector Tiles MVT/PMTiles via CDN e conectores oficiais Conecta gov.br), mantendo exatamente os mesmos contratos de API e interface.

### Critério 5 — Viabilidade financeira (Peso 1)
- **Sustentabilidade aberta:** código 100% open-source (proposta Apache-2.0), zero licenças proprietárias de SIG, TCO transparente documentado em 3 cenários (`docs/SUSTAINABILITY.md`) e compatibilidade com nuvem pública ou infraestrutura governamental (Serpro/Dataprev).

---

## 2. Checklist de Submissão (Pré-envio até 19/01/2027)

- [x] Protótipo funcional executável com build limpo, lint limpo e testes de aceitação passando
- [x] Sala de Evidências (`/evidencias`) acessível para verificação ao vivo pela banca
- [x] Documentação técnica e de governança completa em `/docs`
- [x] Roteiros de Pitch (`docs/INOVACAR_PITCH.md`) e Demo (`docs/INOVACAR_DEMO.md`) prontos
- [ ] Preencher dados reais do proponente/equipe no formulário oficial em `desafios.enap.gov.br`
- [ ] Gravar vídeos de pitch e demo a partir dos roteiros e anexar links conforme edital
- [ ] Publicar repositório aberto com licença `Apache-2.0` e testar URL pública de demonstração
