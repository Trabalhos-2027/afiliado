import { MAX_EVENTS_PER_CALL, type StoreEvent, VISITOR_STORAGE_KEY } from "@shared/storeFunnel";
import { visitAffiliate } from "./affiliateAttribution";

/**
 * Funil da loja: junta os passos de quem visita (loja, produto, checkout) e manda em lote.
 * Sem dado pessoal: só um número aleatório do navegador, o produto e a afiliada do link.
 * Qualquer falha é ignorada: o rastreamento nunca atrapalha a compra.
 */

type Pending = { event: StoreEvent; brandProductId?: number; affiliate?: string; linkId?: number };

const ENDPOINT = "/api/trpc/storeFunnel.track";
const sent = new Set<string>();
let queue: Pending[] = [];
let timer: number | undefined;

function newId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const hex = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
}

let memoryId: string | null = null;
function visitorId() {
  try {
    const saved = localStorage.getItem(VISITOR_STORAGE_KEY);
    if (saved) return saved;
    const created = newId();
    localStorage.setItem(VISITOR_STORAGE_KEY, created);
    return created;
  } catch {
    memoryId = memoryId ?? newId();
    return memoryId;
  }
}

function send(events: Pending[]) {
  const body = JSON.stringify({ json: { visitorId: visitorId(), events } });
  try {
    void fetch(ENDPOINT, {
      method: "POST",
      keepalive: true,
      headers: { "content-type": "application/json" },
      body,
    }).catch(() => undefined);
  } catch {
    try {
      navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: "application/json" }));
    } catch {
      /* sem rede: perde o evento */
    }
  }
}

/** Manda agora o que estiver na fila (antes de sair da página, por exemplo). */
export function flushStoreEvents() {
  if (timer !== undefined) window.clearTimeout(timer);
  timer = undefined;
  while (queue.length) send(queue.splice(0, MAX_EVENTS_PER_CALL));
}

/**
 * Registra um passo. `once` evita repetir o mesmo passo na mesma página
 * (o React pode montar a tela duas vezes).
 */
export function trackStore(event: StoreEvent, brandProductId?: number, once = `${event}:${brandProductId ?? ""}`) {
  if (typeof window === "undefined") return;
  if (sent.has(once)) return;
  sent.add(once);
  let affiliate: string | undefined;
  let linkId: number | undefined;
  try {
    const ref = visitAffiliate();
    affiliate = ref?.a || undefined;
    linkId = ref?.l || undefined;
  } catch {
    /* sem afiliada */
  }
  queue.push({ event, brandProductId, affiliate, linkId });
  if (queue.length >= MAX_EVENTS_PER_CALL) {
    flushStoreEvents();
    return;
  }
  if (timer === undefined) timer = window.setTimeout(flushStoreEvents, 1200);
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushStoreEvents);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushStoreEvents();
  });
}
