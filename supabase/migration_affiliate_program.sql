-- Programa de afiliados: desafios, regras de pontos, pontos por produto e materiais.
-- Execute no SQL Editor do Supabase. Aditivo e idempotente.
-- Não mexe nas missões de crescimento já existentes.

CREATE TABLE IF NOT EXISTS affiliate_challenges (
  id SERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  "brandId" INTEGER REFERENCES brands(id) ON DELETE SET NULL,
  "instagramHandle" VARCHAR(100) NOT NULL,
  "startsAt" TIMESTAMPTZ,
  "endsAt" TIMESTAMPTZ,
  status VARCHAR(16) NOT NULL DEFAULT 'active',
  "createdBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT affiliate_challenges_status_check CHECK (status IN ('active', 'ended'))
);

CREATE INDEX IF NOT EXISTS idx_affiliate_challenges_status ON affiliate_challenges (status, "endsAt");

CREATE TABLE IF NOT EXISTS affiliate_point_rules (
  id INTEGER PRIMARY KEY DEFAULT 1,
  "storyPoints" INTEGER NOT NULL DEFAULT 10,
  "feedPoints" INTEGER NOT NULL DEFAULT 5,
  "reelPoints" INTEGER NOT NULL DEFAULT 10,
  "salePoints" INTEGER NOT NULL DEFAULT 15,
  "redeemMinPoints" INTEGER NOT NULL DEFAULT 100,
  "redeemMinSales" INTEGER NOT NULL DEFAULT 5,
  "redeemItemLimit" INTEGER NOT NULL DEFAULT 1,
  "redeemDays" INTEGER NOT NULL DEFAULT 15,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT affiliate_point_rules_singleton CHECK (id = 1)
);

