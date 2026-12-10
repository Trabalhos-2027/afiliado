#!/usr/bin/env bash
# Grava o acesso à Supabase usado na migração (vps/.env.migracao), sem a senha aparecer na tela.
# Roda NA VPS (Coolify → Terminal → localhost):
#   bash /opt/conexoes/vps/scripts/colar-acesso-supabase.sh
# Aceita a URI do "Session pooler" (porta 5432) ou a do "Transaction pooler" (6543, troca sozinho para 5432).
# Só testa a leitura: nada na Supabase é alterado.
# Se a colagem vier errada, pede de novo (até 5 vezes) e joga fora o resto do que foi colado,
# para nada cair no terminal como comando.
set -euo pipefail
VPS="$(cd "$(dirname "$0")/.." && pwd)"

drenar() { while IFS= read -rs -t 1 _; do :; done; }

tentativa=0
while :; do
  tentativa=$((tentativa + 1))
  [ "$tentativa" -le 5 ] || { echo "Tentativas esgotadas. Nada foi gravado. Rode o comando de novo quando tiver a linha certa."; exit 1; }
  echo
  echo "Cole a URI do banco da Supabase (com a senha) e aperte Enter."
  echo "O que você colar não aparece na tela."
  URI=""
  IFS= read -rs URI || true
  drenar || true
  echo
  URI="$(printf '%s' "$URI" | tr -d '[:space:]')"

  case "$URI" in
    postgres://*|postgresql://*) ;;
    *) echo "Isso não parece a URI do banco (ela começa com postgresql://). Copie de novo e cole aqui."; continue ;;
  esac
  case "$URI" in
    *YOUR-*PASSWORD*|*SUA-SENHA*) echo "Troque [YOUR-DATABASE-PASSWORD] pela senha do banco e cole de novo."; continue ;;
  esac

  # o pg_dump precisa do modo sessão: porta 5432 do pooler; tira opções da Vercel (ex.: ?pgbouncer=true) e exige SSL
  URI="$(printf '%s' "$URI" | sed -E 's#(pooler\.supabase\.com):6543#\1:5432#; s#\?.*$##')?sslmode=require"

  # código do projeto: usuário <papel>.<código> no pooler (postgres.xxx ou migracao_vps.xxx) ou host db.<código>.supabase.co
  REF="$(printf '%s' "$URI" | sed -nE 's#^postgres(ql)?://[a-z_]+\.([a-z0-9]+):.*#\2#p')"
  [ -n "$REF" ] || REF="$(printf '%s' "$URI" | sed -nE 's#.*@db\.([a-z0-9]+)\.supabase\.co.*#\1#p')"
  [ -n "$REF" ] || { echo "Não achei o código do projeto na URI. Copie de novo e cole aqui."; continue; }

  echo "Testando o acesso (só leitura)..."
  export SOURCE_DATABASE_URL="$URI"
  if ! RESULT="$(docker run --rm -e SOURCE_DATABASE_URL postgres:17 \
      sh -c 'psql "$SOURCE_DATABASE_URL" -v ON_ERROR_STOP=1 -tAc "select count(*) from public.users"' 2>&1)"; then
    echo "Não consegui entrar no banco da Supabase. Confira se copiou a linha inteira e cole de novo."
    printf '%s\n' "$RESULT" | grep -v -i "password" | tail -3
    continue
  fi
  break
done

# grava num arquivo provisório e só depois troca de nome: quem espera o arquivo nunca lê pela metade
umask 077
mkdir -p "$VPS/migracao" && chmod 700 "$VPS/migracao"
TMP="$VPS/migracao/.acesso.tmp"
Q="$(printf '%s' "$URI" | sed "s/'/'\\\\''/g")"
{
  echo "# Só para a migração. Apague depois: tem a senha do banco da Supabase."
  echo "SOURCE_DATABASE_URL='$Q'"
  echo "OLD_SUPABASE_URL=https://$REF.supabase.co"
} > "$TMP"
chmod 600 "$TMP"
mv -f "$TMP" "$VPS/.env.migracao"
echo "Acesso gravado em vps/.env.migracao (projeto $REF, $(printf '%s' "$RESULT" | tail -1) usuários na Supabase)."
echo "Pode avisar o Claude que já está pronto para o ensaio."
