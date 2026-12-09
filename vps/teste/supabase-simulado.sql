-- "Supabase de mentira" para ensaiar a migração (só dados de teste, nada real).
-- Rodar num banco vazio, depois de vps/db/00_compat.sql e vps/db/01_schema.sql:
--   psql -v base='http://HOST:8765/storage/v1/object/public/' -f supabase-simulado.sql
-- Senha das contas de teste: senha-teste-123

CREATE SCHEMA auth;
CREATE SCHEMA storage;
CREATE PUBLICATION supabase_realtime;

CREATE TABLE auth.users (
  instance_id UUID, id UUID PRIMARY KEY, aud VARCHAR(255), role VARCHAR(255),
  email VARCHAR(255), encrypted_password VARCHAR(255),
  raw_user_meta_data JSONB, raw_app_meta_data JSONB,
  created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ, last_sign_in_at TIMESTAMPTZ, deleted_at TIMESTAMPTZ
);
CREATE TABLE storage.buckets (id TEXT PRIMARY KEY, name TEXT, public BOOLEAN);
CREATE TABLE storage.objects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id TEXT, name TEXT, owner UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW(), metadata JSONB
);
INSERT INTO storage.buckets VALUES ('avatars', 'avatars', true), ('community-posts', 'community-posts', true);

INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_user_meta_data, created_at, updated_at, last_sign_in_at, deleted_at) VALUES
  -- hash no formato da Supabase ($2a$)
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'ana.teste@app.conexoescreator.local',
   extensions.crypt('senha-teste-123', extensions.gen_salt('bf', 10)), '{"username":"ana.teste","name":"Ana Teste"}',
   NOW() - INTERVAL '30 days', NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day', NULL),
  -- mesmo bcrypt com prefixo $2b$
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'Bruno.Teste@app.conexoescreator.local',
   replace(extensions.crypt('senha-teste-123', extensions.gen_salt('bf', 10)), '$2a$', '$2b$'), '{"username":"bruno.teste","name":"Bruno Teste"}',
   NOW() - INTERVAL '20 days', NOW() - INTERVAL '2 days', NULL, NULL),
  -- apagado: não deve ir
  ('33333333-3333-4333-8333-333333333333', 'authenticated', 'authenticated', 'apagado@app.conexoescreator.local',
   extensions.crypt('x', extensions.gen_salt('bf', 4)), '{}', NOW(), NOW(), NULL, NOW()),
  -- sem senha: não deve ir
  ('44444444-4444-4444-8444-444444444444', 'authenticated', 'authenticated', 'semsenha@app.conexoescreator.local',
   '', '{}', NOW(), NOW(), NULL, NULL);

INSERT INTO public.users ("openId", username, name, email, "loginMethod") VALUES
  ('11111111-1111-4111-8111-111111111111', 'ana.teste', 'Ana Teste', 'ana.teste@app.conexoescreator.local', 'password'),
  ('22222222-2222-4222-8222-222222222222', 'bruno.teste', 'Bruno Teste', 'bruno.teste@app.conexoescreator.local', 'password');

INSERT INTO public.creator_profiles ("userId", "profileImageUrl")
SELECT id, :'base' || 'avatars/profile-' || id || '.png?v=1700000000' FROM public.users WHERE username = 'ana.teste';

INSERT INTO public.community_posts ("userId", content, "imageUrl")
SELECT id, 'post de teste', :'base' || 'community-posts/' || id || '/1700000000.jpg' FROM public.users WHERE username = 'bruno.teste';

INSERT INTO public.brands (slug, name, "logoUrl") VALUES ('marca-teste', 'Marca Teste', :'base' || 'avatars/brands/logo-teste.png');
INSERT INTO public.brand_products ("brandId", slug, name, "imageUrls")
SELECT id, 'produto-teste', 'Produto Teste', jsonb_build_array(:'base' || 'avatars/brands/product-teste.png', '/products/local.webp')
FROM public.brands WHERE slug = 'marca-teste';

INSERT INTO storage.objects (bucket_id, name, metadata)
SELECT 'avatars', 'profile-' || id || '.png', '{"mimetype":"image/png","size":69}' FROM public.users WHERE username = 'ana.teste';
INSERT INTO storage.objects (bucket_id, name, metadata)
SELECT 'community-posts', id || '/1700000000.jpg', '{"mimetype":"image/jpeg","size":69}' FROM public.users WHERE username = 'bruno.teste';
INSERT INTO storage.objects (bucket_id, name, metadata) VALUES
  ('avatars', 'brands/logo-teste.png', '{"mimetype":"image/png","size":69}'),
  ('avatars', 'brands/product-teste.png', '{"mimetype":"image/png","size":69}'),
  ('avatars', 'materials/apresentação 1.pdf', '{"mimetype":"application/pdf","size":17}'),
  ('avatars', 'materials/.emptyFolderPlaceholder', '{"mimetype":"text/plain","size":0}');
