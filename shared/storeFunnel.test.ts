import { describe, expect, it } from "vitest";
import { checkoutLeaks, FUNNEL_STEPS, isVisitorId, sharePercent, STORE_EVENTS, type FunnelCounts } from "./storeFunnel";

const counts = (values: Partial<FunnelCounts>): FunnelCounts => ({
  store_view: null,
  product_impression: null,
  product_view: null,
  checkout_view: null,
  checkout_typing: null,
  checkout_submit: null,
  paid: null,
  ...values,
});

describe("checkoutLeaks", () => {
  it("conta quem parou em cada ponto do checkout", () => {
    expect(checkoutLeaks(counts({ checkout_view: 40, checkout_typing: 25, checkout_submit: 10, paid: 4 }))).toEqual({
      noTyping: 15,
      noSubmit: 15,
      noPayment: 6,
    });
  });

  it("nunca dá número negativo (pedido pago sem evento, por exemplo)", () => {
    expect(checkoutLeaks(counts({ checkout_view: 1, checkout_typing: 2, checkout_submit: 0, paid: 3 }))).toEqual({
      noTyping: 0,
      noSubmit: 2,
      noPayment: 0,
    });
  });
});

describe("sharePercent", () => {
  it("arredonda com uma casa", () => {
    expect(sharePercent(1, 3)).toBe(33.3);
  });

  it("sem base não divide", () => {
    expect(sharePercent(5, 0)).toBeNull();
  });
});

describe("isVisitorId", () => {
  it("aceita UUID e recusa o resto", () => {
    expect(isVisitorId("3f2b8c1e-9a4d-4c3b-8e2f-1a2b3c4d5e6f")).toBe(true);
    expect(isVisitorId("x' OR 1=1")).toBe(false);
  });
});

describe("FUNNEL_STEPS", () => {
  it("tem todos os eventos, na ordem, e fecha com pedidos pagos", () => {
    expect(FUNNEL_STEPS.map(step => step.key)).toEqual([...STORE_EVENTS, "paid"]);
  });
});
