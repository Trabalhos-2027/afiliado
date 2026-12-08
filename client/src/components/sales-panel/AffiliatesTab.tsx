import { trpc } from "@/lib/trpc";
import { ratePercent, toCsv } from "@shared/salesPanel";
import { useMemo, useState } from "react";
import type { AffiliateRow, PanelFilters } from "./types";
import {
  CsvButton,
  EmptyState,
  ErrorState,
  Loading,
  SectionTitle,
  StatTile,
  TableShell,
  Td,
  Th,
  csvDate,
  csvMoney,
  downloadCsv,
  formatCents,
  formatDate,
  formatNumber,
  formatPercent,
  inputClass,
} from "./ui";

const SORTS = {
  revenue: { label: "Faturamento", value: (row: AffiliateRow) => row.revenueCents },
  paid: { label: "Pedidos pagos", value: (row: AffiliateRow) => row.paidOrders },
  commission: { label: "Comissão", value: (row: AffiliateRow) => row.commissionCents },
  clicks: { label: "Cliques", value: (row: AffiliateRow) => row.clicks },
} as const;

type SortKey = keyof typeof SORTS;

export function AffiliatesTab({ filters }: { filters: PanelFilters }) {
  const query = trpc.salesPanel.affiliates.useQuery(filters);
  const [sort, setSort] = useState<SortKey>("revenue");
  const [search, setSearch] = useState("");

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = (query.data ?? []).filter(
      row =>
        !term ||
        row.username?.toLowerCase().includes(term) ||
        row.name?.toLowerCase().includes(term) ||
        row.couponCode?.toLowerCase().includes(term)
    );
    const value = SORTS[sort].value;
    return [...list].sort((a, b) => value(b) - value(a) || b.revenueCents - a.revenueCents);
  }, [query.data, sort, search]);

  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;
  const all = query.data ?? [];
  if (all.length === 0) {
    return (
      <EmptyState title="Nenhum afiliado com link ou venda ainda">
        Os afiliados aparecem aqui assim que criam o primeiro link ou fazem a primeira venda.
      </EmptyState>
    );
  }

  const selling = all.filter(row => row.paidOrders > 0);
  const revenue = all.reduce((sum, row) => sum + row.revenueCents, 0);
  const commission = all.reduce((sum, row) => sum + row.commissionCents, 0);
  const top = selling[0];

  function exportCsv() {
    const csv = toCsv(
      [
        "Usuário",
        "Nome",
        "Cupom",
        "Links",
        "Cliques (total)",
        "Pedidos iniciados",
        "Pedidos pagos",
        "Vendas com cupom",
        "Faturamento (R$)",
        "Comissão (R$)",
        "Última venda",
      ],
      rows.map(row => [
        row.username,
        row.name,
        row.couponCode,
        row.links,
        row.clicks,
        row.startedOrders,
        row.paidOrders,
        row.couponSales,
        csvMoney(row.revenueCents),
        csvMoney(row.commissionCents),
        csvDate(row.lastSaleAt),
      ])
    );
    downloadCsv(`afiliados-${filters.period.from}-a-${filters.period.to}.csv`, csv);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Afiliados que venderam"
          value={formatNumber(selling.length)}
          detail={`de ${formatNumber(all.length)} com link ou pedido`}
        />
        <StatTile label="Faturamento via afiliados" value={formatCents(revenue)} />
        <StatTile label="Comissões no período" value={formatCents(commission)} />
        <StatTile
          label="Quem mais vendeu"
          value={top ? (top.name ?? `@${top.username}`) : "—"}
          detail={top ? `${formatCents(top.revenueCents)} em ${formatNumber(top.paidOrders)} pedidos` : undefined}
        />
      </div>

      <div className="space-y-3">
        <SectionTitle title="Ranking de afiliados">
          <input
            className={`${inputClass} w-48`}
            placeholder="Buscar afiliado ou cupom"
            value={search}
            onChange={event => setSearch(event.target.value)}
            aria-label="Buscar afiliado ou cupom"
          />
          <select
            className={inputClass}
            value={sort}
            onChange={event => setSort(event.target.value as SortKey)}
            aria-label="Ordenar por"
          >
            {Object.entries(SORTS).map(([key, item]) => (
              <option key={key} value={key}>
                Ordenar por {item.label.toLowerCase()}
              </option>
            ))}
          </select>
          <CsvButton onClick={exportCsv} disabled={rows.length === 0} />
        </SectionTitle>
        <TableShell>
          <thead>
            <tr>
              <Th>#</Th>
              <Th>Afiliado</Th>
              <Th>Cupom</Th>
              <Th align="right">Cliques</Th>
              <Th align="right">Iniciados</Th>
              <Th align="right">Pagos</Th>
              <Th align="right">Pagos / iniciados</Th>
              <Th align="right">Faturamento</Th>
              <Th align="right">Comissão</Th>
              <Th>Última venda</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.userId} className="hover:bg-muted/40">
                <Td className="text-muted-foreground">{index + 1}</Td>
                <Td>
                  <p className="font-medium">{row.name ?? "Sem nome"}</p>
                  {row.username && <p className="text-xs text-muted-foreground">@{row.username}</p>}
                </Td>
                <Td>{row.couponCode ? <span className="font-mono text-xs">{row.couponCode}</span> : "—"}</Td>
                <Td align="right">
                  {formatNumber(row.clicks)}
                  <p className="text-xs text-muted-foreground">
                    {row.links} {row.links === 1 ? "link" : "links"}
                  </p>
                </Td>
                <Td align="right">{formatNumber(row.startedOrders)}</Td>
                <Td align="right">
                  {formatNumber(row.paidOrders)}
                  {row.couponSales > 0 && <p className="text-xs text-muted-foreground">{row.couponSales} com cupom</p>}
                </Td>
                <Td align="right">{formatPercent(ratePercent(row.paidOrders, row.startedOrders))}</Td>
                <Td align="right">{formatCents(row.revenueCents)}</Td>
                <Td align="right">{formatCents(row.commissionCents)}</Td>
                <Td className="whitespace-nowrap">{formatDate(row.lastSaleAt)}</Td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <Td colSpan={10} className="py-6 text-center text-muted-foreground">
                  Nenhum afiliado encontrado para “{search}”.
                </Td>
              </tr>
            )}
          </tbody>
        </TableShell>
        <p className="text-xs text-muted-foreground">
          Cliques contam desde a criação de cada link (não dependem do período). Pedidos, faturamento e comissão seguem o período
          escolhido; a última venda é a mais recente de todas.
        </p>
      </div>
    </div>
  );
}