INSERT INTO affiliate_point_rules (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS affiliate_product_points (
  "brandProductId" INTEGER PRIMARY KEY REFERENCES brand_products(id) ON DELETE CASCADE,
  "pointsCost" INTEGER NOT NULL,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT affiliate_product_points_nonnegative CHECK ("pointsCost" >= 0)
);

CREATE TABLE IF NOT EXISTS affiliate_materials (
  id SERIAL PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  "fileUrl" VARCHAR(1024) NOT NULL,
  "mimeType" VARCHAR(80),
  "sizeBytes" INTEGER,
  kind VARCHAR(24) NOT NULL DEFAULT 'imagem',
  "brandId" INTEGER REFERENCES brands(id) ON DELETE SET NULL,
  "createdBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_affiliate_materials_created ON affiliate_materials ("createdAt" DESC);

-- Preço e comissão de venda (checkout InfinitePay). Não altera o produto da marca.
CREATE TABLE IF NOT EXISTS affiliate_sale_products (
  "brandProductId" INTEGER PRIMARY KEY REFERENCES brand_products(id) ON DELETE CASCADE,
  "priceCents" INTEGER NOT NULL,
  "compareAtCents" INTEGER,
  "commissionCents" INTEGER NOT NULL DEFAULT 0,
  promo BOOLEAN NOT NULL DEFAULT FALSE,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT affiliate_sale_products_price_check CHECK ("priceCents" > 0),
  CONSTRAINT affiliate_sale_products_commission_check CHECK ("commissionCents" >= 0)
);

CREATE TABLE IF NOT EXISTS affiliate_orders (
  id SERIAL PRIMARY KEY,
  "orderNsu" VARCHAR(64) NOT NULL,
  "brandProductId" INTEGER NOT NULL REFERENCES brand_products(id) ON DELETE RESTRICT,
  "affiliateUserId" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "amountCents" INTEGER NOT NULL,
  "commissionCents" INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  "checkoutUrl" VARCHAR(1024),
  "transactionNsu" VARCHAR(80),
  "invoiceSlug" VARCHAR(80),
  "captureMethod" VARCHAR(32),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "paidAt" TIMESTAMPTZ,
  CONSTRAINT affiliate_orders_nsu_key UNIQUE ("orderNsu"),
  CONSTRAINT affiliate_orders_status_check CHECK (status IN ('pending', 'paid', 'canceled', 'refunded'))
);

CREATE INDEX IF NOT EXISTS idx_affiliate_orders_affiliate ON affiliate_orders ("affiliateUserId", status);

ALTER TABLE affiliate_orders ADD COLUMN IF NOT EXISTS "couponCode" VARCHAR(32);

-- Co-produção: quem recebe derramamento em cada venda do produto.
CREATE TABLE IF NOT EXISTS affiliate_coproducers (
  id SERIAL PRIMARY KEY,
  "brandProductId" INTEGER NOT NULL REFERENCES brand_products(id) ON DELETE CASCADE,
  "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "amountCents" INTEGER NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT affiliate_coproducers_amount_check CHECK ("amountCents" > 0),
  CONSTRAINT affiliate_coproducers_unique UNIQUE ("brandProductId", "userId")
);

CREATE TABLE IF NOT EXISTS affiliate_coupons (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code VARCHAR(32) NOT NULL,
  "discountPercent" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT affiliate_coupons_user_key UNIQUE ("userId"),
  CONSTRAINT affiliate_coupons_code_key UNIQUE (code),
  CONSTRAINT affiliate_coupons_discount_check CHECK ("discountPercent" >= 0 AND "discountPercent" < 100)
);

CREATE TABLE IF NOT EXISTS affiliate_links (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label VARCHAR(120) NOT NULL,
  destination VARCHAR(16) NOT NULL,
  "brandProductId" INTEGER REFERENCES brand_products(id) ON DELETE CASCADE,
  note VARCHAR(40),
  custom BOOLEAN NOT NULL DEFAULT FALSE,
  clicks INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT affiliate_links_destination_check CHECK (destination IN ('loja', 'produto'))
);

CREATE INDEX IF NOT EXISTS idx_affiliate_links_user ON affiliate_links ("userId", "createdAt");

CREATE TABLE IF NOT EXISTS affiliate_order_shares (
  id SERIAL PRIMARY KEY,
  "orderId" INTEGER NOT NULL REFERENCES affiliate_orders(id) ON DELETE CASCADE,
  "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(16) NOT NULL,
  "amountCents" INTEGER NOT NULL,
  CONSTRAINT affiliate_order_shares_role_check CHECK (role IN ('affiliate', 'coproducer')),
  CONSTRAINT affiliate_order_shares_unique UNIQUE ("orderId", "userId", role)
);

-- Peso e medidas do produto, usados na venda e no envio.
ALTER TABLE brand_products ADD COLUMN IF NOT EXISTS "netWeightGrams" INTEGER;
ALTER TABLE brand_products ADD COLUMN IF NOT EXISTS "shippingWeightGrams" INTEGER;
ALTER TABLE brand_products ADD COLUMN IF NOT EXISTS "lengthCm" INTEGER;
ALTER TABLE brand_products ADD COLUMN IF NOT EXISTS "widthCm" INTEGER;
ALTER TABLE brand_products ADD COLUMN IF NOT EXISTS "heightCm" INTEGER;
ALTER TABLE brand_products ADD COLUMN IF NOT EXISTS "volumeMl" INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'brand_products_shipping_check') THEN
    ALTER TABLE brand_products ADD CONSTRAINT brand_products_shipping_check CHECK (
      ("netWeightGrams" IS NULL OR "netWeightGrams" BETWEEN 1 AND 30000)
      AND ("shippingWeightGrams" IS NULL OR "shippingWeightGrams" BETWEEN 1 AND 30000)
      AND ("lengthCm" IS NULL OR "lengthCm" BETWEEN 1 AND 200)
      AND ("widthCm" IS NULL OR "widthCm" BETWEEN 1 AND 200)
      AND ("heightCm" IS NULL OR "heightCm" BETWEEN 1 AND 200)
      AND ("volumeMl" IS NULL OR "volumeMl" BETWEEN 1 AND 100000)
    );
  END IF;
END $$;

-- Máscara Hidratante Color Perfect 500g.
-- Dados lidos do anúncio em 03/12/2026. Peso da caixa e medidas não constam no anúncio.
INSERT INTO brands (slug, name, description, status, "sortOrder", "publishedAt")
VALUES (
  'masc-professional-hair',
  'Masc Professional Hair',
  'Marca de cuidados capilares. Linhas Color Perfect, MSM, Silver Expert e Queen.',
  'published',
  10,
  NOW()
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  status = 'published',
  "publishedAt" = COALESCE(brands."publishedAt", EXCLUDED."publishedAt"),
  "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "netWeightGrams", "volumeMl", status, "sortOrder", "publishedAt"
)
SELECT
  b.id,
  'mascara-hidratante-color-perfect-500g',
  'Máscara Hidratante Color Perfect 500g',
  'Máscara capilar',
  $desc$Máscara hidratante para cabelos coloridos, tingidos e secos. Pote com 500 g (500 ml).

A fórmula descrita no rótulo leva óleo de ojon, D-pantenol, vitamina E e manteiga de karité. O texto do produto diz que protege a cor, suaviza os fios e facilita a escovação. Também cita filtro UV.

Dermatologicamente testada. Com fragrância. Não é kit. Venda por unidade.$desc$,
  $uso$Lave os cabelos. Com os fios ainda úmidos, aplique a máscara em toda a extensão, espalhe de modo uniforme e enluve. Deixe agir de 20 a 30 minutos. Enxágue, retire o excesso de água e finalize como de costume.$uso$,
  $aprovado$Máscara hidratante Color Perfect, 500 g. Para cabelos coloridos, tingidos e secos. Dermatologicamente testada. Com fragrância.$aprovado$,
  '["/products/mascara-hidratante-color-perfect-500g.webp"]'::jsonb,
  500,
  500,
  'published',
  1,
  NOW()
FROM brands b
WHERE b.slug = 'masc-professional-hair'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines",
  "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls",
  "netWeightGrams" = EXCLUDED."netWeightGrams",
  "volumeMl" = EXCLUDED."volumeMl",
  status = 'published',
  "publishedAt" = COALESCE(brand_products."publishedAt", EXCLUDED."publishedAt"),
  "updatedAt" = NOW();

INSERT INTO affiliate_sale_products ("brandProductId", "priceCents", "commissionCents", promo)
SELECT p.id, 4990, 0, FALSE
FROM brand_products p
JOIN brands b ON b.id = p."brandId"
WHERE b.slug = 'masc-professional-hair'
  AND p.slug = 'mascara-hidratante-color-perfect-500g'
ON CONFLICT ("brandProductId") DO NOTHING;

-- Máscara MSM Intercelular 250g.
-- Dados lidos do anúncio em 03/12/2026. Peso da caixa e medidas não constam no anúncio.
INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "netWeightGrams", "volumeMl", status, "sortOrder", "publishedAt"
)
SELECT
  b.id,
  'mascara-msm-intercelular-250g',
  'Máscara MSM Intercelular 250g',
  'Máscara capilar',
  $desc$Máscara de hidratação da linha MSM Intercelular, para cabelos ressecados, quebradiços e danificados. Pote com 250 g (250 ml). Formato creme.

O texto do produto diz que faz hidratação profunda, fortalece a fibra, mantém a umidade e o equilíbrio do pH natural do fio. Também diz que os ativos reparam danos e que o cabelo fica hidratado, macio e fortalecido.

