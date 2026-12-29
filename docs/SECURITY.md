# Segurança da Informação, Privacidade e Conformidade LGPD — Terra CAR

## 1. Modelo de Ameaças e Fronteiras de Confiança

| Superfície | Risco Mitigado | Controle Implementado |
| --- | --- | --- |
| Consultas granulares (`POST /api/v1/query`) | Filtros arbitrários, poluição de parâmetros, DoS por paginação irrestrita | Validação estrita `querySchema.strict()` (Zod), limite `pageSize <= 100`, limites numéricos de `bbox` WGS 84 e rate limiting por IP (`createRateLimiter`). |
| Banco relacional/espacial (Modo B PostGIS) | Injeção SQL | `server/repositories/postgisAdapter.ts` utiliza allowlists estáticas de tabelas/colunas e placeholders posicionais `$1..$N` (zero interpolação de entrada do usuário). |
| Ingestão de GeoJSON (`POST /api/v1/import/geojson`) | Vazamento de dados pessoais (LGPD), geometrias corrompidas, falsificação de dado oficial | Allowlist positiva de atributos públicos, bloqueio explícito de campos PII, validação WGS 84 de anéis fechados, quarentena isolada (`classification: 'unverified'`). |
| Promoção administrativa (`POST /api/v1/admin/ingestions/:id/publish`) | Escalação de privilégio ou publicação indevida por usuário público | Autenticação server-side por `X-TerraCAR-Admin-Token` validada com `crypto.timingSafeEqual` sobre digests SHA-256; política **fail-closed (HTTP 403)** se `TERRACAR_ADMIN_TOKEN` estiver ausente. |
| Sondagem de fontes externas (`POST /api/v1/sources/:id/probe`) | SSRF para rede interna ou metadados de nuvem | Apenas IDs registrados na allowlist institucional de domínios públicos autorizados; nenhuma URL arbitrária fornecida pelo usuário é requisitada. |
| Exportação CSV e OOXML `.xlsx` | Injeção de fórmulas em planilhas (`=`, `+`, `-`, `@`) | Sanitização preventiva de células textuais iniciadas por operadores de fórmula tanto no CSV quanto no gerador binário OOXML (`server/exports/ooxmlXlsx.ts`). |
| Cabeçalhos HTTP e navegador | XSS, clickjacking, MIME sniffing | Content-Security-Policy restritiva, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, sanitização de renderização React sem `dangerouslySetInnerHTML` sobre dados de usuário. |

---

## 2. Privacidade por Design (LGPD — Lei nº 13.709/2018)

- O Terra CAR **não coleta, não armazena e não expõe** CPF, CNPJ, RG, nome de proprietários/posseiros, telefones, e-mails ou endereços residenciais.
- Preferências de acessibilidade e consultas salvas permanecem exclusivamente no `localStorage` do navegador do usuário, sem rastreamento comportamental ou cookies de terceiros.
- O módulo **Privacidade** (`/privacidade`) documenta abertamente esse escopo ao cidadão.

---

## 3. Gestão de Segredos

- Nenhum segredo ou chave é gravado no repositório ou exposto ao bundle cliente (`VITE_*`).
- O arquivo `.env.example` lista apenas placeholders vazios (`TERRACAR_ADMIN_TOKEN=`, `DATABASE_URL=`, `CONECTA_GOV_CLIENT_ID=`, `CONECTA_GOV_CLIENT_SECRET=`).
- Auditoria de dependências verificada via `bun audit --audit-level=high` (0 vulnerabilidades altas ou críticas).
