import { AbandonedTab } from "@/components/sales-panel/AbandonedTab";
import { AffiliatesTab } from "@/components/sales-panel/AffiliatesTab";
import { CommissionsTab } from "@/components/sales-panel/CommissionsTab";
import { CustomersTab } from "@/components/sales-panel/CustomersTab";
import { OrdersTab } from "@/components/sales-panel/OrdersTab";
import { OverviewTab } from "@/components/sales-panel/OverviewTab";
import { ProductsTab } from "@/components/sales-panel/ProductsTab";
import type { PanelFilters, Period } from "@/components/sales-panel/types";
import { ErrorState, Loading, inputClass } from "@/components/sales-panel/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { PERIOD_PRESETS, type PeriodPreset, periodFromPreset, todayInSaoPaulo } from "@shared/salesPanel";
import {
  AlertTriangle,
  BarChart3,
  Coins,
  Package,
  ReceiptText,
  ShoppingCart,
  TrendingUp,
  UserRound,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useLocation } from "wouter";

type TabId = "overview" | "affiliates" | "products" | "orders" | "abandoned" | "customers" | "commissions";

const TABS: { id: TabId; label: string; icon: typeof BarChart3; usesPeriod: boolean }[] = [
  { id: "overview", label: "Visão geral", icon: BarChart3, usesPeriod: true },
  { id: "affiliates", label: "Afiliados", icon: Users, usesPeriod: true },
  { id: "products", label: "Produtos e custos", icon: Package, usesPeriod: true },
  { id: "orders", label: "Pedidos", icon: ReceiptText, usesPeriod: true },
  { id: "abandoned", label: "Carrinhos abandonados", icon: ShoppingCart, usesPeriod: true },
  { id: "customers", label: "Clientes", icon: UserRound, usesPeriod: false },
  { id: "commissions", label: "Comissões a pagar", icon: Coins, usesPeriod: false },
];

function PeriodPicker({
  preset,
  period,
  onPreset,
  onCustom,
}: {
  preset: PeriodPreset | "custom";
  period: Period;
  onPreset: (preset: PeriodPreset) => void;
  onCustom: (period: Period) => void;
}) {
  const today = todayInSaoPaulo();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Período">
        {PERIOD_PRESETS.map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => onPreset(item.id)}
            aria-pressed={preset === item.id}
            className={cn(
              "h-8 rounded-md border px-3 text-xs font-medium transition-colors",
              preset === item.id ? "border-accent bg-accent text-accent-foreground" : "border-border hover:bg-muted"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <input
          type="date"
          className={cn(inputClass, "h-8 text-xs", preset === "custom" && "border-accent")}
          value={period.from}
          max={period.to}
          onChange={event => event.target.value && onCustom({ from: event.target.value, to: period.to })}
          aria-label="Data inicial"
        />
        <span>até</span>
        <input
          type="date"
          className={cn(inputClass, "h-8 text-xs", preset === "custom" && "border-accent")}
          value={period.to}
          min={period.from}
          max={today}
          onChange={event => event.target.value && onCustom({ from: period.from, to: event.target.value })}
          aria-label="Data final"
        />
      </div>
    </div>
  );
}

export default function SalesPanel() {
  const [, setLocation] = useLocation();
  const access = trpc.salesPanel.access.useQuery();
  const allowed = access.data?.allowed === true;
  const status = trpc.salesPanel.status.useQuery(undefined, { enabled: allowed });

  const [tab, setTab] = useState<TabId>("overview");
  const [preset, setPreset] = useState<PeriodPreset | "custom">("30d");
  const [period, setPeriod] = useState<Period>(() => periodFromPreset("30d"));
  const [productId, setProductId] = useState<number | undefined>();

  const products = trpc.salesPanel.products.useQuery({ period }, { enabled: allowed && status.data?.affiliateReady === true });
  const filters = useMemo<PanelFilters>(() => ({ period, brandProductId: productId }), [period, productId]);
  const productOptions = useMemo(
    () =>
      [...(products.data ?? [])].sort(
        (a, b) => a.brandName.localeCompare(b.brandName, "pt-BR") || a.name.localeCompare(b.name, "pt-BR")
      ),
    [products.data]
  );

  if (access.isLoading) return <Loading />;
  if (access.error) return <ErrorState error={access.error} />;
  if (!allowed) {
    return (
      <Card className="mx-auto max-w-md py-16 text-center">
        <TrendingUp className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
        <p className="mb-4 text-muted-foreground">Você não tem acesso ao painel de vendas.</p>
        <Button variant="outline" onClick={() => setLocation("/dashboard")}>
          Voltar
        </Button>
      </Card>
    );
  }

  const current = TABS.find(item => item.id === tab) ?? TABS[0];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
          <TrendingUp className="h-7 w-7 text-accent" />
          Painel de vendas
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Desempenho dos afiliados, lucro da operação, carrinhos abandonados e clientes. Horário de Brasília.
        </p>
      </div>

      {status.data?.message && (
        <Card className="flex items-start gap-3 border-amber-300 dark:border-amber-500/50 p-4 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <p>{status.data.message}</p>
        </Card>
      )}

      {status.isLoading ? (
        <Loading />
      ) : status.error ? (
        <ErrorState error={status.error} />
      ) : !status.data?.affiliateReady ? null : (
        <>
          <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-hide" role="tablist">
            {TABS.map(item => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                    tab === item.id ? "bg-accent text-accent-foreground" : "bg-muted/60 text-muted-foreground hover:bg-muted"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {current.usesPeriod && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <PeriodPicker
                preset={preset}
                period={period}
                onPreset={next => {
                  setPreset(next);
                  setPeriod(periodFromPreset(next));
                }}
                onCustom={next => {
                  if (next.from > next.to) return;
                  setPreset("custom");
                  setPeriod(next);
                }}
              />
              {current.id !== "products" && (
                <select
                  className={cn(inputClass, "h-8 max-w-full text-xs")}
                  value={productId ?? ""}
                  onChange={event => setProductId(event.target.value ? Number(event.target.value) : undefined)}
                  aria-label="Produto"
                >
                  <option value="">Todos os produtos</option>
                  {productOptions.map(product => (
                    <option key={product.id} value={product.id}>
                      {product.brandName} · {product.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {tab === "overview" && <OverviewTab filters={filters} products={products.data ?? []} />}
          {tab === "affiliates" && <AffiliatesTab filters={filters} />}
          {tab === "products" && <ProductsTab filters={{ period }} />}
          {tab === "orders" && <OrdersTab filters={filters} />}
          {tab === "abandoned" && <AbandonedTab filters={filters} />}
          {tab === "customers" && <CustomersTab />}
          {tab === "commissions" && <CommissionsTab />}
        </>
      )}
    </div>
  );
}
