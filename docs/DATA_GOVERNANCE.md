# Governança de Dados e Pipeline de Ingestão — Terra CAR

## 1. Princípio Central de Governança

Nenhuma carga manual de usuário é promovida automaticamente ao catálogo oficial. Toda ingestão percorre um ciclo rastreável em seis estágios:

```
Fonte → Aquisição → Validação Espacial/LGPD → Normalização → Quarentena → Publicação Administrativa
```

---

## 2. Etapas Implementadas no Pipeline (`/api/v1/import/geojson`)

1. **Identificação e Integridade:** gera um identificador único de execução (`ing_<hex>`) e calcula o hash criptográfico **SHA-256** do lote recebido.
2. **Validação Espacial Rigorosa (WGS 84):**
   - Verifica coordenadas finitas dentro de `[-180, 180] × [-90, 90]`.
   - Para `Polygon` e `MultiPolygon`, exige anéis com no mínimo 4 vértices, fechamento exato (`primeiro vértice === último vértice`) e área geodésica positiva (`> 0 ha`).
   - Feições inválidas são rejeitadas com registro detalhado em `validationErrors`. Se todas as feições forem inválidas, a execução é encerrada com status `rejected` e HTTP `422`.
3. **Deduplicação:** calcula impressão digital de geometria + ID por feição para ignorar duplicatas no lote (`duplicateCount`).
4. **Sanitização LGPD (Allowlist Positiva):**
   - Bloqueia explicitamente qualquer atributo pessoal (`cpf`, `cnpj`, `nome_prop`, `propriet`, `titular`, `telefone`, `email`, `endereco`, `rg`, etc.), contabilizando em `piiFieldsBlocked`.
   - Retém apenas atributos previstos na allowlist pública cadastral/territorial.
5. **Isolamento em Quarentena:**
   - Lotes válidos recebem `status: 'quarantined'` e `classification: 'unverified'`.
   - No Atlas, aparecem rotulados explicitamente como **Camada GeoJSON em Quarentena (Sessão · Não Oficial)**.
6. **Publicação Administrativa (`POST /api/v1/admin/ingestions/:id/publish`):**
   - Rota estritamente protegida no servidor por `TERRACAR_ADMIN_TOKEN` (comparação em tempo constante via `crypto.timingSafeEqual` sobre digests SHA-256).
   - **Fail-closed:** se `TERRACAR_ADMIN_TOKEN` não estiver definido no servidor ou o cabeçalho `X-TerraCAR-Admin-Token` não conferir, a requisição é recusada com HTTP `403`.
   - Quando aprovada, registra `publishedAt`, `reviewedBy`, `reviewNotes` e promove a classificação para `third_party_authorized` (ou `official` apenas mediante atesto explícito do curador administrativo).

---

## 3. Auditoria Operacional

Todas as execuções (rejeitadas, em quarentena ou promovidas) ficam consultáveis via `GET /api/v1/ingestions` e visíveis na tabela de governança do módulo **Monitor** (`/monitor`). No Modo B (PostGIS), a persistência é gravada na tabela `ingestion_executions` definida em `infra/migrations/001_initial_postgis.sql`.
