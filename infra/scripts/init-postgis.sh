#!/usr/bin/env bash
set -euo pipefail

# Terra CAR — Mode B PostgreSQL/PostGIS Initialization Helper
# Usage: DATABASE_URL="postgres://user:pass@host:5432/terracar" ./infra/scripts/init-postgis.sh

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "Erro: defina DATABASE_URL antes de executar a migração PostGIS (Modo B)." >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MIGRATION_FILE="${SCRIPT_DIR}/../migrations/001_initial_postgis.sql"

echo "[Terra CAR] Aplicando migração PostGIS: ${MIGRATION_FILE}"
psql "${DATABASE_URL}" -v ON_ERROR_STOP=1 -f "${MIGRATION_FILE}"
echo "[Terra CAR] Migração concluída com sucesso."
