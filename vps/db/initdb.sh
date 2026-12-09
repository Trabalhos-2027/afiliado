#!/bin/sh
# Primeira subida do banco (pasta de dados vazia). Roda uma vez só.
#  - papéis de compatibilidade com o banco que veio da Supabase
#  - INIT_SCHEMA=1: tabelas vazias (instalação nova ou teste). Na migração fica 0:
#    as tabelas vêm da Supabase (vps/scripts/migrar.sh)
#  - PANEL_DB_PASSWORD: usuário só-leitura para o painel do banco
set -e
run() { psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" "$@"; }
run -f /schema/00_compat.sql
if [ "${INIT_SCHEMA:-0}" = "1" ]; then
  echo "[init] criando as tabelas (vazias)"
  run -f /schema/01_schema.sql
else
  echo "[init] banco sem tabelas: aguardando a migração"
fi
if [ -n "${PANEL_DB_PASSWORD:-}" ]; then
  run -v senha="$PANEL_DB_PASSWORD" -f /schema/03_painel_leitura.sql
fi
