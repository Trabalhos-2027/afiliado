import {
  AFFILIATE_DAYS,
  AFFILIATE_STORAGE_KEY,
  affiliateFromParams,
  currentAffiliate,
  parseStoredAffiliate,
  serializeAffiliate,
  type AffiliateRef,
} from "@shared/affiliateAttribution";

/**
 * Guarda no navegador (localStorage + cookie, 30 dias) a afiliada do link de chegada.
 * Roda uma vez ao abrir qualquer página do site, então loja, página do produto, /oferta e checkout
 * ficam todos ligados à mesma afiliada.
 */
export function captureAffiliateFromUrl() {
  if (typeof window === "undefined") return;
  const ref = affiliateFromParams(new URLSearchParams(window.location.search));
  if (!ref) return;
  const value = serializeAffiliate(ref);
  try {
    localStorage.setItem(AFFILIATE_STORAGE_KEY, value);
  } catch {
    /* sem storage: fica só o cookie */
  }
  try {
    document.cookie = `${AFFILIATE_STORAGE_KEY}=${encodeURIComponent(value)}; Max-Age=${AFFILIATE_DAYS * 86400}; Path=/; SameSite=Lax${
      window.location.protocol === "https:" ? "; Secure" : ""
    }`;
  } catch {
    /* sem cookie */
  }
}

export function storedAffiliate(): AffiliateRef | null {
  if (typeof window === "undefined") return null;
  try {
    const fromStorage = parseStoredAffiliate(localStorage.getItem(AFFILIATE_STORAGE_KEY));
    if (fromStorage) return fromStorage;
  } catch {
    /* segue para o cookie */
  }
  try {
    const cookie = document.cookie
      .split("; ")
      .find(item => item.startsWith(`${AFFILIATE_STORAGE_KEY}=`))
      ?.slice(AFFILIATE_STORAGE_KEY.length + 1);
    return parseStoredAffiliate(cookie ? decodeURIComponent(cookie) : null);
  } catch {
    return null;
  }
}

/** Afiliada desta visita: a do link, se houver; senão a guardada nos últimos 30 dias. */
export function visitAffiliate(search: URLSearchParams = new URLSearchParams(window.location.search)) {
  return currentAffiliate(search, storedAffiliate());
}
