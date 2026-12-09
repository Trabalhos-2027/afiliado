-- Funil da loja: cada passo de quem visita a loja, o produto e o checkout.
-- Execute no SQL Editor do Supabase. Aditivo e idempotente: só cria uma tabela nova
-- e não altera nenhuma tabela que já existe.
--
-- Não guarda dado pessoal: "visitorId" é um número aleatório criado no navegador
-- (localStorage), sem nome, e-mail, telefone ou IP.
--
-- event:
--   store_view          abriu a loja (/loja)
--   product_impression  o produto apareceu na tela da loja
--   product_view        abriu a página do produto (/oferta, com ou sem landing)
--   checkout_view       chegou ao checkout (/comprar), depois de clicar em comprar
--   checkout_typing     começou a preencher os dados no checkout
--   checkout_submit     clicou em "Finalizar compra" (foi para o pagamento)
--
-- RLS ligado e sem políticas: a API pública do Supabase (chave anon) não lê nem grava
-- aqui. O servidor do app acessa pelo DATABASE_URL, que não passa pelo RLS.

CREATE TABLE IF NOT EXISTS store_events (
  id BIGSERIAL PRIMARY KEY,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "visitorId" UUID NOT NULL,
  event VARCHAR(32) NOT NULL,
  "brandProductId" INTEGER REFERENCES brand_products(id) ON DELETE SET NULL,
  "affiliateUserId" INTEGER REFERENCES users(id) ON DELETE SET NULL,
  "linkId" INTEGER REFERENCES affiliate_links(id) ON DELETE SET NULL,
  CONSTRAINT store_events_event_check CHECK (event IN (
    'store_view', 'product_impression', 'product_view', 'checkout_view', 'checkout_typing', 'checkout_submit'
  ))
);

CREATE INDEX IF NOT EXISTS idx_store_events_created ON store_events ("createdAt");
CREATE INDEX IF NOT EXISTS idx_store_events_event_created ON store_events (event, "createdAt");
CREATE INDEX IF NOT EXISTS idx_store_events_product ON store_events ("brandProductId", "createdAt");

ALTER TABLE store_events ENABLE ROW LEVEL SECURITY;
