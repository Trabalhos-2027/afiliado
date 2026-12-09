#!/usr/bin/env bash
# Depois da virada: conta de novo as tabelas na Supabase e mostra o que mudou desde a cópia
# (algo gravado no site antigo entre a cópia e a virada do domínio).
#   bash vps/scripts/conferir-sobras.sh vps/migracao/<pasta-da-migração>
set -euo pipefail
VPS="$(cd "$(dirname "$0")/.." && pwd)"
MIG="$(cd "${1:?informe a pasta da migração}" && pwd)"
set -a; . "$VPS/.env.migracao"; set +a
docker run --rm -v "$MIG:/migracao" -v "$VPS/scripts:/scripts:ro" -e SOURCE_DATABASE_URL "${PG_IMAGE:-postgres:17}" \
  sh -c 'psql "$SOURCE_DATABASE_URL" -X -q -tA -F" " -f /scripts/contagem.sql > /migracao/contagem_depois.txt'
if diff "$MIG/contagem_origem.txt" "$MIG/contagem_depois.txt"; then
  echo "Nada novo na Supabase desde a cópia."
else
  echo "Acima: tabelas que mudaram na Supabase depois da cópia (< na cópia, > agora). Trazer esses registros à mão."
fi
