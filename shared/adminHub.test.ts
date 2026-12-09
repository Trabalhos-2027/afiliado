import { describe, expect, it } from "vitest";
import {
  checkoutStatusSlices,
  customerSegments,
  hubParts,
  hubPeriodFromPreset,
  moneySplit,
  parseSection,
  shortDay,
  sumBy,
  topWithOthers,
  unitBreakdown,
  visibleSections,
  type HubAccess,
} from "./adminHub";

const none: HubAccess = {
  sales: false,
  seeAll: false,
  analytics: false,
  users: false,
  brands: false,
  campaigns: false,
  shop: false,
  learning: false,
  moderate: false,
};

describe("visibleSections", () => {
  it("quem só está na lista do painel de vendas vê vendas, afiliadas e produtos", () => {
    expect(visibleSections({ ...none, sales: true })).toEqual(["geral", "vendas", "afiliados", "produtos"]);
  });

  it("admin sem a lista do painel vê tudo da antiga Administração, sem as partes de venda", () => {
    const access = { ...none, seeAll: true };
    expect(visibleSections(access)).toEqual(["geral", "vendas", "afiliados", "produtos", "conteudo", "comunidade", "usuarios"]);
    expect(hubParts(access).sales).toBe(false);
  });

  it("moderador vê só a comunidade", () => {
    expect(visibleSections({ ...none, moderate: true })).toEqual(["comunidade"]);
  });

  it("sem permissão nenhuma não vê nada", () => {
    expect(visibleSections(none)).toEqual([]);
  });
});

describe("parseSection", () => {
  it("aceita só seções conhecidas", () => {
    expect(parseSection("vendas")).toBe("vendas");
    expect(parseSection("qualquer")).toBeNull();
    expect(parseSection(null)).toBeNull();
  });
});

describe("topWithOthers", () => {
  const items = [
    { key: "a", label: "A", value: 10 },
    { key: "b", label: "B", value: 30 },
    { key: "c", label: "C", value: 5 },
    { key: "d", label: "D", value: 0 },
    { key: "e", label: "E", value: 2 },
  ];

  it("ordena e junta o resto em Outros", () => {
    expect(topWithOthers(items, 3)).toEqual([
      { key: "b", label: "B", value: 30 },
      { key: "a", label: "A", value: 10 },
      { key: "outros", label: "Outros", value: 7 },
    ]);
  });

  it("sem sobra não cria Outros e ignora zeros", () => {
    expect(topWithOthers(items, 4).map(item => item.key)).toEqual(["b", "a", "c", "e"]);
  });
});

describe("sumBy", () => {
  it("conta por rótulo", () => {
    expect(sumBy([{ p: "Lizin" }, { p: "Xiclé" }, { p: "Lizin" }], item => item.p)).toEqual([
      { key: "Lizin", label: "Lizin", value: 2 },
      { key: "Xiclé", label: "Xiclé", value: 1 },
    ]);
  });
});

describe("checkoutStatusSlices", () => {
  it("separa pagos, pendentes, perdidos e outros", () => {
    expect(checkoutStatusSlices({ startedOrders: 10, startedPaid: 6, pendingOrders: 2, lostOrders: 1 })).toEqual([
      { key: "paid", label: "Pagos", value: 6 },
      { key: "pending", label: "Aguardando pagamento", value: 2 },
      { key: "lost", label: "Cancelados ou estornados", value: 1 },
      { key: "other", label: "Outros", value: 1 },
    ]);
  });
});

describe("moneySplit", () => {
  it("lucro é o que sobra", () => {
    const split = moneySplit({ revenueCents: 10000, affiliateCommissionCents: 2000, coproducerCommissionCents: 500, costCents: 3000 });
    expect(split.profit).toBe(4500);
    expect(split.loss).toBe(false);
    expect(split.slices.reduce((total, slice) => total + slice.value, 0)).toBe(10000);
  });

  it("com prejuízo o lucro sai da rosca", () => {
    const split = moneySplit({ revenueCents: 1000, affiliateCommissionCents: 600, coproducerCommissionCents: 0, costCents: 700 });
    expect(split.loss).toBe(true);
    expect(split.slices.map(slice => slice.key)).toEqual(["affiliate", "cost"]);
  });
});

describe("unitBreakdown", () => {
  it("usa custos fixos e percentuais sobre o preço", () => {
    const unit = unitBreakdown({
      priceCents: 5000,
      affiliateCommissionCents: 1000,
      coproducerCents: 200,
      costs: [
        { kind: "fixed", amountCents: 1500, percentBps: 0 },
        { kind: "percent", amountCents: 0, percentBps: 500 },
      ],
    });
    expect(unit).toEqual({ price: 5000, commission: 1000, coproducer: 200, cost: 1750, profit: 2050 });
  });
});

describe("customerSegments", () => {
  it("conta quem comprou 1 vez, mais vezes e quem não comprou", () => {
    expect(customerSegments([{ paidOrders: 0 }, { paidOrders: 1 }, { paidOrders: 3 }, { paidOrders: 1 }])).toEqual([
      { key: "once", label: "Compraram 1 vez", value: 2 },
      { key: "repeat", label: "Compraram 2 vezes ou mais", value: 1 },
      { key: "none", label: "Ainda não compraram", value: 1 },
    ]);
  });
});

describe("shortDay", () => {
  it("mostra dia/mês", () => {
    expect(shortDay("2026-12-07")).toBe("07/12");
  });
});

describe("hubPeriodFromPreset", () => {
  // 04:30 UTC = 01:30 de 9/12 em Brasília (em UTC também é dia 9; o teste de virada fica no 1º/1).
  const now = new Date("2026-12-09T04:30:00Z");

  it("Hoje é só o dia de hoje em Brasília", () => {
    expect(hubPeriodFromPreset("today", now)).toEqual({ from: "2026-12-09", to: "2026-12-09" });
  });

  it("às 23h em Brasília ainda é o mesmo dia (em UTC já virou)", () => {
    expect(hubPeriodFromPreset("today", new Date("2026-12-10T02:00:00Z"))).toEqual({ from: "2026-12-09", to: "2026-12-09" });
  });

  it("Ontem é só o dia anterior", () => {
    expect(hubPeriodFromPreset("yesterday", now)).toEqual({ from: "2026-12-08", to: "2026-12-08" });
  });

  it("Ontem vira o mês e o ano direito", () => {
    expect(hubPeriodFromPreset("yesterday", new Date("2027-01-01T12:00:00Z"))).toEqual({
      from: "2026-12-31",
      to: "2026-12-31",
    });
  });

  it("os outros atalhos seguem iguais aos do Painel de vendas", () => {
    expect(hubPeriodFromPreset("7d", now)).toEqual({ from: "2026-12-03", to: "2026-12-09" });
  });
});
