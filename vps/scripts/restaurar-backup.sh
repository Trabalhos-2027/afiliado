#!/usr/bin/env bash
# Volta o banco (e, se pedir, as imagens) para um backup diário. Roda na VPS.
#   bash vps/scripts/restaurar-backup.sh                       lista os backups
#   bash vps/scripts/restaurar-backup.sh db_2026-12-20_0330.dump [uploads_2026-12-20_0330.tar.gz]
# Antes de restaurar, faz um backup do estado atual (por segurança).
set -euo pipefail
container() { docker ps -a --filter "label=conexoes.papel=$1" --format '{{.Names}}' | head -1; }
envof() { docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$1" | sed -n "s/^$2=//p" | head -1; }
volume() { docker inspect -f "{{range .Mounts}}{{if eq .Destination \"$2\"}}{{.Name}}{{end}}{{end}}" "$1"; }
DB="$(container banco)"; APP="$(container app)"; BK="$(container backup)"
NET="$(docker inspect -f '{{range $k, $v := .NetworkSettings.Networks}}{{println $k}}{{end}}' "$DB" | head -1)"
BACKUPS="$(volume "$BK" /backups)"; UPLOADS="$(volume "$APP" /data/uploads)"
PG=(-e PGHOST="$DB" -e PGSSLMODE=require -e PGUSER="$(envof "$DB" POSTGRES_USER)" -e PGPASSWORD="$(envof "$DB" POSTGRES_PASSWORD)" -e PGDATABASE="$(envof "$DB" POSTGRES_DB)")

if [ $# -eq 0 ]; then
  docker run --rm -v "$BACKUPS:/backups:ro" postgres:17 ls -lh /backups
  exit 0
fi
FILE="$1"; TAR="${2:-}"
echo "backup de segurança do estado atual..."
docker exec "$BK" sh -c 'pg_dump --format=custom --no-owner --file "/backups/antes-de-restaurar_$(date +%Y-%m-%d_%H%M).dump"'
docker stop "$APP" >/dev/null
trap 'docker start "$APP" >/dev/null 2>&1 || true' EXIT
echo "restaurando o banco de $FILE..."
docker run --rm --network "$NET" -v "$BACKUPS:/backups:ro" "${PG[@]}" postgres:17 \
  pg_restore --clean --if-exists --no-owner --single-transaction --exit-on-error --dbname "$(envof "$DB" POSTGRES_DB)" "/backups/$FILE"
if [ -n "$TAR" ]; then
  echo "restaurando as imagens de $TAR..."
  docker run --rm --user 1000:1000 -v "$BACKUPS:/backups:ro" -v "$UPLOADS:/data/uploads" postgres:17 \
    sh -c "tar -xzf /backups/$TAR -C /data"
fi
echo "pronto."