Dermatologicamente testada. Hipoalergênica. Com fragrância. Não é kit. Venda por unidade.$desc$,
  $uso$Depois da lavagem, tire o excesso de água com uma toalha. Aplique a máscara nos cabelos úmidos e distribua de modo uniforme. Enluve mecha por mecha. Deixe agir por 20 minutos e enxágue.$uso$,
  $aprovado$Máscara MSM Intercelular, 250 g. Para cabelos ressecados, quebradiços e danificados. Dermatologicamente testada. Hipoalergênica. Com fragrância.$aprovado$,
  '["/products/mascara-msm-intercelular-250g.webp"]'::jsonb,
  250,
  250,
  'published',
  2,
  NOW()
FROM brands b
WHERE b.slug = 'masc-professional-hair'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines",
  "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls",
  "netWeightGrams" = EXCLUDED."netWeightGrams",
  "volumeMl" = EXCLUDED."volumeMl",
  status = 'published',
  "publishedAt" = COALESCE(brand_products."publishedAt", EXCLUDED."publishedAt"),
  "updatedAt" = NOW();

INSERT INTO affiliate_sale_products ("brandProductId", "priceCents", "commissionCents", promo)
SELECT p.id, 3990, 0, FALSE
FROM brand_products p
JOIN brands b ON b.id = p."brandId"
WHERE b.slug = 'masc-professional-hair'
  AND p.slug = 'mascara-msm-intercelular-250g'
ON CONFLICT ("brandProductId") DO NOTHING;

-- Kit Color Perfect. O título do anúncio fala em máscara de 250 ml,
-- mas a foto e o conteúdo da embalagem mostram shampoo 250 g e máscara 250 g.
-- A ficha do anúncio soma 250 g; os rótulos somam 500 g. Peso da caixa e medidas não constam.
INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "netWeightGrams", "volumeMl", status, "sortOrder", "publishedAt"
)
SELECT
  b.id,
  'kit-color-perfect',
  'Kit Color Perfect',
  'Kit capilar',
  $kit$Kit Color Perfect para cabelos tingidos. A foto e o conteúdo do anúncio mostram 1 shampoo Color Perfect de 250 g e 1 máscara Color Perfect de 250 g.

O texto diz que a linha protege a cor, suaviza os cabelos coloridos e facilita a escovação. Cita o Sistema Incell Hydro-Resist, vitaminas, antioxidantes, filtro UV, óleo de ojon, vitamina E e manteiga de karité.

O modo de usar do anúncio cita também o shampoo D'LUXE e o Absolut On, que não aparecem na foto do kit.

Dermatologicamente testado. Hipoalergênico. Fragrância suave.$kit$,
  $usokit$Lave os cabelos. Com os fios úmidos, aplique a máscara Color Perfect em toda a extensão, espalhe e enluve. Deixe agir de 20 a 30 minutos. Enxágue e retire o excesso de água.$usokit$,
  $okkit$Kit Color Perfect: shampoo 250 g e máscara 250 g. Para cabelos tingidos. Dermatologicamente testado. Hipoalergênico.$okkit$,
  '["/products/kit-color-perfect.webp"]'::jsonb,
  500,
  NULL,
  'published',
  3,
  NOW()
FROM brands b
WHERE b.slug = 'masc-professional-hair'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines",
  "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls",
  "netWeightGrams" = EXCLUDED."netWeightGrams",
  "volumeMl" = EXCLUDED."volumeMl",
  status = 'published',
  "publishedAt" = COALESCE(brand_products."publishedAt", EXCLUDED."publishedAt"),
  "updatedAt" = NOW();

INSERT INTO affiliate_sale_products ("brandProductId", "priceCents", "commissionCents", promo)
SELECT p.id, 6500, 0, FALSE
FROM brand_products p
JOIN brands b ON b.id = p."brandId"
WHERE b.slug = 'masc-professional-hair' AND p.slug = 'kit-color-perfect'
ON CONFLICT ("brandProductId") DO NOTHING;

-- Shampoo Matizador Silver Expert 300ml. Sem modo de usar no anúncio.
-- Peso da caixa e medidas não constam.
INSERT INTO brand_products (
  "brandId", slug, name, category, description, "approvedInfo",
  "imageUrls", "netWeightGrams", "volumeMl", status, "sortOrder", "publishedAt"
)
SELECT
  b.id,
  'shampoo-matizador-silver-expert-300ml',
  'Shampoo Matizador Silver Expert 300ml',
  'Shampoo',
  $mat$Shampoo matizador da linha Silver Expert. Frasco de 300 ml (300 g). Para cabelos brancos, loiros, com luzes e platinados.

O texto diz que limpa sem ressecar e diminui o reflexo amarelado a partir do primeiro uso. Cita pigmento violeta, proteção contra oxidação e alteração de tons, e reposição da elasticidade, da resistência e da hidratação perdida na química.

O rótulo mostra pH 6.0. Fragrância suave. Dermatologicamente testado. Hipoalergênico. Não é kit. Venda por unidade.$mat$,
  $okmat$Shampoo matizador Silver Expert, 300 ml. Para cabelos brancos, loiros e platinados. Dermatologicamente testado. Hipoalergênico.$okmat$,
  '["/products/shampoo-matizador-silver-expert-300ml.webp"]'::jsonb,
  300,
  300,
  'published',
  4,
  NOW()
FROM brands b
WHERE b.slug = 'masc-professional-hair'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls",
  "netWeightGrams" = EXCLUDED."netWeightGrams",
  "volumeMl" = EXCLUDED."volumeMl",
  status = 'published',
  "publishedAt" = COALESCE(brand_products."publishedAt", EXCLUDED."publishedAt"),
  "updatedAt" = NOW();

INSERT INTO affiliate_sale_products ("brandProductId", "priceCents", "commissionCents", promo)
SELECT p.id, 4990, 0, FALSE
FROM brand_products p
JOIN brands b ON b.id = p."brandId"
WHERE b.slug = 'masc-professional-hair' AND p.slug = 'shampoo-matizador-silver-expert-300ml'
ON CONFLICT ("brandProductId") DO NOTHING;

