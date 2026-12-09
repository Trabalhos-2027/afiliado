#!/usr/bin/env bash
# Migração Supabase → VPS num comando. Roda NA VPS, com o sistema já no ar (docker compose ou Coolify):
#   bash vps/scripts/migrar.sh
# Lê vps/.env.migracao (acesso à Supabase). O resto (senhas do banco, domínio) vem dos próprios contêineres.
# Pode rodar quantas vezes quiser: o primeiro é o ensaio; os seguintes precisam de SOBRESCREVER=1.
# A Supabase só é LIDA: nada lá é apagado ou alterado.
set -euo pipefail
VPS="$(cd "$(dirname "$0")/.." && pwd)"
[ -f "$VPS/.env.migracao" ] || { echo "rode antes: bash vps/scripts/colar-acesso-supabase.sh"; exit 1; }
SOBRESCREVER_DO_COMANDO="${SOBRESCREVER:-}"
set -a; . "$VPS/.env.migracao"; set +a
# o que vem no comando (SOBRESCREVER=1 bash ...) vale mais que o arquivo
[ -z "$SOBRESCREVER_DO_COMANDO" ] || SOBRESCREVER="$SOBRESCREVER_DO_COMANDO"
: "${SOURCE_DATABASE_URL:?falta SOURCE_DATABASE_URL em vps/.env.migracao}"
: "${OLD_SUPABASE_URL:?falta OLD_SUPABASE_URL em vps/.env.migracao}"
PG_IMAGE="${PG_IMAGE:-postgres:17}"
NODE_IMAGE="${NODE_IMAGE:-node:22-bookworm-slim}"

step() { printf '\n=== %s ===\n' "$*"; }
container() { docker ps -a --filter "label=conexoes.papel=$1" --format '{{.Names}}' | head -1; }
envof() { docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$1" | sed -n "s/^$2=//p" | head -1; }

DB="$(container banco)"; APP="$(container app)"
[ -n "$DB" ] && [ -n "$APP" ] || { echo "não achei os contêineres do sistema (banco/app). Suba o sistema antes."; exit 1; }
NET="$(docker inspect -f '{{range $k, $v := .NetworkSettings.Networks}}{{println $k}}{{end}}' "$DB" | head -1)"
UPLOADS="$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data/uploads"}}{{.Name}}{{end}}{{end}}' "$APP")"
export PGUSER="$(envof "$DB" POSTGRES_USER)" PGPASSWORD="$(envof "$DB" POSTGRES_PASSWORD)" PGDATABASE="$(envof "$DB" POSTGRES_DB)"
export PANEL_DB_PASSWORD="$(envof "$DB" PANEL_DB_PASSWORD)"
export NEW_PUBLIC_URL="$(envof "$APP" APP_URL)"
export SOURCE_DATABASE_URL OLD_SUPABASE_URL SOBRESCREVER="${SOBRESCREVER:-0}"
[ -n "$UPLOADS" ] && [ -n "$NEW_PUBLIC_URL" ] || { echo "contêiner do app sem volume /data/uploads ou sem APP_URL"; exit 1; }
# a cópia tem dados pessoais e hashes de senha: pasta fechada só para o dono
mkdir -p "$VPS/migracao" && chmod 700 "$VPS/migracao"
MIG="$VPS/migracao/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$MIG"
echo "banco: $DB | app: $APP | rede: $NET | arquivos: $UPLOADS"
echo "novo endereço: $NEW_PUBLIC_URL | cópia em: $MIG"

step "1/5 copiando da Supabase (só leitura)"
docker run --rm -v "$MIG:/migracao" -v "$VPS/scripts:/scripts:ro" -e SOURCE_DATABASE_URL \
  "$PG_IMAGE" sh /scripts/exportar-supabase.sh

step "2/5 parando o site na VPS"
docker stop "$APP" >/dev/null
trap 'docker start "$APP" >/dev/null 2>&1 || true' EXIT

step "3/5 carregando no banco da VPS"
docker run --rm --network "$NET" -v "$MIG:/migracao" -v "$VPS/scripts:/scripts:ro" -v "$VPS/db:/db:ro" \
  -e PGHOST="$DB" -e PGSSLMODE=require -e PGUSER -e PGPASSWORD -e PGDATABASE -e DB_SQL_DIR=/db \
  -e OLD_SUPABASE_URL -e NEW_PUBLIC_URL -e PANEL_DB_PASSWORD -e SOBRESCREVER \
  "$PG_IMAGE" sh /scripts/importar-na-vps.sh

step "4/5 copiando os arquivos (fotos, capas, materiais)"
# quem copia roda como o usuário do app (1000) e precisa ler a lista; a pasta de cima continua fechada (700)
chmod 755 "$MIG" && chmod 644 "$MIG/storage_objects.csv"
docker run --rm --user 1000:1000 -v "$UPLOADS:/data/uploads" -v "$MIG:/migracao:ro" -v "$VPS/scripts:/scripts:ro" \
  -e OLD_SUPABASE_URL -e UPLOADS_DIR=/data/uploads \
  "$NODE_IMAGE" node /scripts/copiar-arquivos.mjs /migracao/storage_objects.csv

step "5/5 religando o site"
docker start "$APP" >/dev/null
trap - EXIT
for _ in $(seq 1 60); do
  status="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$APP")"
  [ "$status" = "healthy" ] && break
  sleep 3
done
echo "site: $status"
[ "$status" = "healthy" ] || { docker logs --tail 50 "$APP"; exit 1; }
echo
echo "Migração concluída. Cópia guardada em $MIG (tem dados pessoais: apague quando não precisar mais)."
echo "Depois de virar o domínio, confira se entrou algo novo na Supabase: bash vps/scripts/conferir-sobras.sh $MIG"
