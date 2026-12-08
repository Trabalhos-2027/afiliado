import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { addDays, daysBetween, marginPercent, periodFromPreset, profitCents, ratePercent } from "@shared/salesPanel";
import { AlertTriangle } from "lucide-react";
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Overview, PanelFilters, ProductRow } from "./types";
import {
  EmptyState,
  ErrorState,
  Loading,
  SectionTitle,
  StatTile,
  TableShell,
  Td,
  Th,
  formatCents,
  formatNumber,
  formatPercent,
} from "./ui";

type Bucket = {
  key: string;
  label: string;
  orders: number;
  revenueCents: number;
  commissionCents: number;
  costCents: number;
  profitCents: number;
  /** O período escolhido cobre só parte desta semana ou deste mês. */
  partial: boolean;
};

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function mondayOf(day: string) {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return addDays(day, weekday === 0 ? -6 : 1 - weekday);
}

/** Dia a dia até 62 dias, semana a semana até ~1 ano, depois mês a mês. */
function buildBuckets(daily: Overview["daily"], from: string, to: string): { unit: string; buckets: Bucket[] } {
  const days = daysBetween(from, to);
  const unit = days.length <= 62 ? "dia" : days.length <= 400 ? "semana" : "mês";
  const keyOf = (day: string) => (unit === "dia" ? day : unit === "semana" ? mondayOf(day) : day.slice(0, 7));
  const labelOf = (key: string) => {
    if (unit === "mês") return `${MONTHS[Number(key.slice(5, 7)) - 1]}/${key.slice(2, 4)}`;
    const text = `${key.slice(8, 10)}/${key.slice(5, 7)}`;
    return unit === "semana" ? `sem. ${text}` : text;
  };
  const daysIn = new Map<string, number>();
  for (const day of days) daysIn.set(keyOf(day), (daysIn.get(keyOf(day)) ?? 0) + 1);
  const fullLength = (key: string) => {
    if (unit === "dia") return 1;
    if (unit === "semana") return 7;
    const [year, month] = key.split("-").map(Number);
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  };
  const map = new Map<string, Bucket>();
  for (const [key, count] of daysIn) {
    map.set(key, {
      key,
      label: labelOf(key),
      orders: 0,
      revenueCents: 0,
      commissionCents: 0,
      costCents: 0,
      profitCents: 0,
      partial: count < fullLength(key),
    });
  }
  for (const item of daily) {
    const bucket = map.get(keyOf(item.day));
    if (!bucket) continue;
    bucket.orders += item.orders;
    bucket.revenueCents += item.revenueCents;
    bucket.commissionCents += item.commissionCents;
    bucket.costCents += item.costCents;
  }
  const buckets = Array.from(map.values()).map(bucket => ({
    ...bucket,
    profitCents: profitCents({
      revenueCents: bucket.revenueCents,
      commissionCents: bucket.commissionCents,
      costCents: bucket.costCents,
    }),
  }));
  // "Tudo" começa em 2020: corta o trecho inicial sem nenhuma venda.
  if (from !== periodFromPreset("all").from) return { unit, buckets };
  const first = buckets.findIndex(bucket => bucket.orders > 0);
  return { unit, buckets: first > 0 ? buckets.slice(first) : buckets };
}