-- Shampoo MSM Intracelular 250ml. Sem modo de usar no anúncio.
-- Peso da caixa e medidas não constam.
INSERT INTO brand_products (
  "brandId", slug, name, category, description, "approvedInfo",
  "imageUrls", "netWeightGrams", "volumeMl", status, "sortOrder", "publishedAt"
)
SELECT
  b.id,
  'shampoo-msm-intracelular-250ml',
  'Shampoo MSM Intracelular 250ml',
  'Shampoo',
  $msm$Shampoo de tratamento da linha MSM Intracelular. Frasco de 250 ml (250 g). O rótulo indica shampoo de tratamento, 250 g.

O anúncio chama o produto de shampoo reestruturante. O texto descreve a reconstrução como o tratamento que devolve propriedades naturais aos fios, reestrutura a fibra e repara fissuras causadas por processos químicos. Os sinais citados são fios opacos, ásperos, com pontas duplas, que embaraçam, quebradiços, elásticos demais ou com frizz.

Fragrância suave. Dermatologicamente testado. Hipoalergênico. Não é kit. Venda por unidade.$msm$,
  $okmsm$Shampoo MSM Intracelular, 250 ml. Shampoo de tratamento reestruturante. Dermatologicamente testado. Hipoalergênico.$okmsm$,
  '["/products/shampoo-msm-intracelular-250ml.webp"]'::jsonb,
  250,
  250,
  'published',
  5,
  NOW()
FROM brands b
WHERE b.slug = 'masc-professional-hair'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls",
  "netWeightGrams" = EXCLUDED."netWeightGrams",
  "volumeMl" = EXCLUDED."volumeMl",
  status = 'published',
  "publishedAt" = COALESCE(brand_products."publishedAt", EXCLUDED."publishedAt"),
  "updatedAt" = NOW();

INSERT INTO affiliate_sale_products ("brandProductId", "priceCents", "commissionCents", promo)
SELECT p.id, 2990, 0, FALSE
FROM brand_products p
JOIN brands b ON b.id = p."brandId"
WHERE b.slug = 'masc-professional-hair' AND p.slug = 'shampoo-msm-intracelular-250ml'
ON CONFLICT ("brandProductId") DO NOTHING;

-- Shampoo Queen 250ml. O modo de usar também cita máscara e reparador, que não vêm neste frasco.
-- Peso da caixa e medidas não constam no anúncio.
INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "netWeightGrams", "volumeMl", status, "sortOrder", "publishedAt"
)
SELECT
  b.id,
  'shampoo-queen-250ml',
  'Shampoo Queen 250ml',
  'Shampoo',
  $queen$Shampoo de tratamento da linha Queen, antiqueda e anticaspa. Frasco dosador de 250 ml (250 g). Uma unidade.

O texto diz que a linha é feita para fios danificados por química e calor, com quinoa e sangue de dragão. Descreve regeneração, hidratação, nutrição leve e cuidado do couro cabeludo, com ação antibacteriana contra a caspa e estímulo da circulação. O rótulo mostra shampoo reconstrutor, fortificante e antiqueda, e lista sangue de dragão, óleo de quinoa, D-pantenol, colágeno e aloe.

O modo de usar do anúncio também descreve a máscara Queen e o reparador de pontas, que não fazem parte deste frasco.

Dermatologicamente testado. Hipoalergênico. Com fragrância. Não é kit.$queen$,
  $usoqueen$Aplique nos cabelos úmidos e massageie até formar uma espuma cremosa. Enxágue e repita se achar necessário.$usoqueen$,
  $okqueen$Shampoo Queen, 250 ml. Antiqueda e anticaspa. Dermatologicamente testado. Hipoalergênico.$okqueen$,
  '["/products/shampoo-queen-250ml.webp"]'::jsonb,
  250,
  250,
  'published',
  6,
  NOW()
FROM brands b
WHERE b.slug = 'masc-professional-hair'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines",
  "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls",
  "netWeightGrams" = EXCLUDED."netWeightGrams",
  "volumeMl" = EXCLUDED."volumeMl",
  status = 'published',
  "publishedAt" = COALESCE(brand_products."publishedAt", EXCLUDED."publishedAt"),
  "updatedAt" = NOW();

INSERT INTO affiliate_sale_products ("brandProductId", "priceCents", "commissionCents", promo)
SELECT p.id, 3990, 0, FALSE
FROM brand_products p
JOIN brands b ON b.id = p."brandId"
WHERE b.slug = 'masc-professional-hair' AND p.slug = 'shampoo-queen-250ml'
ON CONFLICT ("brandProductId") DO NOTHING;

-- Máscara Queen 250g. A ficha do anúncio diz 0,25 g; o rótulo da foto diz 250 g.
-- O modo de usar também cita shampoo e reparador, que não vêm neste pote.
-- Peso da caixa e medidas não constam no anúncio.
INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "netWeightGrams", "volumeMl", status, "sortOrder", "publishedAt"
)
SELECT
  b.id,
  'mascara-queen-250g',
  'Máscara Queen 250g',
  'Máscara capilar',
  $mq$Máscara da linha Queen, anticaspa e antiqueda. Pote de 250 ml. O rótulo marca 250 g. A ficha do anúncio escreve 0,25 g. Uma unidade, formato creme.

O texto diz que a linha é feita para fios danificados por química e calor, com quinoa e sangue de dragão. Descreve regeneração, hidratação, nutrição leve e cuidado do couro cabeludo, com ação antibacteriana contra a caspa e estímulo da circulação.

O modo de usar do anúncio também descreve o shampoo Queen e o reparador de pontas, que não fazem parte deste pote.

