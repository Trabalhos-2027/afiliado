-- Compatibilidade com o banco que veio da Supabase.
-- As tabelas trazem políticas de RLS feitas para os papéis da Supabase (anon, authenticated).
-- Na VPS ninguém entra com esses papéis: eles existem só para a cópia do banco não falhar.
-- O app conecta como dono das tabelas, que não passa pelo RLS.
DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- extensões no mesmo lugar da Supabase (schema "extensions")
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
