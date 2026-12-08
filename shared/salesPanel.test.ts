import { describe, expect, it } from "vitest";
import {
  canOpenSalesPanel,
  costPerSaleCents,
  daysBetween,
  marginPercent,
  parseMoneyToCents,
  parsePercentToBps,
  periodFromPreset,
  profitCents,
  ratePercent,
  salesPanelAdmins,
  toCsv,
  todayInSaoPaulo,
} from "./salesPanel";

describe("acesso ao painel de vendas", () => {
  it("libera o administrador principal e os nomes da variável", () => {
    const admins = salesPanelAdmins(" @Lucas.Moreira , ,outra");
    expect(admins).toEqual(["conelheiros", "lucasmoreira.ads", "lucas.moreira", "outra"]);
    expect(canOpenSalesPanel("Conelheiros", admins)).toBe(true);
    expect(canOpenSalesPanel("LucasMoreira.ads", admins)).toBe(true);
    expect(canOpenSalesPanel("lucas.moreira", admins)).toBe(true);
  });

  it("bloqueia quem não está na lista ou não tem usuário", () => {
    const admins = salesPanelAdmins(undefined);
    expect(canOpenSalesPanel("afiliada", admins)).toBe(false);
    expect(canOpenSalesPanel(null, admins)).toBe(false);
  });
});

describe("custos e lucro", () => {
  const costs = [
    { kind: "fixed", amountCents: 1250, percentBps: 0 },
    { kind: "fixed", amountCents: 300, percentBps: 0 },
    { kind: "percent", amountCents: 0, percentBps: 499 },
  ];

  it("soma custos fixos e percentuais sobre o valor da venda", () => {
    // 12,50 + 3,00 + 4,99% de 59,90 (2,99)
    expect(costPerSaleCents(costs, 5990)).toBe(1250 + 300 + 299);
  });

  it("produto sem custo cadastrado custa zero", () => {
    expect(costPerSaleCents([], 5990)).toBe(0);
  });

  it("lucro desconta comissões e custos", () => {
    expect(profitCents({ revenueCents: 10000, commissionCents: 2000, costCents: 3500 })).toBe(4500);
  });

  it("margem e taxa com uma casa decimal", () => {
    expect(marginPercent(4500, 10000)).toBe(45);
    expect(marginPercent(1, 3)).toBe(33.3);
    expect(marginPercent(10, 0)).toBeNull();
    expect(ratePercent(3, 40)).toBe(7.5);
    expect(ratePercent(3, 0)).toBeNull();
  });
});

describe("campos de valor", () => {
  it("lê dinheiro em formato brasileiro", () => {
    expect(parseMoneyToCents("12,50")).toBe(1250);
    expect(parseMoneyToCents("R$ 1.234,56")).toBe(123456);
    expect(parseMoneyToCents("7")).toBe(700);
    expect(parseMoneyToCents("12.5")).toBe(1250);
    expect(parseMoneyToCents("")).toBeNull();
    expect(parseMoneyToCents("abc")).toBeNull();
    expect(parseMoneyToCents("1,234")).toBeNull();
  });

  it("lê percentuais de 0 a 100", () => {
    expect(parsePercentToBps("4,99")).toBe(499);
    expect(parsePercentToBps("4.99%")).toBe(499);
    expect(parsePercentToBps("100")).toBe(10000);
    expect(parsePercentToBps("100,01")).toBeNull();
    expect(parsePercentToBps("")).toBeNull();
  });
});

describe("períodos", () => {
  const now = new Date("2026-12-08T02:30:00Z"); // 23h30 de 07/12 em São Paulo

  it("usa o dia de São Paulo, não o de UTC", () => {
    expect(todayInSaoPaulo(now)).toBe("2026-12-07");
  });

  it("monta os períodos rápidos", () => {
    expect(periodFromPreset("7d", now)).toEqual({ from: "2026-12-01", to: "2026-12-07" });
    expect(periodFromPreset("30d", now)).toEqual({ from: "2026-11-08", to: "2026-12-07" });
    expect(periodFromPreset("month", now)).toEqual({ from: "2026-12-01", to: "2026-12-07" });
  });

  it("lista os dias do período, inclusive", () => {
    expect(daysBetween("2026-02-27", "2026-03-01")).toEqual(["2026-02-27", "2026-02-28", "2026-03-01"]);
  });
});

describe("exportação CSV", () => {
  it("separa por ponto e vírgula e protege aspas e quebras", () => {
    const csv = toCsv(["Nome", "Total"], [["Ana; \"Aninha\"", 10], ["Bia\nSilva", null]]);
    expect(csv).toBe('Nome;Total\r\n"Ana; ""Aninha""";10\r\n"Bia\nSilva";');
  });

  it("não deixa texto de cliente virar fórmula no Excel", () => {
    const csv = toCsv(["Nome"], [["=HYPERLINK(\"x\")"], ["@soma"], ["-2+3"]]);
    expect(csv).toBe("Nome\r\n\"'=HYPERLINK(\"\"x\"\")\"\r\n'@soma\r\n'-2+3");
  });
});
