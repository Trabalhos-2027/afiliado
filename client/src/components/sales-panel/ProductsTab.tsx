import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import {
  type CostKind,
  costPerSaleCents,
  describeCost,
  formatBps,
  marginPercent,
  parseMoneyToCents,
  parsePercentToBps,
  profitCents,
} from "@shared/salesPanel";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { Fragment, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import type { PanelFilters, ProductRow } from "./types";
import {
  EmptyState,
  ErrorState,
  Loading,
  SectionTitle,
  TableShell,
  Td,
  Th,
  formatCents,
  formatNumber,
  formatPercent,
  inputClass,
} from "./ui";

type Cost = ProductRow["costs"][number];

const KIND_LABEL: Record<CostKind, string> = {
  fixed: "R$ por venda",
  percent: "% do valor da venda",
};

const COST_IDEAS = "Ex.: produção, embalagem, frete, taxa da InfinitePay, imposto, anúncios";

function centsToInput(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

function bpsToInput(bps: number) {
  return (bps / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

function CostForm({
  productId,
  cost,
  onDone,
}: {
  productId: number;
  cost?: Cost;
  onDone: () => void;
}) {
  const utils = trpc.useUtils();
  const [name, setName] = useState(cost?.name ?? "");
  const [kind, setKind] = useState<CostKind>((cost?.kind as CostKind | undefined) ?? "fixed");
  const [value, setValue] = useState(
    cost ? (cost.kind === "percent" ? bpsToInput(cost.percentBps) : centsToInput(cost.amountCents)) : ""
  );
  const [error, setError] = useState<string | null>(null);
  const save = trpc.salesPanel.saveCost.useMutation({
    onSuccess: async () => {
      toast.success(cost ? "Custo atualizado" : "Custo adicionado");
      await Promise.all([utils.salesPanel.products.invalidate(), utils.salesPanel.overview.invalidate(), utils.salesPanel.orders.invalidate()]);
      onDone();
    },
    onError: err => setError(err.message),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Dê um nome ao custo.");
    const amountCents = kind === "fixed" ? parseMoneyToCents(value) : 0;
    const percentBps = kind === "percent" ? parsePercentToBps(value) : 0;
    if (kind === "fixed" && amountCents === null) return setError("Valor inválido. Use, por exemplo, 12,50.");
    if (kind === "percent" && percentBps === null) return setError("Percentual inválido. Use um número de 0 a 100, como 4,99.");
    save.mutate({
      id: cost?.id,
      brandProductId: productId,
      name: name.trim(),
      kind,
      amountCents: amountCents ?? 0,
      percentBps: percentBps ?? 0,
    });
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-md border border-dashed border-border p-3">
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_8rem]">
        <input
          className={inputClass}
          placeholder="Nome do custo"
          value={name}
          maxLength={120}
          onChange={event => setName(event.target.value)}
          aria-label="Nome do custo"
          autoFocus
        />
        <select
          className={inputClass}
          value={kind}
          onChange={event => setKind(event.target.value as CostKind)}
          aria-label="Tipo do custo"
        >
          <option value="fixed">{KIND_LABEL.fixed}</option>
          <option value="percent">{KIND_LABEL.percent}</option>
        </select>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
            {kind === "fixed" ? "R$" : "%"}
          </span>
          <input
            className={`${inputClass} w-full pl-9 text-right`}
            inputMode="decimal"
            placeholder={kind === "fixed" ? "0,00" : "0"}
            value={value}
            onChange={event => setValue(event.target.value)}
            aria-label={kind === "fixed" ? "Valor em reais por venda" : "Percentual da venda"}
          />
        </div>
      </div>
      {!cost && <p className="text-xs text-muted-foreground">{COST_IDEAS}.</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={save.isPending}>
          {save.isPending ? "Salvando…" : cost ? "Salvar custo" : "Adicionar custo"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function CostList({ product }: { product: ProductRow }) {
  const utils = trpc.useUtils();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const remove = trpc.salesPanel.deleteCost.useMutation({
    onSuccess: async () => {
      toast.success("Custo removido");
      await Promise.all([utils.salesPanel.products.invalidate(), utils.salesPanel.overview.invalidate(), utils.salesPanel.orders.invalidate()]);
    },
    onError: err => toast.error(err.message),
  });
  const price = product.priceCents;

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Custos por venda</p>
      {product.costs.length === 0 && editing !== "new" && (
        <p className="text-sm text-muted-foreground">Nenhum custo cadastrado. O lucro deste produto conta custo zero.</p>
      )}
      {product.costs.length > 0 && (
        <ul className="divide-y divide-border rounded-md border border-border">
          {product.costs.map(cost =>
            editing === cost.id ? (
              <li key={cost.id} className="p-2">
                <CostForm productId={product.id} cost={cost} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={cost.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{cost.name}</p>
                  <p className="text-xs text-muted-foreground">{describeCost(cost as Parameters<typeof describeCost>[0])}</p>
                </div>
                <p className="tabular-nums">
                  {price !== null
                    ? formatCents(costPerSaleCents([cost as Parameters<typeof costPerSaleCents>[0][number]], price))
                    : cost.kind === "percent"
                      ? formatBps(cost.percentBps)
                      : formatCents(cost.amountCents)}
                </p>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => setEditing(cost.id)}
                    aria-label={`Editar ${cost.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    disabled={remove.isPending}
                    onClick={() => {
                      if (window.confirm(`Remover o custo "${cost.name}" de ${product.name}?`)) remove.mutate({ id: cost.id });
                    }}
                    aria-label={`Remover ${cost.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </li>
            )
          )}
        </ul>
      )}
      {editing === "new" ? (
        <CostForm productId={product.id} onDone={() => setEditing(null)} />
      ) : (
        <Button type="button" size="sm" variant="outline" onClick={() => setEditing("new")}>
          <Plus className="h-3.5 w-3.5" /> Adicionar custo
        </Button>
      )}
    </div>
  );
}

function Line({ label, value, strong, negative }: { label: string; value: string; strong?: boolean; negative?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 py-1 text-sm ${strong ? "border-t border-border pt-2 font-semibold" : ""}`}>
      <span className={strong ? undefined : "text-muted-foreground"}>{label}</span>
      <span className={`tabular-nums ${negative ? "text-destructive" : ""}`}>{value}</span>
    </div>
  );
}

function economics(product: ProductRow) {
  const price = product.priceCents;
  const costs = product.costs as Parameters<typeof costPerSaleCents>[0];
  const unitCost = price !== null ? costPerSaleCents(costs, price) : null;
  const commission = product.affiliateCommissionCents ?? 0;
  const direct = price !== null && unitCost !== null ? price - product.coproducerCents - unitCost : null;
  const viaAffiliate = direct !== null ? direct - commission : null;
  const periodProfit = profitCents({
    revenueCents: product.revenueCents,
    commissionCents: product.commissionCents,
    costCents: product.costCents,
  });
  return { price, unitCost, commission, direct, viaAffiliate, periodProfit };
}

function ProductDetails({ product }: { product: ProductRow }) {
  const { price, unitCost, commission, direct, viaAffiliate, periodProfit } = economics(product);
  return (
    <div className="grid gap-6 bg-muted/30 px-3 py-4 lg:grid-cols-3">
      <div>
        <p className="mb-1 text-sm font-medium">Lucro por venda</p>
        {price === null ? (
          <p className="text-sm text-muted-foreground">
            Este produto não tem preço no programa de afiliados, então o lucro por venda não é calculado aqui.
          </p>
        ) : (
          <>
            <Line label="Preço de venda" value={formatCents(price)} />
            <Line label="− Comissão do afiliado" value={formatCents(commission)} />
            {product.coproducerCents > 0 && <Line label="− Co-produção" value={formatCents(product.coproducerCents)} />}
            <Line label="− Custos cadastrados" value={formatCents(unitCost)} />
            <Line
              label="= Venda por afiliado"
              value={`${formatCents(viaAffiliate)} (${formatPercent(marginPercent(viaAffiliate ?? 0, price))})`}
              strong
              negative={(viaAffiliate ?? 0) < 0}
            />
            <Line
              label="Venda direta (sem afiliado)"
              value={`${formatCents(direct)} (${formatPercent(marginPercent(direct ?? 0, price))})`}
              negative={(direct ?? 0) < 0}
            />
          </>
        )}
      </div>

      <div>
        <p className="mb-1 text-sm font-medium">No período escolhido</p>
        <Line label="Pedidos pagos" value={formatNumber(product.paidOrders)} />
        <Line label="Faturamento" value={formatCents(product.revenueCents)} />
        <Line label="− Comissões e co-produção" value={formatCents(product.commissionCents)} />
        <Line label="− Custos" value={formatCents(product.costCents)} />
        <Line
          label="= Lucro"
          value={`${formatCents(periodProfit)} (${formatPercent(marginPercent(periodProfit, product.revenueCents))})`}
          strong
          negative={periodProfit < 0}
        />
      </div>

      <CostList product={product} />
    </div>
  );
}

const STATUS_LABEL: Record<string, string> = { draft: "Rascunho", archived: "Arquivado" };

export function ProductsTab({ filters }: { filters: PanelFilters }) {
  const query = trpc.salesPanel.products.useQuery({ period: filters.period });
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const products = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (query.data ?? []).filter(
      product => !term || product.name.toLowerCase().includes(term) || product.brandName.toLowerCase().includes(term)
    );
  }, [query.data, search]);

  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;
  if ((query.data ?? []).length === 0) return <EmptyState title="Nenhum produto cadastrado" />;

  const withoutCosts = (query.data ?? []).filter(product => product.status === "published" && product.costs.length === 0).length;

  return (
    <div className="space-y-4">
      <Card className="p-4 text-sm">
        <p className="font-medium">Custos de cada produto</p>
        <p className="mt-1 text-muted-foreground">
          Clique em um produto para cadastrar os custos dele, cada um com nome e valor: um valor fixo em reais por venda (produção,
          embalagem, frete) ou um percentual do valor da venda (taxa da InfinitePay, imposto). O painel desconta esses custos de cada
          pedido pago, junto com as comissões, para chegar ao lucro da operação.
        </p>
        {withoutCosts > 0 && (
          <p className="mt-2 text-muted-foreground">
            {withoutCosts === 1 ? "1 produto publicado ainda está" : `${withoutCosts} produtos publicados ainda estão`} sem custo
            cadastrado.
          </p>
        )}
      </Card>

      <SectionTitle title="Produtos">
        <input
          className={`${inputClass} w-64`}
          placeholder="Buscar produto ou marca"
          value={search}
          onChange={event => setSearch(event.target.value)}
          aria-label="Buscar produto ou marca"
        />
      </SectionTitle>

      {products.length === 0 ? (
        <EmptyState title={`Nenhum produto encontrado para “${search}”`} />
      ) : (
        <TableShell>
          <thead>
            <tr>
              <Th />
              <Th>Produto</Th>
              <Th align="right">Preço</Th>
              <Th align="right">Custos por venda</Th>
              <Th align="right">Lucro por venda</Th>
              <Th align="right">Pedidos pagos</Th>
              <Th align="right">Lucro no período</Th>
            </tr>
          </thead>
          <tbody>
            {products.map(product => {
              const expanded = open === product.id;
              const { price, unitCost, viaAffiliate, periodProfit } = economics(product);
              return (
                <Fragment key={product.id}>
                  <tr
                    className={cn("cursor-pointer hover:bg-muted/40", expanded && "bg-muted/40")}
                    onClick={() => setOpen(expanded ? null : product.id)}
                    aria-expanded={expanded}
                  >
                    <Td className="w-6 text-muted-foreground">
                      {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </Td>
                    <Td>
                      <p className="font-medium">{product.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {product.brandName}
                        {STATUS_LABEL[product.status] ? ` · ${STATUS_LABEL[product.status]}` : ""}
                      </p>
                    </Td>
                    <Td align="right">{price === null ? <span className="text-muted-foreground">—</span> : formatCents(price)}</Td>
                    <Td align="right">
                      {product.costs.length === 0 ? (
                        <span className="text-muted-foreground">sem custo</span>
                      ) : (
                        <>
                          {unitCost === null ? "—" : formatCents(unitCost)}
                          <p className="text-xs text-muted-foreground">
                            {product.costs.length} {product.costs.length === 1 ? "item" : "itens"}
                          </p>
                        </>
                      )}
                    </Td>
                    <Td align="right" className={(viaAffiliate ?? 0) < 0 ? "text-destructive" : undefined}>
                      {viaAffiliate === null ? <span className="text-muted-foreground">—</span> : formatCents(viaAffiliate)}
                    </Td>
                    <Td align="right">{formatNumber(product.paidOrders)}</Td>
                    <Td align="right" className={periodProfit < 0 ? "text-destructive" : undefined}>
                      {product.paidOrders ? formatCents(periodProfit) : <span className="text-muted-foreground">—</span>}
                    </Td>
                  </tr>
                  {expanded && (
                    <tr>
                      <td colSpan={7} className="border-b border-border p-0">
                        <ProductDetails product={product} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </TableShell>
      )}
      <p className="text-xs text-muted-foreground">
        Lucro por venda considera uma venda feita por afiliado, no preço cheio. Abra o produto para ver também a venda direta.
      </p>
    </div>
  );
}
