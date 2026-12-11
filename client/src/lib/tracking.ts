/**
 * Carrega os pixels/tags do site a partir da configuração global do admin:
 * Google Tag Manager, Google Analytics 4, Google Ads, Meta (Facebook) Pixel e TikTok Pixel.
 * Só injeta IDs que passam no formato esperado (shared/tracking) — nunca um valor solto.
 */
import { loadGtm, pushEvent } from "@/lib/gtm";
import { cleanTrackingField, purchaseEventId, type TrackingConfig } from "@shared/tracking";

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyWindow = typeof window & Record<string, any>;

const loaded = {
  gtag: false,
  meta: false,
  tiktok: false,
};

function ok(config: TrackingConfig, key: keyof TrackingConfig): string | null {
  return cleanTrackingField(key, config[key]);
}

/* ----------------------------- Google (gtag) ----------------------------- */
function ensureGtag(firstId: string) {
  const w = window as AnyWindow;
  if (loaded.gtag) return;
  loaded.gtag = true;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    (w.dataLayer as any[]).push(arguments);
  };
  w.gtag("js", new Date());
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(firstId)}`;
  document.head.appendChild(script);
}

/* ------------------------------- Meta Pixel ------------------------------ */
function ensureMeta(pixelId: string) {
  const w = window as AnyWindow;
  if (loaded.meta) return;
  loaded.meta = true;
  if (!w.fbq) {
    const n: any = (w.fbq = function fbq() {
      // eslint-disable-next-line prefer-rest-params
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    });
    if (!w._fbq) w._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = "2.0";
    n.queue = [];
    const t = document.createElement("script");
    t.async = true;
    t.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(t);
  }
  w.fbq("init", pixelId);
}

/* ------------------------------ TikTok Pixel ----------------------------- */
function ensureTiktok(pixelId: string) {
  const w = window as AnyWindow;
  if (loaded.tiktok) return;
  loaded.tiktok = true;
  const ttqName = (w.TiktokAnalyticsObject = "ttq");
  const ttq: any = (w[ttqName] = w[ttqName] || []);
  ttq.methods = [
    "page", "track", "identify", "instances", "debug", "on", "off", "once",
    "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent",
    "revokeConsent", "grantConsent",
  ];
  ttq.setAndDefer = function (obj: any, method: string) {
    obj[method] = function () {
      // eslint-disable-next-line prefer-rest-params
      obj.push([method].concat(Array.prototype.slice.call(arguments, 0)));
    };
  };
  for (let i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
  ttq.instance = function (id: string) {
    const inst = ttq._i[id] || [];
    for (let i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(inst, ttq.methods[i]);
    return inst;
  };
  ttq.load = function (id: string, opts?: any) {
    const url = "https://analytics.tiktok.com/i18n/pixel/events.js";
    ttq._i = ttq._i || {};
    ttq._i[id] = [];
    ttq._i[id]._u = url;
    ttq._t = ttq._t || {};
    ttq._t[id] = +new Date();
    ttq._o = ttq._o || {};
    ttq._o[id] = opts || {};
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.async = true;
    script.src = `${url}?sdkid=${encodeURIComponent(id)}&lib=${ttqName}`;
    const first = document.getElementsByTagName("script")[0];
    first.parentNode?.insertBefore(script, first);
  };
  ttq.load(pixelId);
}

/** Carrega todos os pixels configurados. Idempotente: pode ser chamada mais de uma vez. */
export function applyTracking(config: TrackingConfig) {
  if (typeof window === "undefined") return;
  const w = window as AnyWindow;

  loadGtm(ok(config, "gtmId"));

  const ga4 = ok(config, "ga4Id");
  const ads = ok(config, "googleAdsId");
  if (ga4 || ads) {
    ensureGtag((ga4 || ads) as string);
    if (ga4) w.gtag("config", ga4, { send_page_view: false });
    if (ads) w.gtag("config", ads);
  }

  const meta = ok(config, "metaPixelId");
  if (meta) ensureMeta(meta);

  const tiktok = ok(config, "tiktokPixelId");
  if (tiktok) ensureTiktok(tiktok);
}

/** Dispara a visita de página (chamar a cada mudança de rota). */
export function trackPageView(config: TrackingConfig, path?: string) {
  if (typeof window === "undefined") return;
  const w = window as AnyWindow;
  const page = path || window.location.pathname;
  if (ok(config, "ga4Id") && typeof w.gtag === "function") {
    w.gtag("event", "page_view", { page_path: page, page_location: window.location.href });
  }
  if (ok(config, "metaPixelId") && typeof w.fbq === "function") w.fbq("track", "PageView");
  if (ok(config, "tiktokPixelId") && w.ttq?.page) w.ttq.page();
  if (ok(config, "gtmId")) pushEvent("page_view", { page_path: page });
}

/** Dispara a conversão de compra nos pixels configurados diretamente (fora do GTM). */
export function trackPurchase(
  config: TrackingConfig,
  order: { value: number; currency?: string; transactionId?: string }
) {
  if (typeof window === "undefined") return;
  const w = window as AnyWindow;
  const currency = order.currency || "BRL";
  const value = order.value;

  // Mesmo id do evento do servidor (Conversions API), para não contar a venda 2x.
  const eventId = order.transactionId ? purchaseEventId(order.transactionId) : undefined;
  if (ok(config, "metaPixelId") && typeof w.fbq === "function") {
    w.fbq("track", "Purchase", { value, currency }, eventId ? { eventID: eventId } : undefined);
  }
  if (ok(config, "tiktokPixelId") && w.ttq?.track) {
    w.ttq.track("CompletePayment", eventId ? { value, currency, event_id: eventId } : { value, currency });
  }
  if (typeof w.gtag === "function") {
    const ga4 = ok(config, "ga4Id");
    const ads = ok(config, "googleAdsId");
    const label = cleanTrackingField("googleAdsPurchaseLabel", config.googleAdsPurchaseLabel);
    if (ga4) {
      w.gtag("event", "purchase", { transaction_id: order.transactionId, value, currency });
    }
    if (ads && label) {
      w.gtag("event", "conversion", {
        send_to: `${ads}/${label}`,
        value,
        currency,
        transaction_id: order.transactionId,
      });
    }
  }
}


/**
 * Sinais do navegador para casar a conversão do servidor (Meta/TikTok/GA4):
 * _fbp/_fbc (Meta), _ttp/ttclid (TikTok), client_id do _ga (GA4) e o user agent.
 * Enviados no checkout.start e guardados com o pedido. Sem dados pessoais.
 */
export function readClientSignals(): Record<string, string> {
  if (typeof document === "undefined") return {};
  const jar: Record<string, string> = {};
  document.cookie.split(";").forEach(part => {
    const i = part.indexOf("=");
    if (i > -1) jar[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  const params = new URLSearchParams(window.location.search);
  const out: Record<string, string> = {};
  if (jar._fbp) out.fbp = jar._fbp;
  let fbc = jar._fbc;
  const fbclid = params.get("fbclid");
  if (!fbc && fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
  if (fbc) out.fbc = fbc;
  if (jar._ttp) out.ttp = jar._ttp;
  const ttclid = params.get("ttclid") || jar.ttclid;
  if (ttclid) out.ttclid = ttclid;
  if (jar._ga) {
    const parts = jar._ga.split(".");
    if (parts.length >= 4) out.gaClientId = `${parts[2]}.${parts[3]}`;
  }
  if (typeof navigator !== "undefined" && navigator.userAgent) out.ua = navigator.userAgent;
  return out;
}
