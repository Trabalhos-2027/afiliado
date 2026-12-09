#!/bin/sh
# Migração, passo 2: carrega a cópia da Supabase no banco da VPS (PGHOST/PGUSER/PGPASSWORD/PGDATABASE).
# Só roda em banco sem tabelas; para recarregar por cima (depois de um ensaio) use SOBRESCREVER=1.
# Precisa de OLD_SUPABASE_URL (https://<projeto>.supabase.co) e NEW_PUBLIC_URL (https://novo-dominio).
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
IN="${MIGRACAO_DIR:-/migracao}"
SQL_DIR="${DB_SQL_DIR:-$DIR/../db}"
OLD="${OLD_SUPABASE_URL:?defina OLD_SUPABASE_URL}"
NEW="${NEW_PUBLIC_URL:?defina NEW_PUBLIC_URL}"
: "${PGDATABASE:?defina PGDATABASE}"
q() { psql -v ON_ERROR_STOP=1 -X -q "$@"; }
# sem os avisos de "já existe" dos arquivos idempotentes
quiet() { PGOPTIONS="-c client_min_messages=warning" q "$@"; }

for f in banco.dump auth_users.csv storage_objects.csv contagem_origem.txt; do
  [ -f "$IN/$f" ] || { echo "[importar] falta $IN/$f (rode o passo 1)"; exit 1; }
done

tabelas=$(q -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'")
if [ "$tabelas" != "0" ] && [ "${SOBRESCREVER:-0}" != "1" ]; then
  echo "[importar] o banco da VPS já tem $tabelas tabelas. Nada foi alterado."
  echo "           Para recarregar por cima (apaga o que está na VPS), rode de novo com SOBRESCREVER=1."
  exit 1
fi

echo "[importar] preparando o banco"
quiet -f "$SQL_DIR/00_compat.sql"
quiet -c "DROP SCHEMA IF EXISTS local_auth CASCADE" -c "DROP SCHEMA IF EXISTS local_storage CASCADE" -c "DROP SCHEMA IF EXISTS public CASCADE"
# a cópia normalmente já traz o "CREATE SCHEMA public"; se não trouxer, cria vazio
pg_restore --list "$IN/banco.dump" | grep -q "SCHEMA - public" || q -c "CREATE SCHEMA public"

echo "[importar] tabelas e dados"
pg_restore --no-owner --no-privileges --exit-on-error --single-transaction --dbname "$PGDATABASE" "$IN/banco.dump"

echo "[importar] logins e lista de arquivos"
quiet -f "$SQL_DIR/02_local_auth.sql"
q -c "\copy local_auth.users (id, email, encrypted_password, user_metadata, created_at, updated_at, last_sign_in_at) FROM '$IN/auth_users.csv' WITH (FORMAT csv, HEADER true)"
q -c "\copy local_storage.objects (bucket, name, content_type, size, updated_at) FROM '$IN/storage_objects.csv' WITH (FORMAT csv, HEADER true)"

echo "[importar] trocando o endereço das imagens"
q -v velho="${OLD%/}/storage/v1/object/public/" -v novo="${NEW%/}/storage/v1/object/public/" -f "$DIR/trocar-urls.sql"

if [ -n "${PANEL_DB_PASSWORD:-}" ]; then
  echo "[importar] usuário só-leitura do painel"
  q -v senha="$PANEL_DB_PASSWORD" -f "$SQL_DIR/03_painel_leitura.sql"
fi

echo "[importar] conferindo"
q -tA -F' ' -f "$DIR/contagem.sql" > "$IN/contagem_vps.txt"
if ! diff "$IN/contagem_origem.txt" "$IN/contagem_vps.txt"; then
  echo "[importar] ERRO: as contagens acima não batem (origem < > VPS)"
  exit 1
fi
logins=$(q -tAc "SELECT count(*) FROM local_auth.users")
esperado=$(($(wc -l < "$IN/auth_users.csv") - 1))
[ "$logins" = "$esperado" ] || { echo "[importar] ERRO: logins $logins de $esperado"; exit 1; }
echo "[importar] ok: $(wc -l < "$IN/contagem_vps.txt" | tr -d ' ') tabelas iguais à origem, $logins logins"
