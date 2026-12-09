/**
 * Rastreio da afiliada: quem clicou num link com ?a=usuário (e ?l=link) fica ligado a ela por 30 dias.
 * Vale o último clique de afiliada; visita sem ?a= (anúncio da marca, link direto) não apaga a afiliada guardada.
 */

export const AFFILIATE_DAYS = 30;
export const AFFILIATE_STORAGE_KEY = "cc_affiliate";

export type AffiliateRef = { a: string | null; l: number | null };
type Stored = { a: string | null; l: number | null; at: number };

const USERNAME = /^[\p{L}\p{N}._-]{1,50}$/u;

/** ?a= e ?l= válidos da URL, ou null se o link não tem afiliada. */
export function affiliateFromParams(params: URLSearchParams): AffiliateRef | null {
  const rawA = params.get("a")?.trim() ?? "";
  const a = USERNAME.test(rawA) ? rawA.toLowerCase() : null;
  const rawL = Number(params.get("l") || 0);
  const l = Number.isInteger(rawL) && rawL > 0 ? rawL : null;
  return a || l ? { a, l } : null;
}

/** Lê o que foi guardado, se ainda estiver dentro dos 30 dias. */
export function parseStoredAffiliate(raw: string | null | undefined, now = Date.now()): AffiliateRef | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<Stored>;
    if (typeof data.at !== "number" || now - data.at > AFFILIATE_DAYS * 864e5) return null;
    const a = typeof data.a === "string" && USERNAME.test(data.a) ? data.a : null;
    const l = typeof data.l === "number" && data.l > 0 ? data.l : null;
    return a || l ? { a, l } : null;
  } catch {
    return null;
  }
}

export function serializeAffiliate(ref: AffiliateRef, now = Date.now()) {
  return JSON.stringify({ a: ref.a, l: ref.l, at: now } satisfies Stored);
}

/** Afiliada desta visita: a do link, se houver; senão a guardada. */
export function currentAffiliate(params: URLSearchParams, stored: AffiliateRef | null): AffiliateRef | null {
  return affiliateFromParams(params) ?? stored;
}
