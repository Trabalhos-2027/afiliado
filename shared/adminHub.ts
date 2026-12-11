/**
 * Regras da aba Administração unificada (junta a antiga Administração com o Painel de vendas).
 * Funções puras, usadas no navegador e nos testes.
 */
import {
  addDays,
  costPerSaleCents,
  PERIOD_PRESETS,
  type PeriodPreset,
  periodFromPreset,
  type ProductCost,
  todayInSaoPaulo,
} from "./salesPanel";

export const FOLLOWER_GOAL = 2000;
export const FOLLOWER_MID = 1000;

export const WEEKLY_KINDS = ["signups", "missions"] as const;
export type WeeklyKind = (typeof WEEKLY_KINDS)[number];

export const HUB_SECTIONS = ["geral", "vendas", "afiliados", "produtos", "conteudo", "comunidade", "usuarios", "rastreamento"] as const;
export type HubSection = (typeof HUB_SECTIONS)[number];

export const HUB_SECTION_LABELS: Record<HubSection, string> = {
  geral: "Visão geral",
  vendas: "Vendas",
  afiliados: "Afiliadas",
  produtos: "Produtos",
  conteudo: "Campanhas e aprendizado",
  comunidade: "Comunidade",
  usuarios: "Usuários e permissões",
  rastreamento: "Rastreamento",
};

/** Seções que usam o filtro de período. */
export const PERIOD_SECTIONS: readonly HubSection[] = ["geral", "vendas", "afiliados", "produtos"];
/** Seções que também filtram por produto. */
export const PRODUCT_FILTER_SECTIONS: readonly HubSection[] = ["geral", "vendas", "afiliados"];

export function parseSection(value: string | null | undefined): HubSection | null {
  return HUB_SECTIONS.find(section => section === value) ?? null;
}

export type HubAccess = {
  /** Lista do painel de vendas (SALES_PANEL_ADMIN_USERNAMES + SALES_PANEL_ADMINS). */
  sales: boolean;
  /** Admin ou admin principal: vê todas as áreas da antiga Administração. */
  seeAll: boolean;
  analytics: boolean;
  users: boolean;
  brands: boolean;
  campaigns: boolean;
  shop: boolean;
  learning: boolean;
  moderate: boolean;
};

/** O que cada pessoa vê. Vendas, afiliadas e custos continuam só para a lista do painel de vendas. */
export function hubParts(a: HubAccess) {
  const platform = a.seeAll || a.analytics;
  return {
    sales: a.sales,
    platform,
    shop: a.seeAll || a.shop || a.analytics,
    growth: platform,
    brands: a.seeAll || a.brands,
    program: a.seeAll || a.brands || a.campaigns,
    campaigns: a.seeAll || a.campaigns,
    learning: a.seeAll || a.learning || a.analytics,
    moderation: a.seeAll || a.moderate,
    users: a.seeAll || a.users,
  };
}

export type HubParts = ReturnType<typeof hubParts>;

export function visibleSections(a: HubAccess): HubSection[] {
  const p = hubParts(a);
  const show: Record<HubSection, boolean> = {
    geral: p.sales || p.platform,
    vendas: p.sales || p.shop,
    afiliados: p.sales || p.growth,
    produtos: p.sales || p.brands || p.program,
    conteudo: p.campaigns || p.learning || p.platform,
    comunidade: p.platform || p.moderation,
    usuarios: p.users,
    rastreamento: a.seeAll,
  };
  return HUB_SECTIONS.filter(section => show[section]);
}

export type Slice = { key: string; label: string; value: number };

/** Os maiores `limit` itens; o resto vira uma linha só. */
export function topWithOthers(items: readonly Slice[], limit: number, othersLabel = "Outros"): Slice[] {
  const sorted = [...items].filter(item => item.value > 0).sort((a, b) => b.value - a.value);
  if (sorted.length <= limit) return sorted;
  const head = sorted.slice(0, limit - 1);
  const rest = sorted.slice(limit - 1).reduce((total, item) => total + item.value, 0);
  return [...head, { key: "outros", label: othersLabel, value: rest }];
}

