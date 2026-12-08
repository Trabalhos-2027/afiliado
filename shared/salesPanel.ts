/**
 * Regras do painel de vendas, usadas no servidor e no navegador.
 * Valores de dinheiro sempre em centavos; percentuais em centésimos de ponto (100 = 1%).
 */

/** Usuários que acessam o painel. Mais nomes podem entrar pela variável SALES_PANEL_ADMINS. */
export const SALES_PANEL_ADMIN_USERNAMES = ["conelheiros", "lucasmoreira.ads"] as const;

/** Fuso usado para separar os dias nos relatórios. */
export const SALES_PANEL_TIMEZONE = "America/Sao_Paulo";

/** Um checkout sem pagamento vira "abandonado" depois deste tempo. */
export const ABANDONED_AFTER_MINUTES = 60;

export type CostKind = "fixed" | "percent";

export type ProductCost = {
  kind: CostKind | string;
  amountCents: number;
  percentBps: number;
};

export function normalizeUsernames(list: readonly string[]) {
  return Array.from(new Set(list.map(name => name.trim().replace(/^@/, "").toLowerCase()).filter(Boolean)));
}

/** Junta a lista fixa com a da variável de ambiente (nomes separados por vírgula). */
export function salesPanelAdmins(extra?: string | null) {
  return normalizeUsernames([...SALES_PANEL_ADMIN_USERNAMES, ...(extra ?? "").split(",")]);
}

export function canOpenSalesPanel(username: string | null | undefined, admins: readonly string[]) {
  if (!username) return false;
  return admins.includes(username.trim().replace(/^@/, "").toLowerCase());
}

/** Custo de uma venda: soma dos custos fixos + percentuais sobre o valor da venda. */
export function costPerSaleCents(costs: readonly ProductCost[], saleAmountCents: number) {
  let total = 0;
  for (const cost of costs) {
    if (cost.kind === "percent") total += Math.round((saleAmountCents * cost.percentBps) / 10000);
    else total += cost.amountCents;
  }
  return total;
}

export type ProfitInput = {
  revenueCents: number;
  commissionCents: number;
  costCents: number;
};

export function profitCents({ revenueCents, commissionCents, costCents }: ProfitInput) {
  return revenueCents - commissionCents - costCents;
}

/** Margem em % (uma casa decimal). Sem faturamento, não há margem. */
export function marginPercent(profit: number, revenueCents: number) {
  if (!revenueCents) return null;
  return Math.round((profit / revenueCents) * 1000) / 10;
}

/** Taxa em % (uma casa decimal) de `part` sobre `total`. */
export function ratePercent(part: number, total: number) {
  if (!total) return null;
  return Math.round((part / total) * 1000) / 10;
}

/** "12,50" | "12.50" | "R$ 1.234,56" → centavos. Vazio ou inválido → null. */
export function parseMoneyToCents(raw: string) {
  const cleaned = raw.replace(/[R$\s]/g, "");
  if (!cleaned) return null;
  const normalized = cleaned.includes(",") ? cleaned.replace(/\./g, "").replace(",", ".") : cleaned;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}

/** "4,99" | "4.99" | "4,99%" → 499 (centésimos de ponto). Aceita de 0 a 100. */
export function parsePercentToBps(raw: string) {
  const cleaned = raw.replace(/[%\s]/g, "").replace(",", ".");
  if (!cleaned || !/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const bps = Math.round(Number(cleaned) * 100);
  return bps > 10000 ? null : bps;
}

export function formatCents(cents: number | null | undefined) {
  return ((cents ?? 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatBps(bps: number) {
  return `${(bps / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

export function describeCost(cost: ProductCost) {
  return cost.kind === "percent" ? `${formatBps(cost.percentBps)} da venda` : `${formatCents(cost.amountCents)} por venda`;
}

/** Datas do período no formato AAAA-MM-DD (dia local de São Paulo). */
export type PeriodPreset = "7d" | "30d" | "90d" | "month" | "all";

export const PERIOD_PRESETS: { id: PeriodPreset; label: string }[] = [
  { id: "7d", label: "7 dias" },
  { id: "30d", label: "30 dias" },
  { id: "90d", label: "90 dias" },
  { id: "month", label: "Este mês" },
  { id: "all", label: "Tudo" },
];

/** Dia de hoje (AAAA-MM-DD) no fuso de São Paulo. */
export function todayInSaoPaulo(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SALES_PANEL_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function addDays(day: string, amount: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function periodFromPreset(preset: PeriodPreset, now = new Date()) {
  const to = todayInSaoPaulo(now);
  switch (preset) {
    case "7d":
      return { from: addDays(to, -6), to };
    case "30d":
      return { from: addDays(to, -29), to };
    case "90d":
      return { from: addDays(to, -89), to };
    case "month":
      return { from: `${to.slice(0, 8)}01`, to };
    case "all":
      return { from: "2020-01-01", to };
  }
}

/** Todos os dias entre `from` e `to`, inclusive. */
export function daysBetween(from: string, to: string) {
  const days: string[] = [];
  for (let day = from; day <= to && days.length < 4000; day = addDays(day, 1)) days.push(day);
  return days;
}

type CsvValue = string | number | boolean | null | undefined;

/**
 * CSV com ponto e vírgula (abre direto no Excel em português).
 * Texto que começa com = + - @ ganha um apóstrofo na frente: são dados digitados por
 * clientes, e o Excel executaria isso como fórmula.
 */
export function toCsv(header: string[], rows: CsvValue[][]) {
  const escape = (value: CsvValue) => {
    if (value === null || value === undefined) return "";
    let text = String(value);
    if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [header, ...rows].map(line => line.map(escape).join(";")).join("\r\n");
}
