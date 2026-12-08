-- Checkout próprio: ofertas (kits) com preço e comissão fixa, e a página de cada produto.
-- Execute no SQL Editor do Supabase DEPOIS de supabase/migration_painel_vendas.sql.
-- Aditivo e idempotente: só cria tabelas novas e não altera nenhuma tabela que já existe.
--
-- As duas tabelas ficam com RLS ligado e sem políticas: a API pública do Supabase
-- (chave anon) não lê nem grava nelas. O servidor do app acessa pelo DATABASE_URL.

-- Ofertas de cada produto: 1 unidade, kit 2, kit 3...
-- "commissionCents" é a comissão FIXA da afiliada por venda paga dessa oferta.
-- "shippingCents" é o frete cobrado junto (0 = frete grátis).
CREATE TABLE IF NOT EXISTS sales_offers (
  id SERIAL PRIMARY KEY,
  "brandProductId" INTEGER NOT NULL REFERENCES brand_products(id) ON DELETE CASCADE,
  slug VARCHAR(60) NOT NULL,
  label VARCHAR(120) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  "priceCents" INTEGER NOT NULL,
  "compareAtCents" INTEGER,
  "commissionCents" INTEGER NOT NULL DEFAULT 0,
  "shippingCents" INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT sales_offers_product_slug_key UNIQUE ("brandProductId", slug),
  CONSTRAINT sales_offers_quantity_check CHECK (quantity > 0),
  CONSTRAINT sales_offers_price_check CHECK ("priceCents" >= 100),
  CONSTRAINT sales_offers_compare_check CHECK ("compareAtCents" IS NULL OR "compareAtCents" > "priceCents"),
  CONSTRAINT sales_offers_commission_check CHECK ("commissionCents" >= 0 AND "commissionCents" <= "priceCents"),
  CONSTRAINT sales_offers_shipping_check CHECK ("shippingCents" >= 0)
);

CREATE INDEX IF NOT EXISTS idx_sales_offers_product ON sales_offers ("brandProductId", "sortOrder");

-- Página de cada produto fora do sistema (landing page) e o contêiner do Google Tag Manager
-- usado no checkout e na página de retorno, para o Meta e o TikTok receberem a compra.
-- Com "landingUrl" preenchido, o link /oferta/<marca>/<produto> da afiliada conta o clique
-- e leva para a landing page, levando junto o usuário da afiliada (?a=) e o link (?l=).
CREATE TABLE IF NOT EXISTS sales_product_pages (
  "brandProductId" INTEGER PRIMARY KEY REFERENCES brand_products(id) ON DELETE CASCADE,
  "landingUrl" VARCHAR(500),
  "gtmId" VARCHAR(20),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT sales_product_pages_gtm_check CHECK ("gtmId" IS NULL OR "gtmId" ~ '^GTM-[A-Z0-9]{4,12}$')
);

ALTER TABLE sales_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_product_pages ENABLE ROW LEVEL SECURITY;
