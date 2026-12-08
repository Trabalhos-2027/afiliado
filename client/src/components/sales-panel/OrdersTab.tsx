import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toCsv } from "@shared/salesPanel";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import type { OrderRow, PanelFilters } from "./types";
import {
  CsvButton,
  EmptyState,
  ErrorState,
  Loading,
  ORDER_STATUS,
  SectionTitle,
  StatusBadge,
  TableShell,
  Td,
  Th,
  csvDate,
  csvMoney,
  downloadCsv,
  formatCents,
  formatDateTime,
  formatNumber,
  inputClass,
  personLabel,
  useDebounced,
  whatsappLink,
} from "./ui";

type Status = "pending" | "paid" | "canceled" | "refunded";

const LIMIT = 500;
const PAGE = 50;

function address(order: OrderRow) {
  const s = order.shipping;
  if (!s) return null;
  const street = [s.street, s.number].filter(Boolean).join(", ");
  const line1 = [street, s.complement].filter(Boolean).join(" – ");
  const line2 = [s.district, [s.city, s.state].filter(Boolean).join("/")].filter(Boolean).join(" · ");
  return [line1, line2, `CEP ${s.cep}`].filter(Boolean);
}

function OrderDetails({ order }: { order: OrderRow }) {
  const lines = address(order);
  return (
    <div className="grid gap-4 bg-muted/30 px-3 py-3 text-sm sm:grid-cols-3">
      <div>
        <p className="text-xs font-medium text-muted-foreground">Cliente</p>
        {order.customer ? (
          <>
            <p>{order.customer.name ?? "Sem nome"}</p>
            {order.customer.email && <p className="text-muted-foreground">{order.customer.email}</p>}
            {order.customer.phone && (
              <a
                className="text-accent underline-offset-2 hover:underline"
                href={whatsappLink(order.customer.phone)}
                target="_blank"
                rel="noreferrer"
              >
                {order.customer.phone} (WhatsApp)
              </a>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">Pedido feito antes do checkout próprio; sem dados do cliente.</p>
        )}
      </div>
      <div>
        <p className="text-xs font-medium text-muted-foreground">Entrega</p>
        {lines ? lines.map(line => <p key={line}>{line}</p>) : <p className="text-muted-foreground">—</p>}
      </div>
      <div>
        <p className="text-xs font-medium text-muted-foreground">Pedido</p>
        <p className="font-mono text-xs">{order.orderNsu}</p>
        {order.offerLabel && (
          <p>
            Oferta: {order.offerLabel}
            {order.quantity ? ` · ${order.quantity} un.` : ""}
          </p>
        )}
        <p>Criado em {formatDateTime(order.createdAt)}</p>
        {order.paidAt && <p>Pago em {formatDateTime(order.paidAt)}</p>}
        {order.captureMethod && <p>Pagamento: {order.captureMethod}</p>}
      </div>
    </div>
  );
}

export function OrdersTab({ filters }: { filters: PanelFilters }) {
  const [status, setStatus] = useState<Status | "">("");
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput.trim());
  const [open, setOpen] = useState<number | null>(null);
  const [shown, setShown] = useState(PAGE);
  useEffect(() => setShown(PAGE), [filters, status, search]);
  const query = trpc.salesPanel.orders.useQuery({
    period: filters.period,
    brandProductId: filters.brandProductId,
    status: status || undefined,
    search: search || undefined,
  });

  const orders = query.data ?? [];

  function exportCsv() {
    const csv = toCsv(
      [
        "Pedido",
        "Criado em",
        "Pago em",
        "Status",
        "Marca",
        "Produto",
        "Oferta",
        "Quantidade",
        "Valor (R$)",
        "Comissões (R$)",
        "Custos (R$)",
        "Lucro (R$)",
        "Afiliado",
        "Cupom",
        "Cliente",
        "E-mail",
        "Telefone",
        "CEP",
        "Endereço",
        "Bairro",
        "Cidade",
        "UF",
      ],
      orders.map(order => [
        order.orderNsu,
        csvDate(order.createdAt),
        csvDate(order.paidAt),
        ORDER_STATUS[order.status]?.label ?? order.status,
        order.brandName,
        order.productName,
        order.offerLabel,
        order.quantity,
        csvMoney(order.amountCents),
        csvMoney(order.commissionCents),
        csvMoney(order.costCents),
        order.status === "paid" ? csvMoney(order.amountCents - order.commissionCents - order.costCents) : "",
        order.affiliate ? personLabel(order.affiliate) : "",
        order.couponCode,
        order.customer?.name,
        order.customer?.email,
        order.customer?.phone,
        order.shipping?.cep,
        order.shipping ? [order.shipping.street, order.shipping.number, order.shipping.complement].filter(Boolean).join(", ") : "",
        order.shipping?.district,
        order.shipping?.city,
        order.shipping?.state,
      ])
    );
    downloadCsv(`pedidos-${filters.period.from}-a-${filters.period.to}.csv`, csv);
  }

  return (
    <div className="space-y-3">
      <SectionTitle title="Pedidos">
        <input
          className={`${inputClass} w-64`}
          placeholder="Pedido, cliente, afiliado ou cupom"
          value={searchInput}
          onChange={event => setSearchInput(event.target.value)}
          aria-label="Buscar pedidos"
        />
        <select
          className={inputClass}
          value={status}
          onChange={event => setStatus(event.target.value as Status | "")}
          aria-label="Status do pedido"
        >
          <option value="">Todos os status</option>
          {Object.entries(ORDER_STATUS).map(([key, info]) => (
            <option key={key} value={key}>
              {info.label}
            </option>
          ))}
        </select>
        <CsvButton onClick={exportCsv} disabled={orders.length === 0} />
      </SectionTitle>

      {query.isLoading ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} />
      ) : orders.length === 0 ? (
        <EmptyState title="Nenhum pedido encontrado">Troque o período, o status ou a busca.</EmptyState>
      ) : (
        <>
          <TableShell>
            <thead>
              <tr>
                <Th />
                <Th>Data</Th>
                <Th>Produto</Th>
                <Th>Cliente</Th>
                <Th>Afiliado</Th>
                <Th>Status</Th>
                <Th align="right">Valor</Th>
                <Th align="right">Comissões</Th>
                <Th align="right">Custos</Th>
                <Th align="right">Lucro</Th>
              </tr>
            </thead>
            <tbody>
              {orders.slice(0, shown).map(order => {
                const expanded = open === order.id;
                const profit = order.amountCents - order.commissionCents - order.costCents;
                return (
                  <Fragment key={order.id}>
                    <tr
                      className="cursor-pointer hover:bg-muted/40"
                      onClick={() => setOpen(expanded ? null : order.id)}
                      aria-expanded={expanded}
                    >
                      <Td className="w-6 text-muted-foreground">
                        {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </Td>
                      <Td className="whitespace-nowrap">{formatDateTime(order.paidAt ?? order.createdAt)}</Td>
                      <Td>
                        <p className="font-medium">{order.productName}</p>
                        <p className="text-xs text-muted-foreground">{order.brandName}</p>
                      </Td>
                      <Td>
                        {order.customer ? (
                          <>
                            <p>{order.customer.name ?? "Sem nome"}</p>
                            {order.shipping?.city && (
                              <p className="text-xs text-muted-foreground">
                                {order.shipping.city}/{order.shipping.state}
                              </p>
                            )}
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </Td>
                      <Td>
                        {order.affiliate ? personLabel(order.affiliate) : <span className="text-muted-foreground">Venda direta</span>}
                        {order.couponCode && <p className="font-mono text-xs text-muted-foreground">{order.couponCode}</p>}
                      </Td>
                      <Td>
                        <StatusBadge status={order.status} />
                      </Td>
                      <Td align="right">{formatCents(order.amountCents)}</Td>
                      <Td align="right">{formatCents(order.commissionCents)}</Td>
                      <Td align="right">{formatCents(order.costCents)}</Td>
                      <Td align="right" className={order.status === "paid" && profit < 0 ? "text-destructive" : undefined}>
                        {order.status === "paid" ? formatCents(profit) : <span className="text-muted-foreground">—</span>}
                      </Td>
                    </tr>
                    {expanded && (
                      <tr>
                        <td colSpan={10} className="border-b border-border p-0">
                          <OrderDetails order={order} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </TableShell>
          {orders.length > shown && (
            <Button type="button" variant="outline" size="sm" onClick={() => setShown(value => value + PAGE)}>
              {orders.length - shown <= PAGE
                ? `Mostrar os ${formatNumber(orders.length - shown)} restantes`
                : `Mostrar mais ${formatNumber(PAGE)} (faltam ${formatNumber(orders.length - shown)})`}
            </Button>
          )}
          <p className="text-xs text-muted-foreground">
            {orders.length >= LIMIT
              ? `Mostrando os ${formatNumber(LIMIT)} pedidos mais recentes. Use a busca ou um período menor para ver os demais.`
              : `${formatNumber(orders.length)} ${orders.length === 1 ? "pedido" : "pedidos"} criados no período. Clique em um pedido para ver cliente e entrega.`}{" "}
            Lucro aparece só em pedidos pagos.
          </p>
        </>
      )}
    </div>
  );
}
