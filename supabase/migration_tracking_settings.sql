-- Configuração global de rastreamento do site (GTM, GA4, Google Ads, Meta Pixel, TikTok Pixel).
-- Linha única (id = 1). Seguro rodar mais de uma vez.
CREATE TABLE IF NOT EXISTS public.tracking_settings (
  id integer PRIMARY KEY DEFAULT 1,
  "gtmId" varchar(20),
  "ga4Id" varchar(20),
  "googleAdsId" varchar(20),
  "googleAdsPurchaseLabel" varchar(60),
  "metaPixelId" varchar(32),
  "tiktokPixelId" varchar(40),
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tracking_settings_singleton CHECK (id = 1)
);

INSERT INTO public.tracking_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
