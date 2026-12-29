# Guia de Implantação — Terra CAR (Modo A e Modo B)

## 1. Requisitos

- Node.js 20+ (compatível com `tsx` e Vite 8)
- (Modo B opcional) PostgreSQL 16 + PostGIS 3.4 + `psql`

---

## 2. Implantação no Modo A (Protótipo Funcional / Preview)

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente a partir do modelo
cp .env.example .env
# Defina TERRACAR_ADMIN_TOKEN caso deseje habilitar a promoção administrativa de lotes em quarentena.

# 3. Validar tipos e executar testes
npm run lint
npm test

# 4. Gerar bundle de produção
npm run build

# 5. Iniciar servidor (porta 3000)
NODE_ENV=production npm start
```

Verificações pós-subida:
- `GET /api/v1/health` → `200 OK`
- `GET /api/v1/readiness` → `200 OK` (confirma 27 UFs, 92 municípios RJ e séries históricas carregadas)
- `GET /api/v1/openapi.json` → Especificação OpenAPI 3.1.0

---

## 3. Implantação no Modo B (Produção com PostgreSQL/PostGIS)

1. Provisione uma instância PostgreSQL 16 com extensão `postgis` habilitada.
2. Defina `DATABASE_URL` e `TERRA_CAR_MODE=production` no ambiente do servidor.
3. Aplique a migração versionada com índices GiST e tabela de quarentena:

```bash
DATABASE_URL="postgres://usuario:senha@host:5432/terracar" ./infra/scripts/init-postgis.sh
```

4. Configure `TERRACAR_ADMIN_TOKEN` via cofre de segredos (nunca em código ou repositório) para habilitar `POST /api/v1/admin/ingestions/:id/publish`.
5. Para escala nacional (5.570 municípios / milhões de imóveis CAR), adicione:
   - **Valkey/Redis** (`VALKEY_URL`) para cache distribuído de consultas granulares;
   - **Martin ou Tegola** sobre o PostGIS (ou arquivos **PMTiles** em Object Storage + CDN) para o endpoint `/api/v1/tiles/:layer/:z/:x/:y`;
   - **Credenciais Conecta gov.br** (`CONECTA_GOV_CLIENT_ID`, `CONECTA_GOV_CLIENT_SECRET`, `CONECTA_GOV_TOKEN_URL`) somente após credenciamento institucional oficial.
