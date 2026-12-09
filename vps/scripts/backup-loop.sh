#!/bin/sh
# Backup diário (03:30, horário de Brasília) do banco e das imagens enviadas.
# Guarda BACKUP_KEEP_DAYS dias em /backups (volume "backups").
# Para ter cópia fora da VPS, ver vps/LEIAME.md (backup externo).
set -eu
KEEP="${BACKUP_KEEP_DAYS:-14}"
run_backup() {
  stamp="$(date +%Y-%m-%d_%H%M)"
  echo "[backup] $stamp banco"
  pg_dump --format=custom --no-owner --file "/backups/db_$stamp.dump"
  echo "[backup] $stamp imagens"
  tar -czf "/backups/uploads_$stamp.tar.gz" -C /data uploads 2>/dev/null || true
  find /backups -type f -mtime +"$KEEP" -delete
  echo "[backup] ok"
}
# um backup logo ao subir, depois todo dia às 03:30
run_backup || echo "[backup] falhou ao subir"
while true; do
  now=$(date +%s)
  next=$(date -d "$(date +%Y-%m-%d) 03:30" +%s 2>/dev/null || echo $((now + 86400)))
  [ "$next" -le "$now" ] && next=$((next + 86400))
  sleep $((next - now))
  run_backup || echo "[backup] falhou"
done
