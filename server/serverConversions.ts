/**
 * Conversões pelo servidor (server-side), disparadas quando o pagamento é confirmado
 * no webhook do InfinitePay. Complementam os pixels do navegador: recuperam a conversão
 * perdida por bloqueador de anúncio, iOS e cookie expirado.
 *
 * - Meta Conversions API (Purchase)
 * - TikTok Events API (CompletePayment)
 * - Google Analytics 4 Measurement Protocol (purchase) -> conversão no Google Ads via GA4
 *
 * O mesmo event_id do pixel é reaproveitado (purchaseEventId), então a Meta/TikTok NÃO
 * contam a venda duas vezes. Dados pessoais vão sempre em SHA-256. Nunca lança erro:
 * se um envio falha, apenas registra e segue — o webhook responde 200 do mesmo jeito.
 */
import { createHash } from "crypto";
import { getOrderForConversions } from "./checkoutDb";
import { hashedBuyer } from "./checkoutDb";
import { getServerTracking } from "./trackingDb";
import { purchaseEventId } from "../shared/tracking";

const META_API_VERSION = "v21.0";
const TIKTOK_URL = "https://business-api.tiktok.com/open_api/v1.3/event/track/";
const GA4_URL = "https://www.google-analytics.com/mp/collect";

// fetch/AbortController globais (Node 22), sem depender da lib DOM no tsconfig do servidor.
const g = globalThis as unknown as {
  fetch: (url: string, init?: Record<string, unknown>) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;
  AbortController: new () => { signal: unknown; abort: () => void };
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
};

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const toValue = (cents: number) => Number((cents / 100).toFixed(2));

function e164(raw: string | null): string | null {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return null;
  return digits.length <= 11 ? `+55${digits}` : `+${digits}`;
}

/** POST em JSON com tempo máximo, que nunca estoura para fora (devolve ok/erro). */
async function postJson(url: string, body: unknown, headers: Record<string, string> = {}): Promise<{ ok: boolean; status: number; text: string }> {
  const controller = new g.AbortController();
  const timer = g.setTimeout(() => controller.abort(), 4500);
  try {
    const res = await g.fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text().catch(() => "");
    return { ok: res.ok, status: res.status, text };
  } catch (error) {
    return { ok: false, status: 0, text: error instanceof Error ? error.message : String(error) };
  } finally {
    g.clearTimeout(timer);
  }
}

type Order = NonNullable<Awaited<ReturnType<typeof getOrderForConversions>>>;

async function sendMeta(pixelId: string, token: string, testCode: string | null, order: Order, eventId: string, value: number): Promise<string> {
  const s = order.signals;
  const userData: Record<string, unknown> = {
    ...hashedBuyer({ name: order.name, email: order.email, phone: order.phone, city: order.city, state: order.state, cep: order.cep }),
  };
  if (s.ip) userData.client_ip_address = s.ip;
  if (s.ua) userData.client_user_agent = s.ua;
  if (s.fbp) userData.fbp = s.fbp;
  if (s.fbc) userData.fbc = s.fbc;
  const body: Record<string, unknown> = {
    data: [
      {
        event_name: "Purchase",
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        action_source: "website",
        user_data: userData,
        custom_data: { currency: "BRL", value, order_id: order.orderNsu, content_name: order.productName },
      },
    ],
  };
  if (testCode) body.test_event_code = testCode;
  const url = `https://graph.facebook.com/${META_API_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(token)}`;
  const r = await postJson(url, body);
  return r.ok ? "meta: ok" : `meta: falhou (${r.status}) ${r.text.slice(0, 180)}`;
}

async function sendTiktok(pixelId: string, token: string, order: Order, eventId: string, value: number): Promise<string> {
  const s = order.signals;
  const user: Record<string, unknown> = {};
  if (order.email) user.email = sha256(order.email.trim().toLowerCase());
  const phone = e164(order.phone);
  if (phone) user.phone = sha256(phone);
  if (s.ttp) user.ttp = s.ttp;
  if (s.ttclid) user.ttclid = s.ttclid;
  if (s.ip) user.ip = s.ip;
  if (s.ua) user.user_agent = s.ua;
  const body = {
    event_source: "web",
    event_source_id: pixelId,
    data: [
      {
        event: "CompletePayment",
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        user,
        properties: {
          currency: "BRL",
          value,
          contents: [{ content_id: order.orderNsu, content_name: order.productName, quantity: order.quantity, price: value }],
        },
      },
    ],
  };
  const r = await postJson(TIKTOK_URL, body, { "Access-Token": token });
  // A TikTok responde 200 com { code: 0 } quando dá certo.
  let okCode = r.ok;
  try {
    okCode = r.ok && JSON.parse(r.text).code === 0;
  } catch {
    /* mantém r.ok */
  }
  return okCode ? "tiktok: ok" : `tiktok: falhou (${r.status}) ${r.text.slice(0, 180)}`;
}

async function sendGa4(measurementId: string, apiSecret: string, order: Order, value: number): Promise<string> {
  const clientId = order.signals.gaClientId || `${Math.floor(Math.random() * 1e10)}.${Math.floor(Date.now() / 1000)}`;
  const body = {
    client_id: clientId,
    events: [
      {
        name: "purchase",
        params: {
          transaction_id: order.orderNsu,
          currency: "BRL",
          value,
          items: [{ item_id: order.orderNsu, item_name: order.productName, quantity: order.quantity, price: value }],
        },
      },
    ],
  };
  const url = `${GA4_URL}?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(apiSecret)}`;
  const r = await postJson(url, body);
  // GA4 MP devolve 204 sem corpo quando aceita.
  return r.ok ? "ga4: ok" : `ga4: falhou (${r.status}) ${r.text.slice(0, 180)}`;
}

/**
 * Dispara as conversões pelo servidor para um pedido pago. Seguro de chamar: nunca
 * lança, e só envia para os canais que têm pixel + token configurados.
 */
export async function fireServerConversions(orderNsu: string): Promise<void> {
  try {
    const order = await getOrderForConversions(orderNsu);
    if (!order) return;
    const { config, secrets } = await getServerTracking();
    const eventId = purchaseEventId(orderNsu);
    const value = toValue(order.amountCents);

    const jobs: Promise<string>[] = [];
    if (config.metaPixelId && secrets.metaAccessToken) {
      jobs.push(sendMeta(config.metaPixelId, secrets.metaAccessToken, secrets.metaTestEventCode, order, eventId, value));
    }
    if (config.tiktokPixelId && secrets.tiktokAccessToken) {
      jobs.push(sendTiktok(config.tiktokPixelId, secrets.tiktokAccessToken, order, eventId, value));
    }
    if (config.ga4Id && secrets.ga4ApiSecret) {
      jobs.push(sendGa4(config.ga4Id, secrets.ga4ApiSecret, order, value));
    }
    if (!jobs.length) return;

    const results = await Promise.allSettled(jobs);
    const lines = results.map(r => (r.status === "fulfilled" ? r.value : `erro: ${String(r.reason).slice(0, 120)}`));
    console.log(`[Conversões ${orderNsu}] ${lines.join(" | ")}`);
  } catch (error) {
    console.warn(`[Conversões ${orderNsu}] falha geral:`, error);
  }
}
