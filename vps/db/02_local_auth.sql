-- Login e arquivos sem Supabase (VPS). Tudo idempotente: pode rodar quantas vezes quiser.
-- O servidor roda este arquivo sozinho ao subir com AUTH_PROVIDER=local (server/vps/localSupabase.ts).
--
-- local_auth.users guarda o mesmo id (UUID) e o mesmo hash bcrypt da Supabase (auth.users),
-- então as senhas antigas continuam valendo e users."openId" não muda.

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE SCHEMA IF NOT EXISTS local_auth;

CREATE TABLE IF NOT EXISTS local_auth.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(320) NOT NULL,
  encrypted_password TEXT NOT NULL,
  user_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_sign_in_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS local_auth_users_email ON local_auth.users (lower(email));

CREATE TABLE IF NOT EXISTS local_auth.sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES local_auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS local_auth_sessions_user ON local_auth.sessions (user_id);

-- só o hash (sha256) do refresh token fica no banco
CREATE TABLE IF NOT EXISTS local_auth.refresh_tokens (
  token_hash TEXT PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES local_auth.sessions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS local_auth_refresh_session ON local_auth.refresh_tokens (session_id);

-- chave ES256 que assina os tokens; criada na primeira subida
CREATE TABLE IF NOT EXISTS local_auth.signing_keys (
  kid TEXT PRIMARY KEY,
  private_jwk JSONB NOT NULL,
  public_jwk JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE SCHEMA IF NOT EXISTS local_storage;

-- arquivos enviados (ficam no disco em UPLOADS_DIR/<bucket>/<name>)
CREATE TABLE IF NOT EXISTS local_storage.objects (
  bucket TEXT NOT NULL,
  name TEXT NOT NULL,
  content_type TEXT,
  size BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (bucket, name)
);
