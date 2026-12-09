#!/bin/sh
# Cria vps/.env com senhas fortes, a partir de vps/.env.example. Não mexe num .env que já exista.
#   sh vps/scripts/gerar-segredos.sh https://seu-dominio.com.br
# Depois, copie os valores de hoje da Vercel (InfinitePay, TikTok, Meta, admins) para o vps/.env.
set -eu
cd "$(dirname "$0")/.."
URL="${1:?uso: gerar-segredos.sh https://seu-dominio.com.br}"
URL="${URL%/}"
DOMAIN="$(echo "$URL" | sed -E 's#^https?://##; s#/.*$##')"
[ -f .env ] && { echo "vps/.env já existe: nada foi alterado"; exit 1; }
hex() { openssl rand -hex "$1"; }
ANON="$(printf '{"role":"anon","iss":"%s"}' "$DOMAIN" | openssl base64 -A | tr '+/' '-_' | tr -d '=')"
sed \
  -e "s#^APP_URL=.*#APP_URL=$URL#" \
  -e "s#^APP_DOMAIN=.*#APP_DOMAIN=$DOMAIN#" \
  -e "s#^DB_PANEL_DOMAIN=.*#DB_PANEL_DOMAIN=banco.$DOMAIN#" \
  -e "s#^POSTGRES_PASSWORD=.*#POSTGRES_PASSWORD=$(hex 24)#" \
  -e "s#^SUPABASE_SERVICE_ROLE_KEY=.*#SUPABASE_SERVICE_ROLE_KEY=$(hex 32)#" \
  -e "s#^VITE_SUPABASE_ANON_KEY=.*#VITE_SUPABASE_ANON_KEY=$ANON#" \
  -e "s#^PGADMIN_PASSWORD=.*#PGADMIN_PASSWORD=$(hex 12)#" \
  -e "s#^PANEL_DB_PASSWORD=.*#PANEL_DB_PASSWORD=$(hex 16)#" \
  .env.example > .env
chmod 600 .env
echo "vps/.env criado para $URL (senhas novas geradas)."
