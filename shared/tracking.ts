/**
 * Rastreamento global do site: tipos, formatos aceitos e limpeza dos IDs.
 * Usado no servidor (ao salvar) e no navegador (ao injetar os scripts), para que
 * nunca entre um valor estranho dentro de uma tag <script>.
 */
export type TrackingConfig = {
  /** Google Tag Manager — ex.: GTM-XXXXXXX */
  gtmId: string | null;
  /** Google Analytics 4 — ex.: G-XXXXXXXXXX */
  ga4Id: string | null;
  /** Google Ads — ex.: AW-123456789 */
  googleAdsId: string | null;
  /** Rótulo da conversão de compra do Google Ads (vai junto com o AW-...) */
  googleAdsPurchaseLabel: string | null;
  /** Meta (Facebook) Pixel — só números */
  metaPixelId: string | null;
  /** TikTok Pixel — ex.: C4XXXXXXXXXXXXXXXXXX */
  tiktokPixelId: string | null;
};

export const TRACKING_FIELDS: (keyof TrackingConfig)[] = [
  "gtmId",
  "ga4Id",
  "googleAdsId",
  "googleAdsPurchaseLabel",
  "metaPixelId",
  "tiktokPixelId",
];

export const TRACKING_PATTERNS: Record<keyof TrackingConfig, RegExp> = {
  gtmId: /^GTM-[A-Z0-9]{4,12}$/,
  ga4Id: /^G-[A-Z0-9]{6,12}$/,
  googleAdsId: /^AW-\d{7,14}$/,
  googleAdsPurchaseLabel: /^[A-Za-z0-9_-]{6,40}$/,
  metaPixelId: /^\d{8,20}$/,
  tiktokPixelId: /^[A-Z0-9]{10,30}$/,
};

export const EMPTY_TRACKING: TrackingConfig = {
  gtmId: null,
  ga4Id: null,
  googleAdsId: null,
  googleAdsPurchaseLabel: null,
  metaPixelId: null,
  tiktokPixelId: null,
};

/** Deixa um campo no formato certo ou devolve null (nunca injeta valor inválido). */
export function cleanTrackingField(key: keyof TrackingConfig, raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim();
  if (!value) return null;
  // O rótulo do Google Ads diferencia maiúsculas/minúsculas; os demais IDs são maiúsculos.
  const normalized = key === "googleAdsPurchaseLabel" ? value : value.toUpperCase();
  return TRACKING_PATTERNS[key].test(normalized) ? normalized : null;
}

export function cleanTracking(input: Partial<Record<keyof TrackingConfig, string | null>>): TrackingConfig {
  return {
    gtmId: cleanTrackingField("gtmId", input.gtmId),
    ga4Id: cleanTrackingField("ga4Id", input.ga4Id),
    googleAdsId: cleanTrackingField("googleAdsId", input.googleAdsId),
    googleAdsPurchaseLabel: cleanTrackingField("googleAdsPurchaseLabel", input.googleAdsPurchaseLabel),
    metaPixelId: cleanTrackingField("metaPixelId", input.metaPixelId),
    tiktokPixelId: cleanTrackingField("tiktokPixelId", input.tiktokPixelId),
  };
}

export function hasAnyTracking(config: TrackingConfig): boolean {
  return TRACKING_FIELDS.some(field => Boolean(config[field]));
}
