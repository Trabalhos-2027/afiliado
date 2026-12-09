import { ENV } from "./env";

const LINKS = "https://api.checkout.infinitepay.io/links";
const CHECK = "https://api.checkout.infinitepay.io/payment_check";

export function isInfinitePayConfigured() {
  return Boolean(ENV.infinitePayHandle);
}

type LinkItem = { quantity: number; price: number; description: string };

/** Dados que o checkout próprio já pegou: a InfinitePay abre com eles preenchidos. */
export type InfinitePayBuyer = {
  name: string;
  email: string;
  /** DDD + número, só dígitos. */
  phone: string;
  address?: {
    cep: string;
    street: string;
    number: string;
    neighborhood: string;
    city: string;
    state: string;
    complement?: string | null;
  };
};

/** Formato da documentação da InfinitePay: customer {name, email, phone_number "+55..."} e address {cep só dígitos, ...}. */
export function infinitePayBuyerFields(buyer: InfinitePayBuyer) {
  const phone = buyer.phone.replace(/\D/g, "");
  const fields: Record<string, unknown> = {
    customer: { name: buyer.name, email: buyer.email, phone_number: `+55${phone}` },
  };
  if (buyer.address) {
    const a = buyer.address;
    fields.address = {
      cep: a.cep.replace(/\D/g, ""),
      street: a.street,
      number: a.number,
      neighborhood: a.neighborhood,
      city: a.city,
      state: a.state,
      ...(a.complement ? { complement: a.complement } : {}),
    };
  }
  return fields;
}

export async function createInfinitePayLink(input: {
  orderNsu: string;
  description: string;
  priceCents: number;
  redirectUrl: string;
  webhookUrl: string;
  buyer?: InfinitePayBuyer;
}) {
  if (!ENV.infinitePayHandle) {
    throw new Error("Configure INFINITEPAY_HANDLE no servidor (InfiniteTag, sem o $).");
  }
  const payload: Record<string, unknown> = {
    handle: ENV.infinitePayHandle,
    order_nsu: input.orderNsu,
    redirect_url: input.redirectUrl,
    webhook: { url: input.webhookUrl, events: ["paid", "canceled", "refunded"] },
    items: [{ quantity: 1, price: input.priceCents, description: input.description } satisfies LinkItem],
  };
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (ENV.infinitePayApiKey) headers["X-Api-Key"] = ENV.infinitePayApiKey;

  const send = async (body: Record<string, unknown>) => {
    const res = await fetch(LINKS, { method: "POST", headers, body: JSON.stringify(body) });
    const json = (await res.json().catch(() => ({}))) as {
      url?: string;
      link?: string;
      checkout_url?: string;
      message?: string;
      error?: string;
    };
    const url = json.url || json.link || json.checkout_url;
    return { url: res.ok ? url : undefined, error: json.message || json.error };
  };

  if (input.buyer) {
    // com os dados do checkout preenchidos; se a InfinitePay recusar, gera o link sem eles pra não travar a compra
    const filled = await send({ ...payload, ...infinitePayBuyerFields(input.buyer) });
    if (filled.url) return filled.url;
    console.warn("[infinitepay] link com dados do comprador recusado, gerando sem eles:", filled.error ?? "sem mensagem");
  }
  const plain = await send(payload);
  if (!plain.url) throw new Error(plain.error || "A InfinitePay não gerou o link de pagamento.");
  return plain.url;
}

export async function checkInfinitePayPayment(input: {
  orderNsu: string;
  transactionNsu: string;
  slug: string;
}) {
  if (!ENV.infinitePayHandle) return { paid: false as const, captureMethod: null, paidAmount: null };
  const res = await fetch(CHECK, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      handle: ENV.infinitePayHandle,
      order_nsu: input.orderNsu,
      transaction_nsu: input.transactionNsu,
      slug: input.slug,
    }),
  });
  const json = (await res.json().catch(() => ({}))) as {
    paid?: boolean;
    capture_method?: string;
    paid_amount?: number;
  };
  return {
    paid: Boolean(json.paid),
    captureMethod: json.capture_method ?? null,
    paidAmount: json.paid_amount ?? null,
  };
}
