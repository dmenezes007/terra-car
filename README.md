# Terra CAR

**Inteligência territorial aberta.**  
*Conhecer a terra. Transformar o futuro.*

Plataforma Aberta de Inteligência Territorial e Democratização dos Dados do Cadastro Ambiental Rural, desenvolvida como solução independente para o **InovaCAR** (Enap e instituições parceiras — Desafio 3).

> **Aviso institucional:** A Terra CAR é uma iniciativa independente em desenvolvimento para o InovaCAR e não constitui plataforma oficial do Governo Federal.

---

## Arquitetura e Modalidades de Execução

A solução adota separação explícita entre duas modalidades:

1. **Modalidade Protótipo Funcional (ativa nesta instância):** Backend Node.js/Express + TypeScript + dados oficiais verificados do IBGE (27 UFs e 92 municípios do território-piloto Estado do Rio de Janeiro) + cálculo geodésico elipsoidal WGS84 (`@turf/turf`) + cache em memória com ETag + API REST OpenAPI 3.1 + PWA instalável + importação manual legítima de arquivos GeoJSON do SICAR.
2. **Atlas geoespacial do CAR:** Com PostgreSQL/PostGIS configurado e edições oficiais ingeridas, disponibiliza tiles vetoriais, camadas declaradas, concentração de cadastros, comparações e seleção espacial. O Docker Compose oferece uma implantação independente. [Configuração e ingestão](docs/CAR.md).

## Módulos da Plataforma

- **Início:** Visão editorial, indicadores oficiais IBGE, navegação por território e destaque de narrativas.
- **Atlas:** Explorador cartográfico MapLibre GL JS com malhas oficiais IBGE (RJ e Brasil), camada demonstrativa opt-in claramente rotulada, medição geodésica de distância e área (WGS84), exportação por bounding box e compartilhamento por deep link.
- **Indicadores:** Infografia interativa em Apache ECharts com cross-filtering, alternativas tabulares acessíveis e comparação territorial lado a lado.
- **Evolução:** Séries históricas reais IBGE PAM (2015–2023), reprodução temporal, comparação antes/depois e separação explícita de séries cadastrais SICAR ainda indisponíveis.
- **Consulta:** Construtor granular *Consulta Inteligente* com operadores AND/OR, projeção de colunas, telemetria real de bytes transferidos e exportação seletiva (CSV, JSON e GeoJSON).
- **Narrativas:** Motor editorial estruturado em JSON com 4 narrativas interativas e ilustrações vetoriais autorais.
- **Monitor:** Métricas técnicas reais da aplicação e **Laboratório de Desempenho** reproduzível.
- **Saber:** Biblioteca regulatória determinística (Lei nº 12.651/2012, Decretos nº 7.830/2012 e 8.235/2014, Lei nº 14.932/2024) sem dependência de IA generativa.
- **Dados:** Catálogo de datasets, dicionário de atributos, registro de conectores com verificação HTTP ao vivo (allowlist), importador oficial SICAR com anonimização LGPD e playground OpenAPI 3.1.

## Execução Local

```bash
npm install
cp .env.example .env
npm run dev
```

Acesse `http://localhost:3000`.

### Build e Testes Automatizados

```bash
npm run lint
npm run test
npm run build
npm start
```

## Publicação na Vercel

Importe o repositório `dmenezes007/terra-car` como projeto Vite usando Node.js 22. A Vercel usa o `vercel.json` para servir o frontend estático de `dist`, direcionar `/api/*` ao Express e abrir as rotas do React Router por link direto. Os arquivos em `data/official/` são incluídos na função da API.

O protótipo funciona com os dados incluídos no repositório. As variáveis opcionais estão em `.env.example`. O cache, as métricas e os resultados do Laboratório de Desempenho ficam na memória de cada instância e podem ser reiniciados pela plataforma.

Após o deploy, verifique `/atlas`, `/api/v1/health` e `/api/v1/openapi.json` no domínio publicado.

## Implantação com Docker (Produção Independente)

```bash
docker compose -f infra/docker-compose.production.yml up --build
```

Consulte `docs/ARCHITECTURE.md` para detalhes de arquitetura, segurança, privacidade, acessibilidade e estimativas financeiras por estágio de escala.

## Licença

Código original candidato à licença **Apache 2.0**. Bases oficiais permanecem sob suas licenças originais (Dados Abertos Gov.br / IBGE, ODbL/OpenStreetMap, CC BY-SA 4.0).

Para implantação Arm64 na Oracle Cloud, consulte [Oracle Always Free](docs/ORACLE.md).