Dermatologicamente testada. A ficha marca o produto como não hipoalergênico e sem fragrância. Não é kit.$mq$,
  $usomq$Com os cabelos úmidos e lavados, aplique uma pequena quantidade mecha a mecha e massageie. Deixe agir por 20 minutos e enxágue.$usomq$,
  $okmq$Máscara Queen, 250 g. Anticaspa e antiqueda. Dermatologicamente testada.$okmq$,
  '["/products/mascara-queen-250g.webp"]'::jsonb,
  250,
  250,
  'published',
  7,
  NOW()
FROM brands b
WHERE b.slug = 'masc-professional-hair'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines",
  "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls",
  "netWeightGrams" = EXCLUDED."netWeightGrams",
  "volumeMl" = EXCLUDED."volumeMl",
  status = 'published',
  "publishedAt" = COALESCE(brand_products."publishedAt", EXCLUDED."publishedAt"),
  "updatedAt" = NOW();

INSERT INTO affiliate_sale_products ("brandProductId", "priceCents", "commissionCents", promo)
SELECT p.id, 5490, 0, FALSE
FROM brand_products p
JOIN brands b ON b.id = p."brandId"
WHERE b.slug = 'masc-professional-hair' AND p.slug = 'mascara-queen-250g'
ON CONFLICT ("brandProductId") DO NOTHING;

-- Fotos e preços da Lizin e da Xiclé, que já estavam cadastradas.
UPDATE brand_products p
SET
  "imageUrls" = '["/products/lizin-300ml.webp"]'::jsonb,
  "volumeMl" = 300,
  "updatedAt" = NOW()
FROM brands b
WHERE p."brandId" = b.id AND b.slug = 'lizin' AND p.slug = 'mascara-redutora-300ml';

UPDATE brand_products p
SET
  "imageUrls" = '["/products/lizin-500ml.webp"]'::jsonb,
  "volumeMl" = 500,
  "updatedAt" = NOW()
FROM brands b
WHERE p."brandId" = b.id AND b.slug = 'lizin' AND p.slug = 'mascara-redutora-500ml';

UPDATE brand_products p
SET
  "imageUrls" = '["/products/xicle-body-splash-150ml.webp"]'::jsonb,
  name = 'Xiclé Body Splash Tutti-Fruti 150ml',
  description = 'Body splash tutti-fruti de 150ml. Notas de banana, laranja, maçã verde e uva. Cheiro que vira memória.',
  "approvedInfo" = 'Body splash tutti-fruti 150ml. Notas: banana, laranja, maçã verde e uva. Mais leve que um perfume, feito para borrifar e retocar. Fixação prolongada conforme o tipo de pele.',
  "volumeMl" = 150,
  "updatedAt" = NOW()
FROM brands b
WHERE p."brandId" = b.id AND b.slug = 'xicle' AND p.slug = 'body-splash-tutti-fruti-150ml';

INSERT INTO affiliate_sale_products ("brandProductId", "priceCents", "commissionCents", promo)
SELECT p.id, v.price, 0, FALSE
FROM brand_products p
JOIN brands b ON b.id = p."brandId"
JOIN (VALUES
  ('lizin', 'mascara-redutora-300ml', 3990),
  ('lizin', 'mascara-redutora-500ml', 5990),
  ('xicle', 'body-splash-tutti-fruti-150ml', 4990)
) AS v(brand_slug, product_slug, price)
  ON b.slug = v.brand_slug AND p.slug = v.product_slug
ON CONFLICT ("brandProductId") DO UPDATE SET
  "priceCents" = EXCLUDED."priceCents",
  "updatedAt" = NOW();

-- Logo e capa da Masc Professional. A logo é o arquivo transparente; a capa é a faixa horizontal.
UPDATE brands
SET
  "logoUrl" = '/brands/masc-logo.png',
  "coverUrl" = '/brands/masc-cover.webp',
  "accentColor" = '#2b2b2b',
  "updatedAt" = NOW()
WHERE slug = 'masc-professional-hair';

-- Perfume Angely 60ml, da Beunik. O anúncio da Shopee não mostrou o preço nem o peso.
-- Volume 60 ml está no frasco, na caixa e na descrição.
INSERT INTO brands (slug, name, description, status, "sortOrder", "publishedAt")
VALUES (
  'beunik',
  'Beunik',
  'Marca do perfume Angely.',
  'published',
  11,
  NOW()
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  status = 'published',
  "publishedAt" = COALESCE(brands."publishedAt", EXCLUDED."publishedAt"),
  "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "volumeMl", status, "sortOrder", "publishedAt"
)
SELECT
  b.id,
  'perfume-angely-60ml',
  'Perfume Angely 60ml',
  'Perfume',
  $angely$Perfume feminino Angely, 60 ml. A foto mostra o frasco e a caixa com 60 ml.

O texto do anúncio descreve a fragrância como delicada, suave, elegante, doce e sofisticada, para o dia a dia ou ocasiões especiais, com fixação agradável na pele.$angely$,
  $usoangely$Uso diário ou em ocasiões especiais.$usoangely$,
  $okangely$Perfume Angely, 60 ml. Fragrância feminina.$okangely$,
  '["/products/perfume-angely-60ml.webp"]'::jsonb,
  60,
  'published',
  1,
  NOW()
FROM brands b
WHERE b.slug = 'beunik'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines",
  "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls",
  "volumeMl" = EXCLUDED."volumeMl",
  status = 'published',
  "publishedAt" = COALESCE(brand_products."publishedAt", EXCLUDED."publishedAt"),
  "updatedAt" = NOW();

-- Anúncios do TikTok Shop (Grupo Masc Professional), lidos em 03/12/2026.
-- O preço gravado é o valor atual do anúncio. O valor riscado fica em compareAtCents.
-- Comissão permanece 0. Peso da caixa e medidas não constam nos anúncios.

UPDATE brand_products p
SET
  "imageUrls" = '["/products/lizin-500ml.webp"]'::jsonb,
  "netWeightGrams" = 500,
  "updatedAt" = NOW()