/** Agrupa e soma por rótulo (ex.: carrinhos por produto). */
export function sumBy<T>(list: readonly T[], label: (item: T) => string, value: (item: T) => number = () => 1): Slice[] {
  const map = new Map<string, number>();
  for (const item of list) {
    const key = label(item) || "Sem nome";
    map.set(key, (map.get(key) ?? 0) + value(item));
  }
  return Array.from(map, ([key, total]) => ({ key, label: key, value: total }));
}

/** Situação dos checkouts iniciados no período. */
export function checkoutStatusSlices(o: { startedOrders: number; startedPaid: number; pendingOrders: number; lostOrders: number }): Slice[] {
  const other = Math.max(0, o.startedOrders - o.startedPaid - o.pendingOrders - o.lostOrders);
  return [
    { key: "paid", label: "Pagos", value: o.startedPaid },
    { key: "pending", label: "Aguardando pagamento", value: o.pendingOrders },
    { key: "lost", label: "Cancelados ou estornados", value: o.lostOrders },
    { key: "other", label: "Outros", value: other },
  ].filter(slice => slice.value > 0);
}

/** Para onde vai o faturamento do período. Com prejuízo, o lucro fica fora da rosca. */
export function moneySplit(o: {
  revenueCents: number;
  affiliateCommissionCents: number;
  coproducerCommissionCents: number;
  costCents: number;
}) {
  const profit = o.revenueCents - o.affiliateCommissionCents - o.coproducerCommissionCents - o.costCents;
  const slices: Slice[] = [
    { key: "profit", label: "Lucro", value: Math.max(0, profit) },
    { key: "affiliate", label: "Comissões das afiliadas", value: o.affiliateCommissionCents },
    { key: "coproducer", label: "Co-produção", value: o.coproducerCommissionCents },
    { key: "cost", label: "Custos dos produtos", value: o.costCents },
  ].filter(slice => slice.value > 0);
  return { profit, loss: profit < 0, slices };
}

/** Quanto de cada unidade vendida por afiliada vai para lucro, comissão, co-produção e custo. */
export function unitBreakdown(p: {
  priceCents: number | null;
  affiliateCommissionCents: number | null;
  coproducerCents: number;
  costs: readonly ProductCost[];
}) {
  const price = p.priceCents ?? 0;
  const commission = p.affiliateCommissionCents ?? 0;
  const coproducer = p.coproducerCents;
  const cost = costPerSaleCents(p.costs, price);
  const profit = price - commission - coproducer - cost;
  return { price, commission, coproducer, cost, profit };
}

/** Clientes por número de compras pagas. */
export function customerSegments(list: readonly { paidOrders: number }[]): Slice[] {
  let once = 0;
  let repeat = 0;
  let none = 0;
  for (const customer of list) {
    if (customer.paidOrders >= 2) repeat += 1;
    else if (customer.paidOrders === 1) once += 1;
    else none += 1;
  }
  return [
    { key: "once", label: "Compraram 1 vez", value: once },
    { key: "repeat", label: "Compraram 2 vezes ou mais", value: repeat },
    { key: "none", label: "Ainda não compraram", value: none },
  ].filter(slice => slice.value > 0);
}

/** "2026-12-07" → "07/12". */
export function shortDay(isoDay: string) {
  return `${isoDay.slice(8, 10)}/${isoDay.slice(5, 7)}`;
}

/** Atalhos de período da aba Administração: os do Painel de vendas mais Hoje e Ontem. */
export type HubPeriodPreset = "today" | "yesterday" | PeriodPreset;

export const HUB_PERIOD_PRESETS: { id: HubPeriodPreset; label: string }[] = [
  { id: "today", label: "Hoje" },
  { id: "yesterday", label: "Ontem" },
  ...PERIOD_PRESETS,
];

/** Datas (AAAA-MM-DD, horário de Brasília) de cada atalho de período. */
export function hubPeriodFromPreset(preset: HubPeriodPreset, now = new Date()) {
  const today = todayInSaoPaulo(now);
  if (preset === "today") return { from: today, to: today };
  if (preset === "yesterday") {
    const yesterday = addDays(today, -1);
    return { from: yesterday, to: yesterday };
  }
  return periodFromPreset(preset, now);
}
