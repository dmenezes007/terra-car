# Roadmap de Evolução (Jan–Jun 2027) e Guia para Banca Avaliadora (15 min)

## 1. Cronograma Alinhado ao Edital nº 299/2026 (InovaCAR — Ciclo 1)

| Fase | Período | Marcos e Entregas Verificáveis |
| --- | --- | --- |
| **Preparação e Submissão (Fase 1)** | Até 19/01/2027 (prazo oficial: 22/01/2027) | Congelamento do protótipo Modo A, validação final de testes automatizados, gravação de pitch e demo, submissão oficial em `desafios.enap.gov.br`. |
| **Avaliação Técnica (Edital)** | 25/01/2027 – 26/02/2027 | Comitê técnico, resultado preliminar (até 05/02), recursos (08–15/02) e resultado final (até 26/02/2027). |
| **Aceleração — Mês 1 (Mar/2027)** | Infraestrutura Modo B | Provisionamento PostgreSQL 16 + PostGIS 3.4 (`001_initial_postgis.sql`), ativação do adaptador SQL parametrizado em produção, cache Valkey e ingestão estadual piloto em escala. |
| **Aceleração — Mês 2 (Abr/2027)** | Vetorização & Interoperabilidade | Geração de Vector Tiles (MVT / PMTiles) via CDN, exposição de endpoints OGC API Features e exportação GeoParquet para pesquisa acadêmica. |
| **Aceleração — Mês 3 (Mai/2027)** | Conectores Federados & Governança | Integração autorizada via Conecta gov.br (mediante credenciamento institucional MGI/SFB), sincronização incremental com versionamento temporal e painel administrativo completo de curadoria. |
| **Aceleração — Mês 4 (Jun/2027)** | Validação com Usuários & Escala Nacional | Testes de carga (5.570 municípios), auditoria formal WCAG 2.1 AA com usuários de leitores de tela, publicação de catálogo DCAT-BR e pacote de transferência tecnológica aberta (Apache-2.0). |

---

## 2. Preparação para Banca de 15 Minutos (Perguntas Frequentes & Respostas Honestas)

1. **P: O Terra CAR já consome dados oficiais em tempo real do SICAR?**
   - **R:** Não. O portal público do SICAR utiliza verificação anti-bot (reCAPTCHA) no download de shapefiles e as APIs corporativas exigem credenciamento no Conecta gov.br. Respeitamos rigorosamente essas restrições: hoje o Modo A usa dados oficiais verificados do IBGE (27 UFs, 92 municípios RJ, PAM 2014–2023), 24 parcelas demonstrativas explicitamente rotuladas como não oficiais e um pipeline seguro de importação em quarentena para recortes GeoJSON legítimos.
2. **P: Como vocês evitam que um usuário publique dados falsos ou com CPF/CNPJ?**
   - **R:** Todo upload entra em quarentena isolada (`classification: unverified`), passa por validação geométrica WGS 84, SHA-256 e uma allowlist positiva de atributos públicos que bloqueia campos pessoais (LGPD). A promoção para o catálogo público exige autenticação administrativa no servidor (`X-TerraCAR-Admin-Token` com política fail-closed HTTP 403).
3. **P: Como a arquitetura aguenta milhões de imóveis rurais sem sobrecarregar o SICAR?**
   - **R:** Por desacoplamento total de leitura: sincronização incremental assíncrona no backend alimenta PostgreSQL/PostGIS com índices GiST, cache Valkey e tiles vetoriais pré-gerados (PMTiles/CDN). Os usuários finais consultam o Terra CAR com filtros granulares e projeção de colunas — nunca disparam downloads integrais nos servidores de origem.
4. **P: A perspectiva "Crédito Sustentável" faz análise ou pontuação de crédito rural?**
   - **R:** Não. O Terra CAR atua exclusivamente na transparência, consulta estruturada e rastreabilidade documental de atributos ambientais públicos e legislação vigente, sem realizar pontuação, classificação de risco ou aprovação automatizada de crédito.
5. **P: Por que incluir uma Jornada 3D além dos módulos analíticos?**
   - **R:** Porque democratizar o CAR exige atender tanto o especialista quanto o cidadão e o gestor não técnico. A Jornada 3D é isolada em bundle lazy-loaded (zero impacto nas rotas analíticas), é totalmente reversível e oferece fallback editorial acessível automático para movimento reduzido ou ausência de WebGL.