FROM brands b
WHERE p."brandId" = b.id AND b.slug = 'lizin' AND p.slug = 'mascara-redutora-500ml';

UPDATE brands
SET
  description = 'Marca Be Unik. No catálogo: perfume Angely, perfume Solares, Doutorzinho Lyora Active, máscara Banho de Verniz e máscara Banho de Ouro.',
  "logoUrl" = '/brands/beunik-logo.png',
  "accentColor" = '#2c1810',
  "updatedAt" = NOW()
WHERE slug = 'beunik';

DELETE FROM brand_products p USING brands b WHERE p."brandId" = b.id AND b.slug = 'solares';
DELETE FROM brands WHERE slug = 'solares';

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "approvedInfo",
  "imageUrls", "volumeMl", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'leave-in-dluxe-240ml', 'Leave-in D''Luxe 240ml', 'Leave-in',
  $d1$Leave-in D'Luxe da Masc Professional, 240 ml. O rótulo cita macadâmia, girassol e argan oil.

O anúncio descreve proteção, hidratação, alinhamento, menos frizz e proteção solar, com toque leve, para todos os tipos de cabelo.$d1$,
  $d2$Leave-in D'Luxe, 240 ml. Macadâmia, girassol e argan oil.$d2$,
  '["/products/leave-in-dluxe-240ml.webp"]'::jsonb,
  240, 'published', 20, NOW()
FROM brands b WHERE b.slug = 'masc-professional-hair'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "approvedInfo" = EXCLUDED."approvedInfo", "imageUrls" = EXCLUDED."imageUrls",
  "volumeMl" = EXCLUDED."volumeMl", status = 'published', "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "approvedInfo",
  "imageUrls", "netWeightGrams", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'kit-banho-de-verniz', 'Kit Banho de Verniz', 'Kit capilar',
  $d3$Kit Masc Professional Banho de Verniz. A foto mostra o shampoo tratamento 250 g, pH 5,5, e o pote 250 g.

No shampoo estão impressos aloe vera, keratina, coconut oil, colágeno e argan oil. Na tampa do pote: queratina, D-pantenol e colágeno.

O anúncio indica cabelos secos, tingidos e encaracolados, em edição limitada. O texto corrido do anúncio não foi publicado.$d3$,
  $d4$Kit Banho de Verniz Masc. Shampoo 250 g, pH 5,5, e pote 250 g.$d4$,
  '["/products/kit-banho-de-verniz.webp"]'::jsonb,
  500, 'published', 21, NOW()
FROM brands b WHERE b.slug = 'masc-professional-hair'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "approvedInfo" = EXCLUDED."approvedInfo", "imageUrls" = EXCLUDED."imageUrls",
  "netWeightGrams" = EXCLUDED."netWeightGrams", status = 'published', "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "approvedInfo",
  "imageUrls", "netWeightGrams", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'kit-queen-trat-250g', 'Kit Queen Trat 250g', 'Kit capilar',
  $d5$Kit Queen Trat da Masc Professional, com shampoo e máscara. O título do anúncio informa 250 g.

O texto diz que o kit é para cabelos danificados, porosos ou quimicamente tratados: o shampoo limpa e prepara; a máscara faz reestruturação, reduz frizz e devolve força e brilho. Indicação do anúncio: todos os tipos de cabelo, em especial danificados, quebradiços ou com química. Detalhes do anúncio: anti-caspa, queda, brilho, cachos e cabelos danificados; sem parabenos; cabelos secos e tingidos.$d5$,
  $d6$Kit Queen Trat, shampoo e máscara. 250 g no título do anúncio.$d6$,
  '["/products/kit-queen-trat-250g.webp"]'::jsonb,
  250, 'published', 22, NOW()
FROM brands b WHERE b.slug = 'masc-professional-hair'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "approvedInfo" = EXCLUDED."approvedInfo", "imageUrls" = EXCLUDED."imageUrls",
  "netWeightGrams" = EXCLUDED."netWeightGrams", status = 'published', "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "netWeightGrams", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'doutorzinho-lyora-active-200g', 'Doutorzinho Lyora Active 200g', 'Corporal',
  $d7$Doutorzinho Lyora Active, da Be Unik, bisnaga de 200 g. No tubo: mentol, cânfora, D-pantenol e ômega 3, 6, 7 e 9.

O anúncio descreve alívio de dor no corpo, aplicação prática e uso na bolsa. Peso líquido informado: 200 g. Validade após aberto: 24 meses.$d7$,
  $d8$O anúncio não descreve a quantidade nem o tempo de aplicação.$d8$,
  $d9$Doutorzinho Lyora Active, 200 g. Mentol, cânfora, D-pantenol e ômega 3, 6, 7 e 9.$d9$,
  '["/products/doutorzinho-lyora-active-200g.webp"]'::jsonb,
  200, 'published', 2, NOW()
FROM brands b WHERE b.slug = 'beunik'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines", "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls", "netWeightGrams" = EXCLUDED."netWeightGrams",
  status = 'published', "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "netWeightGrams", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'mascara-banho-de-verniz-500g', 'Máscara Banho de Verniz 500g', 'Máscara capilar',
  $d10$Máscara Banho de Verniz Be Unik, 500 g. O anúncio cita óleo de coco, hidratação, brilho, controle de frizz e selagem das cutículas.

Indicação do anúncio: cabelos ressecados, opacos, com frizz, quimicamente tratados, sem brilho ou porosos.$d10$,
  $d11$Depois de lavar, retire o excesso de água. Aplique do comprimento às pontas, enluvando mecha por mecha. Deixe agir de 5 a 10 minutos e enxágue.$d11$,
  $d12$Máscara Banho de Verniz Be Unik, 500 g, com óleo de coco.$d12$,
  '["/products/mascara-banho-de-verniz-500g.webp"]'::jsonb,
  500, 'published', 3, NOW()
