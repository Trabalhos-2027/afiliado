import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { parseMoneyToCents, toCsv, todayInSaoPaulo } from "@shared/salesPanel";
import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import type { BalanceRow } from "./types";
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
  csvMoney,
  downloadCsv,
  formatCents,
  formatDate,
  formatNumber,
  inputClass,
  personLabel,
} from "./ui";

function PayoutForm({
  balances,
  userId,
  setUserId,
}: {
  balances: BalanceRow[];
  userId: number | null;
  setUserId: (id: number | null) => void;
}) {
  const utils = trpc.useUtils();
  const selected = balances.find(row => row.userId === userId);
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState(todayInSaoPaulo());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const add = trpc.salesPanel.addPayout.useMutation({
    onSuccess: async () => {
      toast.success("Pagamento registrado");
      setAmount("");
      setNote("");
      await Promise.all([utils.salesPanel.commissions.invalidate(), utils.salesPanel.payouts.invalidate()]);
    },
    onError: err => setError(err.message),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!userId) return setError("Escolha quem recebeu.");
    const cents = parseMoneyToCents(amount);
    if (!cents) return setError("Valor inválido. Use, por exemplo, 150,00.");
    if (!paidOn) return setError("Informe a data do pagamento.");
    add.mutate({ userId, amountCents: cents, paidOn, note: note.trim() || undefined });
  }

  return (
    <Card className="p-4">
      <form onSubmit={submit} className="space-y-3">
        <p className="font-medium">Registrar pagamento de comissão</p>
        <p className="text-sm text-muted-foreground">
          Anote aqui o que já foi pago por Pix ou transferência. O painel não envia dinheiro; ele só controla o saldo de cada pessoa.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <select
            className={`${inputClass} sm:col-span-2`}
            value={userId ?? ""}
            onChange={event => setUserId(event.target.value ? Number(event.target.value) : null)}
            aria-label="Quem recebeu"
          >
            <option value="">Quem recebeu…</option>
            {balances.map(row => (
              <option key={row.userId} value={row.userId}>
                {personLabel(row)} · saldo {formatCents(row.balanceCents)}
              </option>
            ))}
          </select>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
            <input
              className={`${inputClass} w-full pl-9 text-right`}
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={event => setAmount(event.target.value)}
              aria-label="Valor pago"
            />
          </div>
          <input
            type="date"
            className={inputClass}
            value={paidOn}
            max={todayInSaoPaulo()}
            onChange={event => setPaidOn(event.target.value)}
            aria-label="Data do pagamento"
          />
        </div>
        <input
          className={`${inputClass} w-full`}
          placeholder="Observação (opcional), ex.: Pix de 05/12"
          value={note}
          maxLength={200}
          onChange={event => setNote(event.target.value)}
          aria-label="Observação"
        />
        {selected && selected.balanceCents > 0 && (
          <button
            type="button"
            className="text-xs text-accent underline-offset-2 hover:underline"
            onClick={() => setAmount((selected.balanceCents / 100).toFixed(2).replace(".", ","))}
          >
            Usar o saldo todo: {formatCents(selected.balanceCents)}
          </button>
        )}
        {error && <p className="text-xs text-destructive">{error}</p>}
        <Button type="submit" size="sm" disabled={add.isPending}>
          {add.isPending ? "Registrando…" : "Registrar pagamento"}
        </Button>
      </form>
    </Card>
  );
}

