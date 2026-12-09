import type { PanelFilters } from "@/components/sales-panel/types";
import { ErrorState, Loading, StatTile, TableShell, formatNumber } from "@/components/sales-panel/ui";
import { trpc } from "@/lib/trpc";
import { FUNNEL_STEPS, checkoutLeaks, sharePercent } from "@shared/storeFunnel";
import { COLOR, ChartCard, type ChartItem } from "./charts";

const FUNNEL_SINCE = "09/12/2026";

function percentText(value: number | null) {
  return value === null ? "—" : `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

/** Barras do funil com o nome em cima: cabe no celular sem cortar o texto. */
function FunnelBars({ items }: { items: ChartItem[] }) {
  const max = Math.max(...items.map(item => item.value)) || 1;
  return (
    <ul className="space-y-3" aria-label="Funil da loja">
      {items.map(item => (
        <li key={item.key} title={`${item.label}: ${item.display}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span>{item.label}</span>
            <span className="shrink-0 text-right font-semibold tabular-nums">{item.display}</span>
          </div>
          <span className="block h-3 rounded-r" style={{ width: `${Math.max(1.5, (item.value / max) * 100)}%`, background: item.color }} />
        </li>
      ))}
    </ul>
  );
}

/** Funil da loja no período: pessoas em cada passo e onde elas param no checkout. */
export function StoreFunnel({ filters }: { filters: PanelFilters }) {
  const summary = trpc.storeFunnel.summary.useQuery(filters, { retry: false });
  const counts = summary.data;

  const items: ChartItem[] = [];
  if (counts) {
    let previous: number | null = null;
    for (const step of FUNNEL_STEPS) {
      const value = counts[step.key];
      if (value === null) continue;
      // quem chega por link direto do produto pula a loja: aí a % passaria de 100 e não diz nada
      const share = previous !== null ? sharePercent(value, previous) : null;
      const unit = step.key === "paid" ? (value === 1 ? " pedido" : " pedidos") : value === 1 ? " pessoa" : " pessoas";
      items.push({
        key: step.key,
        label: step.label,
        value,
        color: COLOR.c1,
        display: `${formatNumber(value)}${unit}${share !== null && share <= 100 ? ` · ${percentText(share)}` : ""}`,
      });
      previous = value;
    }
  }
  const leaks = counts ? checkoutLeaks(counts) : null;
  const empty = items.every(item => item.value === 0);

  return (
    <div className="space-y-4">
      <ChartCard
        title="Funil da loja"
        subtitle={`Pessoas em cada passo no período (a % é sobre o passo de cima). Contagem desde ${FUNNEL_SINCE}.`}
      >
        {summary.error ? (
          <ErrorState error={summary.error} />
        ) : !counts ? (
          <Loading />
        ) : empty ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Ainda sem visitas neste período. A contagem começou em {FUNNEL_SINCE}.
          </p>
        ) : (
          <FunnelBars items={items} />
        )}
        <ul className="mt-4 space-y-1 text-xs text-muted-foreground">
          {FUNNEL_STEPS.map(step => (
            <li key={step.key}>
              <span className="font-medium text-foreground">{step.label}:</span> {step.hint}.
            </li>
          ))}
          <li>Pessoas = navegadores diferentes, sem nome nem contato. Quem entra direto na landing por anúncio aparece a partir do checkout.</li>
        </ul>
      </ChartCard>

      {leaks && counts && (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatTile
            label="Clicaram em comprar e não preencheram nada"
            value={formatNumber(leaks.noTyping)}
            detail={`${percentText(sharePercent(leaks.noTyping, counts.checkout_view ?? 0))} de quem chegou ao checkout`}
            tone={leaks.noTyping ? "bad" : "default"}
          />
          <StatTile
            label="Preencheram e não finalizaram"
            value={formatNumber(leaks.noSubmit)}
            detail={`${percentText(sharePercent(leaks.noSubmit, counts.checkout_typing ?? 0))} de quem começou a preencher`}
            tone={leaks.noSubmit ? "bad" : "default"}
          />
          <StatTile
            label="Foram para o pagamento e não pagaram"
            value={formatNumber(leaks.noPayment)}
            detail="Pessoas no pagamento menos pedidos pagos"
            tone={leaks.noPayment ? "bad" : "default"}
          />
        </div>
      )}
    </div>
  );
}

const COLUMNS = [
  { key: "impressions", label: "Viram na loja" },
  { key: "views", label: "Abriram" },
  { key: "checkout", label: "Checkout" },
  { key: "typing", label: "Preencheram" },
  { key: "submit", label: "Pagamento" },
  { key: "paid", label: "Pagos" },
] as const;

/** O funil de cada produto no período. */
export function ProductFunnel({ filters }: { filters: PanelFilters }) {
  const byProduct = trpc.storeFunnel.byProduct.useQuery({ period: filters.period }, { retry: false });
  if (byProduct.error) return <ErrorState error={byProduct.error} />;
  if (!byProduct.data) return <Loading />;
  const rows = byProduct.data.filter(row => !filters.brandProductId || row.brandProductId === filters.brandProductId);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Pessoas em cada passo, por produto. "Pagos" conta pedidos. Contagem desde {FUNNEL_SINCE}.
      </p>
      {!rows.length ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Nenhum movimento neste período.</p>
      ) : (
        <TableShell>
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th className="px-3 py-2 font-medium">Produto</th>
              {COLUMNS.map(column => (
                <th key={column.key} className="whitespace-nowrap px-3 py-2 text-right font-medium">
                  {column.label}
                </th>
              ))}
              <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Abriram → pagou</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.brandProductId} className="border-b last:border-0">
                <td className="min-w-44 px-3 py-2">
                  <p className="font-medium">{row.name}</p>
                  <p className="text-xs text-muted-foreground">{row.brandName}</p>
                </td>
                {COLUMNS.map(column => (
                  <td key={column.key} className="px-3 py-2 text-right tabular-nums">
                    {formatNumber(row[column.key])}
                  </td>
                ))}
                <td className="px-3 py-2 text-right tabular-nums">{percentText(sharePercent(row.paid, row.views))}</td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      )}
    </div>
  );
}