FROM brands b WHERE b.slug = 'beunik'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines", "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls", "netWeightGrams" = EXCLUDED."netWeightGrams",
  status = 'published', "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "approvedInfo",
  "imageUrls", "volumeMl", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'perfume-solares-60ml', 'Perfume Solares 60ml', 'Perfume',
  $d13$Perfume masculino Solares, da Be Unik, 60 ml, como impresso no frasco.

O anúncio descreve fragrância marcante, notas quentes, amadeirado e alta fixação, para noites, eventos e ocasiões especiais.$d13$,
  $d14$Perfume Solares, 60 ml. Fragrância masculina.$d14$,
  '["/products/perfume-solares-60ml.webp"]'::jsonb,
  60, 'published', 4, NOW()
FROM brands b WHERE b.slug = 'beunik'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "approvedInfo" = EXCLUDED."approvedInfo", "imageUrls" = EXCLUDED."imageUrls",
  "volumeMl" = EXCLUDED."volumeMl", status = 'published', "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "netWeightGrams", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'finalizador-cacheadas-xicle-livre-500g', 'Finalizador para Cacheadas Xiclé Livre 500g', 'Finalizador',
  $d15$Finalizador para cacheadas Xiclé Livre, 500 g. O anúncio chama a linha de Cacheada Dia e Noite e cita proteínas, queratina e óleos de macadâmia, coco, argan e girassol.

Indicado para cacheados, ondulados e crespos. Detalhes do anúncio: sem parabenos; cabelos secos, normais e oleosos.$d15$,
  $d16$Nos cabelos limpos e úmidos, aplique por mechas e modele amassando de baixo para cima. Não enxágue.$d16$,
  $d17$Finalizador Xiclé Livre para cacheadas, 500 g.$d17$,
  '["/products/finalizador-cacheadas-xicle-livre-500g.webp"]'::jsonb,
  500, 'published', 2, NOW()
FROM brands b WHERE b.slug = 'xicle'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines", "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls", "netWeightGrams" = EXCLUDED."netWeightGrams",
  status = 'published', "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "netWeightGrams", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'mascara-girl-power-500g', 'Máscara Girl Power 500g', 'Máscara capilar',
  $d18$Máscara Girl Power Reconstrutor Alto Impacto, da Xiclé, 500 g. O anúncio cita colágeno hidrolisado e queratina hidrolisada, para cabelos fragilizados, quebradiços ou danificados por química e calor.

Detalhes do anúncio: sem parabenos; cabelos secos.$d18$,
  $d19$Nos fios úmidos, aplique do comprimento às pontas. Deixe agir cerca de 20 minutos, enxágue e finalize.$d19$,
  $d20$Máscara Girl Power Xiclé, 500 g.$d20$,
  '["/products/mascara-girl-power-500g.webp"]'::jsonb,
  500, 'published', 3, NOW()
FROM brands b WHERE b.slug = 'xicle'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines", "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls", "netWeightGrams" = EXCLUDED."netWeightGrams",
  status = 'published', "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "netWeightGrams", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'mascara-mxtd-500g', 'Máscara #MXTD 500g', 'Máscara capilar',
  $d21$Máscara #MXTD, Minha Xiclé de Todo Dia, 500 g. O anúncio descreve hidratação diária, desembaraço e controle de volume, com proteínas do trigo, óleo de macadâmia, óleo de argan, manteiga de karité e glicerina.$d21$,
  $d22$Nos fios limpos e úmidos, aplique do comprimento às pontas. Deixe agir por até 10 minutos e enxágue.$d22$,
  $d23$Máscara #MXTD Xiclé, 500 g.$d23$,
  '["/products/mascara-mxtd-500g.webp"]'::jsonb,
  500, 'published', 4, NOW()
FROM brands b WHERE b.slug = 'xicle'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines", "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls", "netWeightGrams" = EXCLUDED."netWeightGrams",
  status = 'published', "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "netWeightGrams", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'mascara-desmaia-cabelo-500g', 'Máscara Desmaia Cabelo 500g', 'Máscara capilar',
  $d24$Máscara Desmaia Cabelo, da Xiclé, 500 g. O anúncio cita óleo de ojon, óleo de coco, manteiga de karité, queratina hidrolisada, vitamina E e D-pantenol.

Indicação do anúncio: cabelos secos, danificados, quebradiços ou quimicamente tratados. Detalhes: vitamina C e vitamina E; cabelos secos, normais e oleosos.$d24$,
  $d25$Nos fios úmidos, aplique mecha por mecha, do comprimento às pontas. Deixe agir de 10 a 20 minutos e enxágue.$d25$,
  $d26$Máscara Desmaia Cabelo Xiclé, 500 g.$d26$,
  '["/products/mascara-desmaia-cabelo-500g.webp"]'::jsonb,
  500, 'published', 5, NOW()
FROM brands b WHERE b.slug = 'xicle'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines", "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls", "netWeightGrams" = EXCLUDED."netWeightGrams",
  status = 'published', "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "netWeightGrams", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'mascara-banho-de-ouro-500g', 'Máscara Banho de Ouro 500g', 'Máscara capilar',
  $d27$Máscara Banho de Ouro, da Be Unik, 500 g. No pote: pH 3,5 e nano partículas de ouro.

O anúncio descreve tratamento para cabelos secos, porosos e sem brilho, com manteiga de karité, murumuru, óleo de coco, óleo de argan, aloe vera, queratina hidrolisada e pantenol. Cita hidratação, nutrição, brilho, menos frizz, maciez, recuperação e alinhamento. Detalhe do anúncio: edição comum.$d27$,
  $d28$Nos cabelos úmidos, aplique no comprimento, massageando mecha por mecha. Deixe agir cerca de 10 minutos e enxágue. O anúncio sugere finalizar com escova e prancha para reforçar o brilho e o alinhamento.$d28$,
  $d29$Máscara Banho de Ouro Be Unik, 500 g, pH 3,5.$d29$,
  '["/products/mascara-banho-de-ouro-500g.webp"]'::jsonb,
  500, 'published', 5, NOW()