function PayoutHistory() {
  const utils = trpc.useUtils();
  const query = trpc.salesPanel.payouts.useQuery({});
  const remove = trpc.salesPanel.deletePayout.useMutation({
    onSuccess: async () => {
      toast.success("Pagamento removido");
      await Promise.all([utils.salesPanel.commissions.invalidate(), utils.salesPanel.payouts.invalidate()]);
    },
    onError: err => toast.error(err.message),
  });

  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;
  const payouts = query.data ?? [];

  return (
    <div className="space-y-3">
      <SectionTitle title="Pagamentos registrados" />
      {payouts.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum pagamento registrado ainda.</p>
      ) : (
        <TableShell>
          <thead>
            <tr>
              <Th>Data</Th>
              <Th>Quem recebeu</Th>
              <Th align="right">Valor</Th>
              <Th>Observação</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {payouts.map(payout => (
              <tr key={payout.id}>
                <Td className="whitespace-nowrap">{formatDate(payout.paidOn)}</Td>
                <Td>{personLabel(payout)}</Td>
                <Td align="right">{formatCents(payout.amountCents)}</Td>
                <Td className="text-muted-foreground">{payout.note ?? "—"}</Td>
                <Td align="right">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    disabled={remove.isPending}
                    onClick={() => {
                      if (window.confirm(`Remover o pagamento de ${formatCents(payout.amountCents)} para ${personLabel(payout)}?`)) {
                        remove.mutate({ id: payout.id });
                      }
                    }}
                    aria-label="Remover pagamento"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      )}
    </div>
  );
}

export function CommissionsTab() {
  const query = trpc.salesPanel.commissions.useQuery();
  const [userId, setUserId] = useState<number | null>(null);

  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;
  const balances = query.data ?? [];
  if (balances.length === 0) {
    return <EmptyState title="Nenhuma comissão ainda">As comissões aparecem aqui quando um pedido de afiliado é pago.</EmptyState>;
  }

  const earned = balances.reduce((sum, row) => sum + row.earnedCents, 0);
  const paidOut = balances.reduce((sum, row) => sum + row.paidOutCents, 0);
  const owed = balances.reduce((sum, row) => sum + Math.max(row.balanceCents, 0), 0);
  const toPay = balances.filter(row => row.balanceCents > 0).length;

  function exportCsv() {
    const csv = toCsv(
      ["Usuário", "Nome", "Comissão de afiliado (R$)", "Co-produção (R$)", "Total ganho (R$)", "Já pago (R$)", "Saldo a pagar (R$)", "Último pagamento"],
      balances.map(row => [
        row.username,
        row.name,
        csvMoney(row.affiliateCents),
        csvMoney(row.coproducerCents),
        csvMoney(row.earnedCents),
        csvMoney(row.paidOutCents),
        csvMoney(row.balanceCents),
        row.lastPaidOn ? formatDate(row.lastPaidOn) : "",
      ])
    );
    downloadCsv(`comissoes-${todayInSaoPaulo()}.csv`, csv);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Saldo a pagar" value={formatCents(owed)} detail={`${formatNumber(toPay)} ${toPay === 1 ? "pessoa" : "pessoas"} com saldo`} />
        <StatTile label="Comissões geradas" value={formatCents(earned)} detail="Desde o início, só pedidos pagos" />
        <StatTile label="Já pago" value={formatCents(paidOut)} />
        <StatTile label="Pessoas com comissão" value={formatNumber(balances.length)} />
      </div>

      <div className="space-y-3">
        <SectionTitle title="Saldo de cada afiliado e co-produtor">
          <CsvButton onClick={exportCsv} />
        </SectionTitle>
        <TableShell>
          <thead>
            <tr>
              <Th>Pessoa</Th>
              <Th align="right">Afiliado</Th>
              <Th align="right">Co-produção</Th>
              <Th align="right">Já pago</Th>
              <Th align="right">Saldo a pagar</Th>
              <Th>Último pagamento</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {balances.map(row => (
              <tr key={row.userId} className="hover:bg-muted/40">
                <Td>
                  <p className="font-medium">{row.name ?? "Sem nome"}</p>
                  <p className="text-xs text-muted-foreground">
                    {row.username ? `@${row.username} · ` : ""}
                    {formatNumber(row.paidOrders)} {row.paidOrders === 1 ? "pedido pago" : "pedidos pagos"}
                  </p>
                </Td>
                <Td align="right">{formatCents(row.affiliateCents)}</Td>
                <Td align="right">{formatCents(row.coproducerCents)}</Td>
                <Td align="right">{formatCents(row.paidOutCents)}</Td>
                <Td align="right" className={row.balanceCents < 0 ? "font-semibold text-destructive" : "font-semibold"}>
                  {formatCents(row.balanceCents)}
                </Td>
                <Td className="whitespace-nowrap">{row.lastPaidOn ? formatDate(row.lastPaidOn) : "—"}</Td>
                <Td align="right">
                  {row.balanceCents > 0 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setUserId(row.userId);
                        document.getElementById("registrar-pagamento")?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }}
                    >
                      Pagar
                    </Button>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </TableShell>
        <p className="text-xs text-muted-foreground">
          Saldo negativo significa que foi pago mais do que a pessoa ganhou (por exemplo, depois de um estorno).
        </p>
      </div>

      <div id="registrar-pagamento" className="grid gap-6 lg:grid-cols-2">
        <PayoutForm balances={balances} userId={userId} setUserId={setUserId} />
        <PayoutHistory />
      </div>
    </div>
  );
}
