-- Painel de vendas: custos por produto, pagamentos de comissão, clientes e checkouts.
-- Execute no SQL Editor do Supabase. Aditivo e idempotente: só cria tabelas novas
-- e não altera nenhuma tabela que já existe.
--
-- As quatro tabelas ficam com RLS ligado e sem políticas: a API pública do Supabase
-- (chave anon) não lê nem grava nelas. O servidor do app acessa pelo DATABASE_URL,
-- que não passa pelo RLS.

-- Custos de cada produto, cadastrados livremente (nome + valor).
-- kind = 'fixed'   → "amountCents" em centavos, cobrado em cada venda paga
-- kind = 'percent' → "percentBps" em centésimos de ponto percentual do valor da venda
--                    (100 = 1%, 499 = 4,99%)
CREATE TABLE IF NOT EXISTS sales_product_costs (
  id SERIAL PRIMARY KEY,
  "brandProductId" INTEGER NOT NULL REFERENCES brand_products(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  kind VARCHAR(16) NOT NULL DEFAULT 'fixed',
  "amountCents" INTEGER NOT NULL DEFAULT 0,
  "percentBps" INTEGER NOT NULL DEFAULT 0,
  "createdBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT sales_product_costs_kind_check CHECK (kind IN ('fixed', 'percent')),
  CONSTRAINT sales_product_costs_amount_check CHECK ("amountCents" >= 0),
  CONSTRAINT sales_product_costs_percent_check CHECK ("percentBps" >= 0 AND "percentBps" <= 10000)
);

CREATE INDEX IF NOT EXISTS idx_sales_product_costs_product ON sales_product_costs ("brandProductId");

-- Pagamentos de comissão feitos a afiliados e co-produtores.
CREATE TABLE IF NOT EXISTS sales_commission_payouts (
  id SERIAL PRIMARY KEY,
  "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "amountCents" INTEGER NOT NULL,
  "paidOn" DATE NOT NULL DEFAULT CURRENT_DATE,
  note VARCHAR(200),
  "createdBy" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT sales_commission_payouts_amount_check CHECK ("amountCents" > 0)
);

CREATE INDEX IF NOT EXISTS idx_sales_commission_payouts_user ON sales_commission_payouts ("userId", "paidOn");

-- Clientes finais (quem compra pelo checkout próprio).
CREATE TABLE IF NOT EXISTS sales_customers (
  id SERIAL PRIMARY KEY,
  name VARCHAR(160),
  email VARCHAR(320),
  phone VARCHAR(20),
  document VARCHAR(14),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS sales_customers_email_key
  ON sales_customers (lower(email))
  WHERE email IS NOT NULL;

-- Cada checkout iniciado. Vira pedido quando a InfinitePay gera o link ("orderNsu").
-- Sem pedido pago depois de um tempo e com contato preenchido = carrinho abandonado.
CREATE TABLE IF NOT EXISTS sales_checkouts (
  id SERIAL PRIMARY KEY,
  "publicId" UUID NOT NULL DEFAULT gen_random_uuid(),
  "brandProductId" INTEGER NOT NULL REFERENCES brand_products(id) ON DELETE RESTRICT,
  "offerLabel" VARCHAR(120),
  quantity INTEGER NOT NULL DEFAULT 1,
  "amountCents" INTEGER NOT NULL DEFAULT 0,
  "affiliateUserId" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "linkId" INTEGER REFERENCES affiliate_links(id) ON DELETE SET NULL,
  "couponCode" VARCHAR(32),
  "customerId" INTEGER REFERENCES sales_customers(id) ON DELETE SET NULL,
  "customerName" VARCHAR(160),
  "customerEmail" VARCHAR(320),
  "customerPhone" VARCHAR(20),
  "shippingCep" VARCHAR(9),
  "shippingStreet" VARCHAR(200),
  "shippingNumber" VARCHAR(20),
  "shippingComplement" VARCHAR(120),
  "shippingDistrict" VARCHAR(120),
  "shippingCity" VARCHAR(120),
  "shippingState" VARCHAR(2),
  "marketingConsent" BOOLEAN NOT NULL DEFAULT FALSE,
  "orderNsu" VARCHAR(64) REFERENCES affiliate_orders("orderNsu") ON DELETE SET NULL,
  utm JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT sales_checkouts_public_id_key UNIQUE ("publicId"),
  CONSTRAINT sales_checkouts_order_key UNIQUE ("orderNsu"),
  CONSTRAINT sales_checkouts_quantity_check CHECK (quantity > 0),
  CONSTRAINT sales_checkouts_amount_check CHECK ("amountCents" >= 0),
  CONSTRAINT sales_checkouts_utm_object CHECK (jsonb_typeof(utm) = 'object')
);

CREATE INDEX IF NOT EXISTS idx_sales_checkouts_updated ON sales_checkouts ("updatedAt");
CREATE INDEX IF NOT EXISTS idx_sales_checkouts_customer ON sales_checkouts ("customerId");
CREATE INDEX IF NOT EXISTS idx_sales_checkouts_affiliate ON sales_checkouts ("affiliateUserId");

ALTER TABLE sales_product_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_commission_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_checkouts ENABLE ROW LEVEL SECURITY;
