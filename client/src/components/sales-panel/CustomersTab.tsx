import { trpc } from "@/lib/trpc";
import { toCsv } from "@shared/salesPanel";
import { useState } from "react";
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
  inputClass,
  personLabel,
  useDebounced,
  whatsappLink,
} from "./ui";

const LIMIT = 1000;

export function CustomersTab() {
  const [searchInput, setSearchInput] = useState("");
  const search = useDebounced(searchInput.trim());
  const query = trpc.salesPanel.customers.useQuery({ search: search || undefined });
  const customers = query.data ?? [];

  const buyers = customers.filter(customer => customer.paidOrders > 0);
  const repeat = customers.filter(customer => customer.paidOrders > 1);
  const consent = customers.filter(customer => customer.marketingConsent);
  const spent = buyers.reduce((sum, customer) => sum + customer.spentCents, 0);

  function exportCsv() {
    const csv = toCsv(
      [
        "Nome",
        "E-mail",
        "Telefone",
        "Cidade",
        "Pedidos pagos",
        "Total gasto (R$)",
        "Checkouts iniciados",
        "Última compra",
        "Última atividade",
        "Aceita marketing",
        "Afiliado de origem",
        "Cadastrado em",
      ],
      customers.map(customer => [
        customer.name,
        customer.email,
        customer.phone,
        customer.city,
        customer.paidOrders,
        csvMoney(customer.spentCents),
        customer.checkouts,
        csvDate(customer.lastPurchaseAt),
        csvDate(customer.lastActivityAt),
        customer.marketingConsent ? "Sim" : "Não",
        customer.affiliate ? personLabel(customer.affiliate) : "",
        csvDate(customer.createdAt),
      ])
    );
    downloadCsv("clientes.csv", csv);
  }

  return (
    <div className="space-y-6">
      {!search && customers.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Clientes cadastrados" value={formatNumber(customers.length)} detail="Todos que preencheram o checkout" />
          <StatTile label="Compraram" value={formatNumber(buyers.length)} detail={`${formatCents(spent)} no total`} />
          <StatTile label="Compraram mais de uma vez" value={formatNumber(repeat.length)} />
          <StatTile label="Aceitam marketing" value={formatNumber(consent.length)} />
        </div>
      )}

      <div className="space-y-3">
        <SectionTitle title="Lista de clientes">
          <input
            className={`${inputClass} w-64`}
            placeholder="Nome, e-mail ou telefone"
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            aria-label="Buscar clientes"
          />
          <CsvButton onClick={exportCsv} disabled={customers.length === 0} />
        </SectionTitle>

        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <ErrorState error={query.error} />
        ) : customers.length === 0 ? (
          <EmptyState title={search ? `Nenhum cliente encontrado para “${search}”` : "Nenhum cliente ainda"}>
            {!search && "A lista se forma com os dados que o cliente preenche no checkout próprio das landing pages."}
          </EmptyState>
        ) : (
          <>
            <TableShell>
              <thead>
                <tr>
                  <Th>Cliente</Th>
                  <Th>Cidade</Th>
                  <Th align="right">Pedidos pagos</Th>
                  <Th align="right">Total gasto</Th>
                  <Th>Última compra</Th>
                  <Th>Afiliado de origem</Th>
                  <Th>Marketing</Th>
                </tr>
              </thead>
              <tbody>
                {customers.map(customer => (
                  <tr key={customer.id} className="hover:bg-muted/40">
                    <Td>
                      <p className="font-medium">{customer.name ?? "Sem nome"}</p>
                      {customer.email && <p className="text-xs text-muted-foreground">{customer.email}</p>}
                      {customer.phone && (
                        <a
                          className="text-xs text-accent underline-offset-2 hover:underline"
                          href={whatsappLink(customer.phone)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {customer.phone}
                        </a>
                      )}
                    </Td>
                    <Td>{customer.city ?? "—"}</Td>
                    <Td align="right">
                      {formatNumber(customer.paidOrders)}
                      {customer.checkouts > customer.paidOrders && (
                        <p className="text-xs text-muted-foreground">
                          {formatNumber(customer.checkouts - customer.paidOrders)} sem pagar
                        </p>
                      )}
                    </Td>
                    <Td align="right">{formatCents(customer.spentCents)}</Td>
                    <Td className="whitespace-nowrap">{formatDate(customer.lastPurchaseAt)}</Td>
                    <Td>{customer.affiliate ? personLabel(customer.affiliate) : <span className="text-muted-foreground">Direto</span>}</Td>
                    <Td className={customer.marketingConsent ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}>
                      {customer.marketingConsent ? "Aceita" : "Não aceita"}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
            <p className="text-xs text-muted-foreground">
              {customers.length >= LIMIT
                ? `Mostrando os ${formatNumber(LIMIT)} clientes com atividade mais recente. Use a busca para achar os demais.`
                : "A lista inclui todos os clientes, sem depender do período escolhido no topo."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
