-- Rastreamento pelo servidor (Conversions API): tokens secretos + sinais do navegador.
-- Idempotente. Rodar no banco da VPS.

ALTER TABLE public.tracking_settings
  ADD COLUMN IF NOT EXISTS "metaAccessToken"   text,
  ADD COLUMN IF NOT EXISTS "metaTestEventCode" varchar(40),
  ADD COLUMN IF NOT EXISTS "tiktokAccessToken" text,
  ADD COLUMN IF NOT EXISTS "ga4ApiSecret"      varchar(120);

ALTER TABLE public.sales_checkouts
  ADD COLUMN IF NOT EXISTS "clientSignals" jsonb;