function compactReais(value: number) {
  const reais = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (reais >= 1_000_000) return `${sign}R$ ${(reais / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (reais >= 1_000) return `${sign}R$ ${(reais / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return `${sign}R$ ${reais.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: Bucket }[] }) {
  const bucket = payload?.[0]?.payload;
  if (!active || !bucket) return null;
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">
        {bucket.label}
        {bucket.partial && <span className="font-normal text-muted-foreground"> · período incompleto</span>}
      </p>
      <p className="flex items-center gap-2">
        <span className="inline-block h-0.5 w-3 rounded bg-[var(--sp-series-1)]" />
        Faturamento: <span className="tabular-nums">{formatCents(bucket.revenueCents)}</span>
      </p>
      <p className="flex items-center gap-2">
        <span className="inline-block h-0.5 w-3 rounded bg-[var(--sp-series-2)]" />
        Lucro: <span className="tabular-nums">{formatCents(bucket.profitCents)}</span>
      </p>
      <p className="mt-1 text-muted-foreground">{formatNumber(bucket.orders)} pedidos pagos</p>
    </div>
  );
}

function RevenueChart({ unit, buckets }: { unit: string; buckets: Bucket[] }) {
  const [showTable, setShowTable] = useState(false);
  const data = buckets.map(bucket => ({ ...bucket, revenue: bucket.revenueCents / 100, profit: bucket.profitCents / 100 }));
  const hasNegative = buckets.some(bucket => bucket.profitCents < 0);
  return (
    <Card className="p-4 [--sp-series-1:#257de0] [--sp-series-2:#f47230] dark:[--sp-series-1:#338ced] dark:[--sp-series-2:#e76624]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">Faturamento e lucro por {unit}</p>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 rounded bg-[var(--sp-series-1)]" /> Faturamento
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 rounded bg-[var(--sp-series-2)]" /> Lucro
          </span>
          <button type="button" className="underline-offset-2 hover:underline" onClick={() => setShowTable(value => !value)}>
            {showTable ? "Ver gráfico" : "Ver em tabela"}
          </button>
        </div>
      </div>
      {showTable ? (
        <div className="max-h-80 overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <Th>Período</Th>
                <Th align="right">Pedidos</Th>
                <Th align="right">Faturamento</Th>
                <Th align="right">Comissões</Th>
                <Th align="right">Custos</Th>
                <Th align="right">Lucro</Th>
              </tr>
            </thead>
            <tbody>
              {buckets.map(bucket => (
                <tr key={bucket.key}>
                  <Td>
                    {bucket.label}
                    {bucket.partial && <span className="text-muted-foreground"> (parcial)</span>}
                  </Td>
                  <Td align="right">{formatNumber(bucket.orders)}</Td>
                  <Td align="right">{formatCents(bucket.revenueCents)}</Td>
                  <Td align="right">{formatCents(bucket.commissionCents)}</Td>
                  <Td align="right">{formatCents(bucket.costCents)}</Td>
                  <Td align="right">{formatCents(bucket.profitCents)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="h-64" aria-label={`Faturamento e lucro por ${unit}`} role="img">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                tickLine={false}
                axisLine={{ stroke: "var(--border)" }}
                minTickGap={24}
              />
              <YAxis
                tickFormatter={compactReais}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                tickLine={false}
                axisLine={false}
                width={72}
              />
              {hasNegative && <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeDasharray="3 3" />}
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }} />
              <Line
                type="linear"
                dataKey="revenue"
                name="Faturamento"
                stroke="var(--sp-series-1)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
                isAnimationActive={false}
              />
              <Line
                type="linear"
                dataKey="profit"
                name="Lucro"
                stroke="var(--sp-series-2)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      {unit !== "dia" && buckets.some(bucket => bucket.partial) && (
        <p className="mt-2 text-xs text-muted-foreground">
          {unit === "semana" ? "A primeira e a última semana" : "O primeiro e o último mês"} podem cobrir só parte do período, por
          isso aparecem mais baixos.
        </p>
      )}
    </Card>
  );
}

export function OverviewTab({ filters, products }: { filters: PanelFilters; products: ProductRow[] }) {
  const query = trpc.salesPanel.overview.useQuery(filters);
  const chart = useMemo(
    () => (query.data ? buildBuckets(query.data.daily, filters.period.from, filters.period.to) : null),
    [query.data, filters.period.from, filters.period.to]
  );

  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;
  const data = query.data;
  if (!data || !chart) return null;

  const commissionCents = data.affiliateCommissionCents + data.coproducerCommissionCents;
  const profit = profitCents({ revenueCents: data.revenueCents, commissionCents, costCents: data.costCents });
  const margin = marginPercent(profit, data.revenueCents);
  const ticket = data.paidOrders ? Math.round(data.revenueCents / data.paidOrders) : 0;
  const conversion = ratePercent(data.startedPaid, data.startedOrders);
  const soldWithoutCosts = products.filter(
    product => product.paidOrders > 0 && product.costs.length === 0 && (!filters.brandProductId || product.id === filters.brandProductId)
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Faturamento" value={formatCents(data.revenueCents)} detail={`${formatNumber(data.paidOrders)} pedidos pagos`} />
        <StatTile
          label="Lucro da operação"
          value={formatCents(profit)}
          tone={profit < 0 ? "bad" : "default"}
          detail={`Margem de ${formatPercent(margin)}`}
        />
        <StatTile label="Ticket médio" value={formatCents(ticket)} detail="Valor médio por pedido pago" />
        <StatTile
          label="Conversão do checkout"
          value={formatPercent(conversion)}
          detail={`${formatNumber(data.startedPaid)} pagos de ${formatNumber(data.startedOrders)} iniciados`}
        />
        <StatTile
          label="Comissões"
          value={formatCents(commissionCents)}
          detail={`Afiliados ${formatCents(data.affiliateCommissionCents)} · co-produção ${formatCents(data.coproducerCommissionCents)}`}
        />
        <StatTile label="Custos dos produtos" value={formatCents(data.costCents)} detail="Cadastrados em Produtos e custos" />
        <StatTile
          label="Vendas por afiliados"
          value={formatPercent(ratePercent(data.affiliateOrders, data.paidOrders))}
          detail={`${formatNumber(data.affiliateOrders)} de ${formatNumber(data.paidOrders)} pedidos pagos`}
        />
        <StatTile
          label="Cliques nos links"
          value={formatNumber(data.totalClicks)}
          detail={`Total desde o início · ${formatNumber(data.affiliatesWithLinks)} afiliados com link`}
        />
      </div>

      {soldWithoutCosts.length > 0 && (
        <Card className="flex items-start gap-3 border-amber-300 dark:border-amber-500/50 p-4 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <p>
            {soldWithoutCosts.length === 1 ? "Um produto vendido está" : `${soldWithoutCosts.length} produtos vendidos estão`} sem
            custo cadastrado, e o lucro conta custo zero para {soldWithoutCosts.length === 1 ? "ele" : "eles"}:{" "}
            {soldWithoutCosts.map(product => product.name).join(", ")}. Cadastre em Produtos e custos.
          </p>
        </Card>
      )}

      {data.paidOrders === 0 ? (
        <EmptyState title="Nenhuma venda paga neste período">Troque o período ou o produto no topo da página.</EmptyState>
      ) : (
        <RevenueChart unit={chart.unit} buckets={chart.buckets} />
      )}

      <div className="space-y-3">
        <SectionTitle title="Como o lucro é formado" />
        <TableShell className="max-w-xl">
          <tbody>
            <tr>
              <Td>Faturamento (pedidos pagos)</Td>
              <Td align="right">{formatCents(data.revenueCents)}</Td>
            </tr>
            <tr>
              <Td>− Comissões de afiliados</Td>
              <Td align="right">{formatCents(data.affiliateCommissionCents)}</Td>
            </tr>
            <tr>
              <Td>− Co-produção</Td>
              <Td align="right">{formatCents(data.coproducerCommissionCents)}</Td>
            </tr>
            <tr>
              <Td>− Custos dos produtos</Td>
              <Td align="right">{formatCents(data.costCents)}</Td>
            </tr>
            <tr className="font-semibold">
              <Td>= Lucro da operação</Td>
              <Td align="right" className={profit < 0 ? "text-destructive" : undefined}>
                {formatCents(profit)}
              </Td>
            </tr>
          </tbody>
        </TableShell>
        <p className="text-xs text-muted-foreground">
          Pedidos pendentes no período: {formatNumber(data.pendingOrders)} · cancelados ou estornados: {formatNumber(data.lostOrders)}.
          Os custos usam os valores cadastrados hoje, inclusive para vendas antigas.
        </p>
      </div>
    </div>
  );
}
