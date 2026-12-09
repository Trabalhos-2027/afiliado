#!/bin/sh
# Migração, passo 1: copia da Supabase para a pasta MIGRACAO_DIR. Só LÊ a Supabase.
#   banco.dump           tabelas e dados do sistema (schema public)
#   auth_users.csv       logins (id e hash bcrypt das senhas: as senhas atuais continuam valendo)
#   storage_objects.csv  lista dos arquivos enviados (fotos, capas, materiais)
#   contagem_origem.txt  linhas de cada tabela, para conferir depois
# Precisa de SOURCE_DATABASE_URL (Supabase → Connect → Session pooler, porta 5432).
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
OUT="${MIGRACAO_DIR:-/migracao}"
SRC="${SOURCE_DATABASE_URL:?defina SOURCE_DATABASE_URL}"
mkdir -p "$OUT"
q() { psql "$SRC" -v ON_ERROR_STOP=1 -X -q "$@"; }

echo "[exportar] conectando na origem"
q -tAc "SELECT 'ok: ' || current_database() || ', ' || split_part(version(), ' ', 2)"

echo "[exportar] banco (tabelas do sistema)"
pg_dump "$SRC" --format=custom --no-owner --no-privileges --no-publications --no-subscriptions \
  --schema=public --file "$OUT/banco.dump"

echo "[exportar] logins"
q -c "\copy (SELECT id, lower(email) AS email, encrypted_password, COALESCE(raw_user_meta_data, '{}'::jsonb) AS user_metadata, created_at, COALESCE(updated_at, created_at) AS updated_at, last_sign_in_at FROM auth.users WHERE email IS NOT NULL AND COALESCE(encrypted_password, '') <> '' AND deleted_at IS NULL ORDER BY created_at) TO '$OUT/auth_users.csv' WITH (FORMAT csv, HEADER true)"

echo "[exportar] lista de arquivos"
q -c "\copy (SELECT bucket_id AS bucket, name, metadata->>'mimetype' AS content_type, NULLIF(metadata->>'size', '')::bigint AS size, COALESCE(updated_at, created_at) AS updated_at FROM storage.objects WHERE name IS NOT NULL AND name NOT LIKE '%.emptyFolderPlaceholder' ORDER BY bucket_id, name) TO '$OUT/storage_objects.csv' WITH (FORMAT csv, HEADER true)"

echo "[exportar] contagem de linhas"
q -tA -F' ' -f "$DIR/contagem.sql" > "$OUT/contagem_origem.txt"
date -u +%Y-%m-%dT%H:%M:%SZ > "$OUT/exportado_em.txt"

echo "[exportar] pronto: $(wc -l < "$OUT/contagem_origem.txt" | tr -d ' ') tabelas," \
  "$(($(wc -l < "$OUT/auth_users.csv") - 1)) logins," \
  "$(($(wc -l < "$OUT/storage_objects.csv") - 1)) arquivos"
