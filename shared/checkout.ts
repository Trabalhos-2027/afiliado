/**
 * Regras do checkout próprio, usadas no navegador e no servidor.
 * A landing page leva a pessoa para /comprar/<marca>/<produto>?oferta=<oferta>,
 * com o usuário da afiliada (?a=), o link (?l=) e a origem do tráfego (utm_*...).
 */

/** Parâmetros de origem guardados no checkout (mesma lista das landing pages). */
export const ATTRIBUTION_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "utm_id",
  "src",
  "sck",
  "fbclid",
  "gclid",
  "gbraid",
  "wbraid",
  "ttclid",
] as const;

/** Parâmetros da afiliada no link: usuário e id do link. */
export const AFFILIATE_PARAMS = ["a", "l"] as const;

export const BRAZIL_STATES = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA",
  "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
] as const;

export const onlyDigits = (value: string | null | undefined) => (value ?? "").replace(/\D/g, "");

/** CPF com os dois dígitos verificadores certos. Rejeita sequências repetidas (111.111.111-11). */
export function isValidCpf(value: string) {
  const cpf = onlyDigits(value);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(cpf[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

export function formatCpf(value: string) {
  const d = onlyDigits(value).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}

export function formatCep(value: string) {
  const d = onlyDigits(value).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export const isValidCep = (value: string) => onlyDigits(value).length === 8;

/** Celular ou fixo do Brasil com DDD: 10 ou 11 dígitos (sem o 55). */
export function normalizePhone(value: string) {
  let d = onlyDigits(value);
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  return d;
}

export const isValidPhone = (value: string) => {
  const d = normalizePhone(value);
  return (d.length === 10 || d.length === 11) && !d.startsWith("0");
};

export function formatPhone(value: string) {
  const d = normalizePhone(value).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

/** Nome e sobrenome: pelo menos duas palavras. */
export const isFullName = (value: string) => value.trim().split(/\s+/).filter(Boolean).length >= 2;

/** "Kit 2 Xiclé" → "kit-2-xicle". */
export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Preço da oferta com o desconto do cupom (o desconto não vale no frete). */
export function discountedPriceCents(priceCents: number, discountPercent = 0) {
  const percent = Math.min(90, Math.max(0, discountPercent));
  return priceCents - Math.floor((priceCents * percent) / 100);
}

export function offerTotalCents(offer: { priceCents: number; shippingCents: number }, discountPercent = 0) {
  return discountedPriceCents(offer.priceCents, discountPercent) + Math.max(0, offer.shippingCents);
}

/**
 * Comissão da afiliada numa oferta. Sem valor na oferta, segue o Programa:
 * comissão de 1 unidade × quantidade da oferta, sem passar do preço da oferta.
 */
export function offerCommissionCents(
  offer: { commissionCents: number | null; quantity: number; priceCents: number },
  programCommissionCents: number | null | undefined
) {
  if (offer.commissionCents != null) return Math.max(0, Math.min(offer.commissionCents, offer.priceCents));
  const unit = Math.max(0, Math.round(Number(programCommissionCents ?? 0)));
  return Math.min(unit * Math.max(1, offer.quantity), offer.priceCents);
}

export const AUTO_OFFER_SLUG = "1-unidade";

/**
 * Oferta que todo produto com preço no Programa ganha sozinho: 1 unidade, preço e preço "de" do Programa,
 * frete grátis e comissão do Programa. Assim o checkout nasce junto com o produto, sem cadastro à parte.
 */
export function autoOffer(product: { priceCents: number | null; compareAtCents: number | null }) {
  const priceCents = Math.round(Number(product.priceCents ?? 0));
  if (priceCents < 100) return null;
  const compareAt = Math.round(Number(product.compareAtCents ?? 0));
  return {
    slug: AUTO_OFFER_SLUG,
    label: "1 unidade",
    quantity: 1,
    priceCents,
    compareAtCents: compareAt > priceCents ? compareAt : null,
    commissionCents: null,
    shippingCents: 0,
    active: true,
  };
}

/** Ofertas do checkout: as cadastradas no admin; sem nenhuma ativa, a oferta automática do produto. */
export function checkoutOffers<T extends { active: boolean }>(
  saved: T[],
  product: { priceCents: number | null; compareAtCents: number | null }
): (T | NonNullable<ReturnType<typeof autoOffer>>)[] {
  const active = saved.filter(offer => offer.active);
  if (active.length) return active;
  const auto = autoOffer(product);
  return auto ? [auto] : [];
}

/** Checkout do produto com a afiliada, o link, a origem do tráfego e o cupom digitado na página do produto. */
export function checkoutUrlFromProduct(brandSlug: string, productSlug: string, from: URLSearchParams, coupon = "") {
  const params = new URLSearchParams();
  for (const key of [...AFFILIATE_PARAMS, ...ATTRIBUTION_PARAMS]) {
    const value = from.get(key);
    if (value) params.set(key, value);
  }
  const code = coupon.trim();
  if (code) params.set("cupom", code);
  const query = params.toString();
  return `${checkoutPath(brandSlug, productSlug)}${query ? `?${query}` : ""}`;
}

/** Endereço da landing com a afiliada e a origem do tráfego que vieram no link /oferta. */
export function landingRedirectUrl(landingUrl: string, from: URLSearchParams) {
  const url = new URL(landingUrl);
  for (const key of [...AFFILIATE_PARAMS, ...ATTRIBUTION_PARAMS]) {
    const value = from.get(key);
    if (value && !url.searchParams.has(key)) url.searchParams.set(key, value);
  }
  return url.toString();
}

/** Só endereços https de verdade servem de landing page (evita javascript:, http: etc.). */
export function isSafeLandingUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export const isValidGtmId = (value: string) => /^GTM-[A-Z0-9]{4,12}$/.test(value);

/** utm_* e afins da URL do checkout, só os conhecidos e com tamanho limitado. */
export function pickAttribution(params: URLSearchParams) {
  const out: Record<string, string> = {};
  for (const key of ATTRIBUTION_PARAMS) {
    const value = params.get(key);
    if (value) out[key] = value.slice(0, 200);
  }
  return out;
}

export const checkoutPath = (brandSlug: string, productSlug: string, offerSlug?: string) =>
  `/comprar/${encodeURIComponent(brandSlug)}/${encodeURIComponent(productSlug)}${
    offerSlug ? `?oferta=${encodeURIComponent(offerSlug)}` : ""
  }`;
