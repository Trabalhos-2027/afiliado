/**
 * Funil da loja (supabase/migration_funil_loja.sql): os passos de quem visita a loja,
 * o produto e o checkout. Funções puras, usadas no navegador, no servidor e nos testes.
 */

export const STORE_EVENTS = [
  "store_view",
  "product_impression",
  "product_view",
  "checkout_view",
  "checkout_typing",
  "checkout_submit",
] as const;
export type StoreEvent = (typeof STORE_EVENTS)[number];

/** Até quantos eventos vão numa chamada só. */
export const MAX_EVENTS_PER_CALL = 30;

/** Número aleatório do navegador (sem dado pessoal) para contar pessoas, não cliques. */
export const VISITOR_STORAGE_KEY = "cc_visitor";

export type FunnelStepKey = StoreEvent | "paid";

export const FUNNEL_STEPS: { key: FunnelStepKey; label: string; hint: string }[] = [
  { key: "store_view", label: "Visitaram a loja", hint: "Abriram a loja (/loja)" },
  { key: "product_impression", label: "Viram produtos na loja", hint: "Algum produto apareceu na tela da loja" },
  { key: "product_view", label: "Abriram o produto", hint: "Abriram a página do produto (com ou sem landing)" },
  { key: "checkout_view", label: "Chegaram ao checkout", hint: "Clicaram em comprar e o checkout abriu" },
  { key: "checkout_typing", label: "Começaram a preencher", hint: "Digitaram algo nos dados do checkout" },
  { key: "checkout_submit", label: "Foram para o pagamento", hint: "Clicaram em Finalizar compra" },
  { key: "paid", label: "Pedidos pagos", hint: "Pagamento confirmado (conta pedidos, não pessoas)" },
];

export type FunnelCounts = Record<FunnelStepKey, number | null>;

/** Quem parou em cada ponto do checkout (nunca negativo). */
export function checkoutLeaks(counts: FunnelCounts) {
  const view = counts.checkout_view ?? 0;
  const typing = counts.checkout_typing ?? 0;
  const submit = counts.checkout_submit ?? 0;
  const paid = counts.paid ?? 0;
  return {
    noTyping: Math.max(0, view - typing),
    noSubmit: Math.max(0, typing - submit),
    noPayment: Math.max(0, submit - paid),
  };
}

/** Parte de `part` em `whole`, em %, com uma casa (null quando não dá para dividir). */
export function sharePercent(part: number, whole: number) {
  if (!whole) return null;
  return Math.round((part / whole) * 1000) / 10;
}

/** Aceita só UUID (o número do navegador). */
export function isVisitorId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
