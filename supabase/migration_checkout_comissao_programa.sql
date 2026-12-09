-- Checkout próprio: a comissão da oferta passa a ser opcional.
-- Vazia (NULL) = segue a comissão cadastrada no Programa (affiliate_sale_products."commissionCents")
-- multiplicada pela quantidade da oferta, sem passar do preço da oferta.
-- Execute no SQL Editor do Supabase DEPOIS de supabase/migration_checkout_proprio.sql.
-- Só mexe na tabela sales_offers, criada pelo checkout próprio. Pode rodar mais de uma vez.

ALTER TABLE sales_offers ALTER COLUMN "commissionCents" DROP NOT NULL;
ALTER TABLE sales_offers ALTER COLUMN "commissionCents" DROP DEFAULT;
