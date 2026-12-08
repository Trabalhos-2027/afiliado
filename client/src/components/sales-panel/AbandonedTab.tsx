import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { toCsv } from "@shared/salesPanel";
import { Mail, MessageCircle } from "lucide-react";
import type { Abandoned, PanelFilters } from "./types";
import {
  CsvButton,
  EmptyState,
  ErrorState,
  Loading,
  SectionTitle,
  StatTile,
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
  personLabel,
  whatsappLink,
} from "./ui";

type Cart = Abandoned["carts"][number];

function firstName(name: string | null) {
  return name?.trim().split(/\s+/)[0] ?? "";
}

function recoveryText(cart: Cart) {
  const hello = firstName(cart.customerName) ? `Oi, ${firstName(cart.customerName)}!` : "Oi!";
  return `${hello} Vi que você começou a compra de ${cart.productName} e não finalizou. Posso te ajudar com alguma dúvida?`;
}

export function AbandonedTab({ filters }: { filters: PanelFilters }) {
  const query = trpc.salesPanel.abandoned.useQuery(filters);
  const [showAllUnpaid, setShowAllUnpaid] = useState(false);

  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;
  const data = query.data;
  if (!data) return null;

  const { carts, unpaidOrders: unpaid } = data;
  const cartValue = carts.reduce((sum, cart) => sum + cart.amountCents, 0);
  const unpaidValue = unpaid.reduce((sum, order) => sum + order.amountCents, 0);
  const withPhone = carts.filter(cart => cart.customerPhone).length;

  function exportCsv() {
    const csv = toCsv(
      [
        "Última atividade",
        "Cliente",
        "E-mail",
        "Telefone",
        "Aceita marketing",
        "Marca",
        "Produto",
        "Oferta",
        "Quantidade",
        "Valor (R$)",
        "Cupom",
        "Afiliado",
        "Cidade",
        "UF",
      ],
      carts.map(cart => [
        csvDate(cart.updatedAt),
        cart.customerName,
        cart.customerEmail,
        cart.customerPhone,
        cart.marketingConsent ? "Sim" : "Não",
        cart.brandName,
        cart.productName,
        cart.offerLabel,
        cart.quantity,
        csvMoney(cart.amountCents),
        cart.couponCode,
        cart.affiliate ? personLabel(cart.affiliate) : "",
        cart.city,
        cart.state,
      ])
    );
    downloadCsv(`carrinhos-abandonados-${filters.period.from}-a-${filters.period.to}.csv`, csv);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Carrinhos abandonados" value={formatNumber(carts.length)} detail="Com contato do cliente" />
        <StatTile label="Valor parado nos carrinhos" value={formatCents(cartValue)} />
        <StatTile label="Com WhatsApp" value={formatNumber(withPhone)} detail="Dá para chamar com um clique" />
        <StatTile
          label="Pagamentos não concluídos"
          value={formatNumber(unpaid.length)}
          detail={`${formatCents(unpaidValue)} · sem dados do cliente`}
        />
      </div>

      <div className="space-y-3">
        <SectionTitle title="Carrinhos abandonados">
          <CsvButton onClick={exportCsv} disabled={carts.length === 0} />
        </SectionTitle>
        <p className="text-sm text-muted-foreground">
          Clientes que preencheram o checkout próprio e não pagaram há mais de {data.olderThanMinutes} minutos. Respeite quem não
          aceitou receber mensagens de marketing.
        </p>
        {carts.length === 0 ? (
          <EmptyState title="Nenhum carrinho abandonado no período">
            Os carrinhos aparecem aqui quando o checkout próprio das landing pages estiver no ar.
          </EmptyState>
        ) : (
          <TableShell>
            <thead>
              <tr>
                <Th>Última atividade</Th>
                <Th>Cliente</Th>
                <Th>Produto</Th>
                <Th align="right">Valor</Th>
                <Th>Afiliado</Th>
                <Th>Contato</Th>
              </tr>
            </thead>
            <tbody>
              {carts.map(cart => (
                <tr key={cart.id} className="hover:bg-muted/40">
                  <Td className="whitespace-nowrap">{formatDateTime(cart.updatedAt)}</Td>
                  <Td>
                    <p className="font-medium">{cart.customerName ?? "Sem nome"}</p>
                    {cart.customerEmail && <p className="text-xs text-muted-foreground">{cart.customerEmail}</p>}
                    {cart.customerPhone && <p className="text-xs text-muted-foreground">{cart.customerPhone}</p>}
                    {cart.city && (
                      <p className="text-xs text-muted-foreground">
                        {cart.city}/{cart.state}
                      </p>
                    )}
                  </Td>
                  <Td>
                    <p>{cart.productName}</p>
                    <p className="text-xs text-muted-foreground">
                      {[cart.offerLabel, cart.quantity > 1 ? `${cart.quantity} un.` : null, cart.couponCode && `cupom ${cart.couponCode}`]
                        .filter(Boolean)
                        .join(" · ") || cart.brandName}
                    </p>
                    {cart.orderStatus && (
                      <div className="mt-1">
                        <StatusBadge status={cart.orderStatus} />
                      </div>
                    )}
                  </Td>
                  <Td align="right">{formatCents(cart.amountCents)}</Td>
                  <Td>{cart.affiliate ? personLabel(cart.affiliate) : <span className="text-muted-foreground">Direto</span>}</Td>
                  <Td>
                    <div className="flex flex-col items-start gap-1">
                      {cart.customerPhone && (
                        <a
                          href={whatsappLink(cart.customerPhone, recoveryText(cart))}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-accent underline-offset-2 hover:underline"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                        </a>
                      )}
                      {cart.customerEmail && (
                        <a
                          href={`mailto:${cart.customerEmail}?subject=${encodeURIComponent(`Sua compra de ${cart.productName}`)}`}
                          className="inline-flex items-center gap-1 text-accent underline-offset-2 hover:underline"
                        >
                          <Mail className="h-3.5 w-3.5" /> E-mail
                        </a>
                      )}
                      <span className={`text-xs ${cart.marketingConsent ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}`}>
                        {cart.marketingConsent ? "Aceita marketing" : "Não aceitou marketing"}
                      </span>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </div>

      {unpaid.length > 0 && (
        <div className="space-y-3">
          <SectionTitle title="Pagamentos iniciados e não concluídos" />
          <p className="text-sm text-muted-foreground">
            Pedidos que foram para a InfinitePay pelo fluxo atual e seguem pendentes. Esse fluxo não coleta os dados do cliente, então
            não há contato para recuperar.
          </p>
          <TableShell>
            <thead>
              <tr>
                <Th>Criado em</Th>
                <Th>Produto</Th>
                <Th align="right">Valor</Th>
                <Th>Afiliado</Th>
                <Th>Pedido</Th>
              </tr>
            </thead>
            <tbody>
              {(showAllUnpaid ? unpaid : unpaid.slice(0, 10)).map(order => (
                <tr key={order.id}>
                  <Td className="whitespace-nowrap">{formatDateTime(order.createdAt)}</Td>
                  <Td>
                    <p>{order.productName}</p>
                    <p className="text-xs text-muted-foreground">{order.brandName}</p>
                  </Td>
                  <Td align="right">{formatCents(order.amountCents)}</Td>
                  <Td>
                    {order.affiliate ? personLabel(order.affiliate) : <span className="text-muted-foreground">Direto</span>}
                    {order.couponCode && <p className="font-mono text-xs text-muted-foreground">{order.couponCode}</p>}
                  </Td>
                  <Td className="font-mono text-xs">{order.orderNsu}</Td>
                </tr>
              ))}
            </tbody>
          </TableShell>
          {unpaid.length > 10 && !showAllUnpaid && (
            <Button type="button" variant="outline" size="sm" onClick={() => setShowAllUnpaid(true)}>
              Ver todos os {formatNumber(unpaid.length)}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
