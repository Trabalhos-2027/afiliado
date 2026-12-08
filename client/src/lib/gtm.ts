/**
 * Google Tag Manager do produto, usado no checkout próprio e na página de retorno.
 * Os pixels (Meta, TikTok, GA4) ficam configurados dentro do GTM de cada landing page,
 * então o mesmo contêiner recebe aqui o fim da compra.
 */

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

const loaded = new Set<string>();

export function loadGtm(gtmId: string | null | undefined) {
  if (typeof window === "undefined" || !gtmId || !/^GTM-[A-Z0-9]{4,12}$/.test(gtmId) || loaded.has(gtmId)) return;
  loaded.add(gtmId);
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
  document.head.appendChild(script);
}

export function pushEvent(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  if ("ecommerce" in params) window.dataLayer.push({ ecommerce: null });
  window.dataLayer.push({ event, ...params });
}

/** Dispara uma vez só por chave (recarregar a página não duplica a compra). */
export function pushEventOnce(key: string, event: string, params: Record<string, unknown>) {
  try {
    const flag = `cc_sent_${key}`;
    if (localStorage.getItem(flag)) return;
    localStorage.setItem(flag, "1");
  } catch {
    /* sem storage: dispara mesmo assim */
  }
  pushEvent(event, params);
}