FROM brands b WHERE b.slug = 'beunik'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines", "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls", "netWeightGrams" = EXCLUDED."netWeightGrams",
  status = 'published', "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "approvedInfo",
  "imageUrls", "volumeMl", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'kit-msm-250ml', 'Kit MSM 250ml', 'Kit capilar',
  $d30$Kit MSM da Masc Professional, com shampoo e máscara. O título do anúncio informa 250 ml em cada peça, para cabelos quimicamente tratados e quebradiços.

O anúncio cita queratina, colágeno e proteína do trigo. O detalhe do anúncio lista os ingredientes como reconstrutor, queratina, colágeno e proteína do trigo, e o número de registro da Anvisa 343/03.$d30$,
  $d31$Kit MSM, shampoo e máscara, 250 ml cada. Queratina, colágeno e proteína do trigo.$d31$,
  '["/products/kit-msm-250ml.webp"]'::jsonb,
  500, 'published', 23, NOW()
FROM brands b WHERE b.slug = 'masc-professional-hair'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "approvedInfo" = EXCLUDED."approvedInfo", "imageUrls" = EXCLUDED."imageUrls",
  "volumeMl" = EXCLUDED."volumeMl", status = 'published', "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "volumeMl", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'perfume-capilar-lavie-15ml', 'Perfume capilar LaVie Este Belle 15ml', 'Perfume capilar',
  $d32$Perfume capilar LaVie Este Belle, 15 ml, vendido pelo Grupo Masc Professional. O anúncio descreve um perfume capilar feminino antiodor, com brilho e reparo das pontas.

O detalhe do anúncio lista o ingrediente como fragrância. Ainda não há foto deste frasco no catálogo.$d32$,
  $d33$O anúncio indica aplicar no cabelo, no uso diário, para aroma e cabelo fresco.$d33$,
  $d34$Perfume capilar LaVie Este Belle, 15 ml.$d34$,
  '[]'::jsonb,
  15, 'published', 24, NOW()
FROM brands b WHERE b.slug = 'masc-professional-hair'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines", "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls", "volumeMl" = EXCLUDED."volumeMl",
  status = 'published', "updatedAt" = NOW();

INSERT INTO brand_products (
  "brandId", slug, name, category, description, "usageGuidelines", "approvedInfo",
  "imageUrls", "netWeightGrams", status, "sortOrder", "publishedAt"
)
SELECT b.id, 'selante-matizadora-500g', 'Selante Matizadora 500g', 'Tratamento capilar',
  $d35$Selante Matizadora da Masc Professional, 500 g. No pote: proteínas da mandioca, ojon oil e cistina.

O anúncio chama o produto de Selante D'Luxe e de Selante Botox com matizador. Descreve alinhamento, redução de volume, hidratação, brilho e maciez, com aminoácidos e óleos, para cabelos naturais, quimicamente tratados, coloridos ou com progressiva. Para loiros, descoloridos ou com mechas, o anúncio descreve efeito matizador contra o amarelado.$d35$,
  $d36$O anúncio não descreve a quantidade nem o tempo de aplicação.$d36$,
  $d37$Selante Matizadora Masc Professional, 500 g.$d37$,
  '["/products/selante-matizadora-500g.webp"]'::jsonb,
  500, 'published', 25, NOW()
FROM brands b WHERE b.slug = 'masc-professional-hair'
ON CONFLICT ("brandId", slug) DO UPDATE SET
  name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description,
  "usageGuidelines" = EXCLUDED."usageGuidelines", "approvedInfo" = EXCLUDED."approvedInfo",
  "imageUrls" = EXCLUDED."imageUrls", "netWeightGrams" = EXCLUDED."netWeightGrams",
  status = 'published', "updatedAt" = NOW();

INSERT INTO affiliate_sale_products ("brandProductId", "priceCents", "compareAtCents", "commissionCents", promo)
SELECT p.id, v.price, v.compare_at, 0, TRUE
FROM brand_products p
JOIN brands b ON b.id = p."brandId"
JOIN (VALUES
  ('masc-professional-hair', 'leave-in-dluxe-240ml', 2495, 4990),
  ('masc-professional-hair', 'kit-banho-de-verniz', 5400, 8900),
  ('masc-professional-hair', 'kit-queen-trat-250g', 5000, 8500),
  ('beunik', 'doutorzinho-lyora-active-200g', 2495, 4990),
  ('beunik', 'mascara-banho-de-verniz-500g', 4050, 7550),
  ('beunik', 'perfume-solares-60ml', 3664, 7164),
  ('xicle', 'finalizador-cacheadas-xicle-livre-500g', 8500, 12000),
  ('xicle', 'mascara-girl-power-500g', 9400, 12900),
  ('xicle', 'mascara-mxtd-500g', 6400, 9900),
  ('xicle', 'mascara-desmaia-cabelo-500g', 9400, 12900),
  ('beunik', 'mascara-banho-de-ouro-500g', 4490, 7990),
  ('masc-professional-hair', 'kit-msm-250ml', 1500, 3000),
  ('masc-professional-hair', 'perfume-capilar-lavie-15ml', 1495, 2990),
  ('masc-professional-hair', 'selante-matizadora-500g', 3000, 6000)
) AS v(brand_slug, product_slug, price, compare_at)
  ON b.slug = v.brand_slug AND p.slug = v.product_slug
ON CONFLICT ("brandProductId") DO UPDATE SET
  "priceCents" = EXCLUDED."priceCents",
  "compareAtCents" = EXCLUDED."compareAtCents",
  promo = EXCLUDED.promo,
  "updatedAt" = NOW();
