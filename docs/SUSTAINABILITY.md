# Viabilidade Financeira e Sustentabilidade Aberta — Terra CAR

## 1. Modelo de Licença e Ausência de Vendor Lock-in

- **Licença de código proposta:** Apache-2.0 (permissiva, compatível com adoção pública, federal, estadual e comunitária como Bem Público Digital — DPI).
- **Zero licenças proprietárias de software:** 100% da stack é composta por tecnologias abertas (React, TypeScript, Express, MapLibre GL JS, PostgreSQL/PostGIS, Valkey, Martin/PMTiles, ECharts, D3, Three.js).
- **Portabilidade de infraestrutura:** implantável em nuvem pública comercial, nuvem governamental (Serpro / Dataprev) ou servidores estaduais *on-premise*.

---

## 2. Estimativa Transparente de TCO (3 Cenários Arquiteturais)

> **Nota de transparência:** os valores abaixo são faixas estimativas de referência técnica de infraestrutura em nuvem para fins de planejamento arquitetural (não representam propostas comerciais fechadas nem receitas realizadas).

| Cenário | Escopo Territorial | Infraestrutura de Referência | Faixa Estimada (Infra/Mês) | Estratégia de Eficiência |
| --- | --- | --- | --- | --- |
| **Cenário 1 — Piloto Estadual** | 1 UF (ex.: RJ — 92 municípios) | 1 instância app (2 vCPU / 4 GB) + PostGIS gerenciado leve + Object Storage 50 GB | US$ 60 – 140 / mês | Cache HTTP (`ETag`) + projeção de colunas reduzindo transferência por consulta |
| **Cenário 2 — Escala Regional** | 3 a 5 UFs | 2 instâncias app + PostGIS (4 vCPU / 16 GB) + Valkey + servidor MVT/PMTiles + CDN | US$ 320 – 650 / mês | Pré-geração de Vector Tiles e cache de consultas recorrentes |
| **Cenário 3 — Escala Nacional** | 27 UFs · 5.570 municípios | Cluster stateless auto-escalável + PostGIS com réplica de leitura + PMTiles em CDN + workers de ingestão assíncrona | US$ 1.200 – 2.800 / mês | Absorção majoritária do tráfego público via CDN + desacoplamento total do SICAR |

---

## 3. Sustentabilidade Pós-Aceleração (Bem Público Digital)

1. **Adoção institucional sem aprisionamento:** órgãos ambientais estaduais, consórcios intermunicipais ou o próprio MGI/SFB podem hospedar instâncias próprias com custo marginal previsível.
2. **Governança aberta:** documentação técnica, migrações SQL, suíte de testes e OpenAPI permitem manutenção por equipes públicas internas ou parceiros técnicos sem dependência de fornecedor único.
3. **Alocação de recursos no ciclo de aceleração:** caso selecionado no InovaCAR, os recursos serão priorizados em infraestrutura PostGIS/PMTiles para validação em escala, conformidade formal OGC/DCAT, auditoria de acessibilidade e conectores oficiais autorizados.
