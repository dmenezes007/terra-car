# Protocolo de Benchmark Reproduzível — Cenário A vs. Cenário B

## 1. Objetivo

Comprovar de forma auditável e reproduzível — sem números fabricados — o ganho de eficiência do modelo de acesso granular do Terra CAR frente ao padrão tradicional de transferência integral de arquivos.

---

## 2. Definição dos Cenários

- **Cenário A (Baseline — Carga Integral):** transferência completa do conjunto de dados do estado piloto (malha GeoJSON completa dos 92 municípios do RJ ou tabela integral completa) a cada consulta.
- **Cenário B (Terra CAR — Acesso Granular):** consulta estruturada via `POST /api/v1/query` filtrando uma mesorregião específica (`Norte Fluminense`), com projeção de apenas 4 colunas (`ibgeCode`, `name`, `areaHa`, `harvestedAreaHa2023`), paginação e cache HTTP (`ETag` + cache em memória).

---

## 3. Como Reproduzir o Experimento

### Via Interface Web
- Acesse `/evidencias` (Sala de Evidências) ou `/monitor` (Laboratório de Performance) e acione **Executar benchmark reproduzível**.

### Via Linha de Comando (`curl`)
```bash
curl -s -X POST http://localhost:3000/api/v1/benchmark | jq .
```

---

## 4. Métricas Coletadas em Tempo Real

Cada execução executa **10 repetições reais** no servidor Express e retorna:
1. `fullGeoJsonBytes`: tamanho real em bytes da malha GeoJSON integral do RJ.
2. `fullTabularBytes`: tamanho real em bytes do conjunto tabular completo dos 92 municípios.
3. `selectiveQueryBytes`: tamanho real em bytes da resposta granular projetada.
4. `reductionVsGeoJsonPct` e `reductionVsTabularPct`: percentual real de redução de volume transferido.
5. `coldQueryAvgMs` e `warmCacheAvgMs`: latência média em milissegundos sem cache (frio) e com cache aquecido (quente).
6. `heapUsedMb`: consumo real de memória heap do processo Node.js no momento da medição.

---

## 5. Honestidade Metodológica e Limitações

- As medições do Modo A comprovam a redução real de tráfego e latência entregue pelo **Núcleo Terra CAR** sobre o conjunto oficial do piloto RJ (92 municípios).
- Este benchmark local **não** afirma isoladamente redução de carga nos servidores originais do SICAR em produção — esse efeito depende da implantação do Modo B (PostGIS + Valkey + CDN + sincronização incremental via Conecta gov.br) em ambiente institucional.
