import { BrandsAdmin } from "@/components/admin/BrandsAdmin";
import { ProgramAdmin } from "@/components/admin/ProgramAdmin";
import { AbandonedTab } from "@/components/sales-panel/AbandonedTab";
import { AffiliatesTab } from "@/components/sales-panel/AffiliatesTab";
import { CommissionsTab } from "@/components/sales-panel/CommissionsTab";
import { CustomersTab } from "@/components/sales-panel/CustomersTab";
import { OrdersTab } from "@/components/sales-panel/OrdersTab";
import { OverviewTab } from "@/components/sales-panel/OverviewTab";
import { ProductsTab } from "@/components/sales-panel/ProductsTab";
import type { PanelFilters, ProductRow } from "@/components/sales-panel/types";
import { ErrorState, Loading, SectionTitle, StatTile, formatCents, formatNumber, personLabel } from "@/components/sales-panel/ui";
import type { useAdminAccess } from "@/hooks/useAdminAccess";
import { trpc } from "@/lib/trpc";
import { CommerceTab, GrowthTab, OnlyView } from "@/pages/Admin";
import {
  FOLLOWER_GOAL,
  FOLLOWER_MID,
  type HubParts,
  checkoutStatusSlices,
  customerSegments,
  moneySplit,
  sumBy,
  topWithOthers,
  unitBreakdown,
} from "@shared/adminHub";
import { useState } from "react";
import { BarList, COLOR, ChartCard, Donut, Legend, StackedRows, SubTabs, compactCents, paint, paintOne } from "./charts";
import { ProductFunnel, StoreFunnel } from "./FunnelSections";

export type SectionProps = {
  parts: HubParts;
  access: ReturnType<typeof useAdminAccess>;
  filters: PanelFilters;
  products: ProductRow[];
};

const productLabel = (product: { brandName: string; name: string }) => `${product.brandName} · ${product.name}`;
const count = (value: number) => formatNumber(value);

function useSubTab<T extends string>(tabs: { id: T; label: string }[]) {
  const [tab, setTab] = useState<T | undefined>(tabs[0]?.id);
  const active = tabs.some(item => item.id === tab) ? tab : tabs[0]?.id;
  return [active, setTab] as const;
}

/* ------------------------------------------------------------------ Visão geral */

export function OverviewSection({ parts, filters, products }: SectionProps) {
  return (
    <div className="space-y-10">
      {parts.sales && <SalesOverview filters={filters} products={products} />}
      {parts.platform && <PlatformSummary />}
    </div>
  );
}

function SalesOverview({ filters, products }: { filters: PanelFilters; products: ProductRow[] }) {
  const overview = trpc.salesPanel.overview.useQuery(filters);
  const data = overview.data;
  const money = data ? moneySplit(data) : null;
  const byProduct = topWithOthers(
    products.map(product => ({ key: String(product.id), label: productLabel(product), value: product.revenueCents })),
    8
  );

  return (
    <div className="space-y-6">
      <OverviewTab filters={filters} products={products} />
      <StoreFunnel filters={filters} />
      {data && money && (
        <div className="grid gap-4 lg:grid-cols-3">
          <ChartCard title="Para onde vai o dinheiro" subtitle="Faturamento pago no período">
            <Donut
              items={paint(money.slices, formatCents, { profit: COLOR.c1, affiliate: COLOR.c2, coproducer: COLOR.c3, cost: COLOR.c4 })}
              centerLabel="Faturamento"
              centerValue={compactCents(data.revenueCents)}
              ariaLabel="Rosca do faturamento: lucro, comissões, co-produção e custos"
            />
            {money.loss && <p className="mt-3 text-xs text-destructive">Prejuízo de {formatCents(-money.profit)} no período.</p>}
          </ChartCard>
          <ChartCard title="Checkouts do período" subtitle="O que aconteceu com quem chegou ao pagamento">
            <Donut
              items={paint(checkoutStatusSlices(data), count, { paid: COLOR.good, pending: COLOR.warn, lost: COLOR.bad, other: COLOR.neutral })}
              centerLabel="Checkouts"
              centerValue={count(data.startedOrders)}
              ariaLabel="Rosca dos checkouts por situação"
            />
          </ChartCard>
          <ChartCard title="Afiliadas × venda direta" subtitle="Pedidos pagos no período">
            <Donut
              items={paint(
                [
                  { key: "affiliate", label: "Via afiliadas", value: data.affiliateOrders },
                  { key: "direct", label: "Venda direta", value: Math.max(0, data.paidOrders - data.affiliateOrders) },
                ].filter(slice => slice.value > 0),
                count
              )}
              centerLabel="Pagos"
              centerValue={count(data.paidOrders)}
              ariaLabel="Rosca dos pedidos pagos por afiliadas e venda direta"
            />
          </ChartCard>
        </div>
      )}
      {!filters.brandProductId && (
        <ChartCard title="Faturamento por produto" subtitle="Pedidos pagos no período">
          <BarList items={paintOne(byProduct, formatCents)} ariaLabel="Faturamento por produto" labelWidth="minmax(100px, 40%)" />
        </ChartCard>
      )}
    </div>
  );
}

function PlatformSummary() {
  const overview = trpc.adminHub.platform.useQuery();
  const p = overview.data?.platform;
  return (
    <div className="space-y-3">
      <SectionTitle title="Comunidade" />
      {overview.isLoading ? (
        <Loading />
      ) : overview.error ? (
        <ErrorState error={overview.error} />
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <StatTile label="Usuários" value={count(p?.users ?? 0)} />
          <StatTile label="Online agora" value={count(p?.onlineUsers ?? 0)} />
          <StatTile label="Novos (7 dias)" value={count(p?.newUsersWeek ?? 0)} />
          <StatTile label="Posts no feed" value={count(p?.posts ?? 0)} />
          <StatTile label="Missões concluídas" value={count(p?.missionsCompleted ?? 0)} />
          <StatTile label="Conquistas" value={count(p?.achievementsUnlocked ?? 0)} />
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Vendas */

export function SalesSection({ parts, filters }: SectionProps) {
  const tabs = [
    ...(parts.sales
      ? [
          { id: "pedidos" as const, label: "Pedidos" },
          { id: "funil" as const, label: "Funil por produto" },
          { id: "carrinhos" as const, label: "Carrinhos abandonados" },
          { id: "clientes" as const, label: "Clientes" },
        ]
      : []),
    ...(parts.shop ? [{ id: "loja" as const, label: "Loja da comunidade" }] : []),
  ];
  const [tab, setTab] = useSubTab(tabs);

  return (
    <div className="space-y-6">
      {parts.sales && <SalesCharts filters={filters} />}
      <SubTabs tabs={tabs} value={tab ?? "pedidos"} onChange={setTab} />
      {tab === "pedidos" && <OrdersTab filters={filters} />}
      {tab === "funil" && <ProductFunnel filters={filters} />}
      {tab === "carrinhos" && <AbandonedTab filters={filters} />}
      {tab === "clientes" && <CustomersTab />}
      {tab === "loja" && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Vendas da loja interna, entre creators da comunidade.</p>
          <CommerceTab />
        </div>
      )}
    </div>
  );
}

function SalesCharts({ filters }: { filters: PanelFilters }) {
  const abandoned = trpc.salesPanel.abandoned.useQuery(filters);
  const customers = trpc.salesPanel.customers.useQuery({ search: undefined });
  const carts = abandoned.data?.carts ?? [];
  const cartValue = carts.reduce((total, cart) => total + cart.amountCents, 0);
  const segments = customerSegments(customers.data ?? []);
  const totalCustomers = customers.data?.length ?? 0;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard
        title="Carrinhos abandonados por produto"
        subtitle={`${count(carts.length)} ${carts.length === 1 ? "carrinho" : "carrinhos"} · ${formatCents(cartValue)} parados no período`}
      >
        {abandoned.isLoading ? (
          <Loading />
        ) : abandoned.error ? (
          <ErrorState error={abandoned.error} />
        ) : (
          <BarList
            items={paintOne(topWithOthers(sumBy(carts, cart => cart.productName), 6), count, COLOR.c2)}
            ariaLabel="Carrinhos abandonados por produto"
          />
        )}
      </ChartCard>
      <ChartCard
        title="Clientes"
        subtitle={totalCustomers >= 1000 ? "Os 1.000 mais recentes que preencheram o checkout" : "Todos que preencheram o checkout"}
      >
        {customers.isLoading ? (
          <Loading />
        ) : customers.error ? (
          <ErrorState error={customers.error} />
        ) : (
          <Donut items={paint(segments, count)} centerLabel="Clientes" centerValue={count(totalCustomers)} ariaLabel="Rosca dos clientes por número de compras" />
        )}
      </ChartCard>
    </div>
  );
}

/* ------------------------------------------------------------------ Afiliadas */

export function AffiliatesSection({ parts, filters }: SectionProps) {
  const tabs = [
    ...(parts.sales
      ? [
          { id: "ranking" as const, label: "Ranking" },
          { id: "comissoes" as const, label: "Comissões a pagar" },
        ]
      : []),
    ...(parts.growth ? [{ id: "crescimento" as const, label: "Crescimento no TikTok" }] : []),
  ];
  const [tab, setTab] = useSubTab(tabs);

  return (
    <div className="space-y-6">
      {parts.sales && <AffiliateCharts filters={filters} />}
      <SubTabs tabs={tabs} value={tab ?? "ranking"} onChange={setTab} />
      {tab === "ranking" && <AffiliatesTab filters={filters} />}
      {tab === "comissoes" && <CommissionsTab />}
      {tab === "crescimento" && (
        <div className="space-y-4">
          <FollowerTiers />
          <GrowthTab />
        </div>
      )}
    </div>
  );
}

function AffiliateCharts({ filters }: { filters: PanelFilters }) {
  const ranking = trpc.salesPanel.affiliates.useQuery(filters);
  const balances = trpc.salesPanel.commissions.useQuery();
  const rows = ranking.data ?? [];
  const top = topWithOthers(
    rows.map(row => ({ key: String(row.userId), label: personLabel(row), value: row.revenueCents })),
    10,
    "Outras"
  );
  const list = balances.data ?? [];
  const earned = list.reduce((total, row) => total + row.earnedCents, 0);
  const paidOut = list.reduce((total, row) => total + row.paidOutCents, 0);
  const owed = list.reduce((total, row) => total + Math.max(0, row.balanceCents), 0);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <ChartCard title="Ranking por faturamento" subtitle="Pedidos pagos no período" className="lg:col-span-2">
        {ranking.isLoading ? (
          <Loading />
        ) : ranking.error ? (
          <ErrorState error={ranking.error} />
        ) : (
          <BarList items={paintOne(top, formatCents)} ariaLabel="Faturamento por afiliada" labelWidth="minmax(100px, 38%)" />
        )}
      </ChartCard>
      <ChartCard title="Comissões" subtitle="Desde o início, só pedidos pagos">
        {balances.isLoading ? (
          <Loading />
        ) : balances.error ? (
          <ErrorState error={balances.error} />
        ) : (
          <Donut
            items={paint(
              [
                { key: "paid", label: "Já pago", value: paidOut },
                { key: "owed", label: "Saldo a pagar", value: owed },
              ].filter(slice => slice.value > 0),
              formatCents
            )}
            centerLabel="Geradas"
            centerValue={compactCents(earned)}
            ariaLabel="Rosca das comissões: já pago e saldo a pagar"
          />
        )}
      </ChartCard>
    </div>
  );
}

function FollowerTiers() {
  const tiers = trpc.adminHub.followerTiers.useQuery();
  const goal = count(FOLLOWER_GOAL);
  const mid = count(FOLLOWER_MID);
  return (
    <ChartCard title="Creators por faixa de seguidores" subtitle={`Meta de ${goal} seguidores no TikTok`}>
      {tiers.isLoading ? (
        <Loading />
      ) : tiers.error ? (
        <ErrorState error={tiers.error} />
      ) : (
        <BarList
          items={[
            { key: "goal", label: `Já bateram ${goal}`, value: tiers.data?.atGoal ?? 0, color: COLOR.ordinal[2] },
            { key: "mid", label: `Entre ${mid} e ${goal}`, value: tiers.data?.mid ?? 0, color: COLOR.ordinal[1] },
            { key: "low", label: `Abaixo de ${mid}`, value: tiers.data?.low ?? 0, color: COLOR.ordinal[0] },
          ].map(item => ({ ...item, display: count(item.value) }))}
          ariaLabel="Creators por faixa de seguidores"
        />
      )}
    </ChartCard>
  );
}

/* ------------------------------------------------------------------ Produtos */

export function ProductsSection({ parts, access, filters, products }: SectionProps) {
  const tabs = [
    ...(parts.sales ? [{ id: "custos" as const, label: "Custos e lucro" }] : []),
    ...(parts.brands ? [{ id: "marcas" as const, label: "Marcas e produtos" }] : []),
    ...(parts.program ? [{ id: "programa" as const, label: "Preço, comissão e checkout" }] : []),
  ];
  const [tab, setTab] = useSubTab(tabs);

  return (
    <div className="space-y-6">
      {parts.sales && <UnitChart products={products} />}
      <SubTabs tabs={tabs} value={tab ?? "custos"} onChange={setTab} />
      {tab === "custos" && <ProductsTab filters={{ period: filters.period }} />}
      {tab === "marcas" && (
        <OnlyView allow={access.canBrands}>
          <BrandsAdmin />
        </OnlyView>
      )}
      {tab === "programa" && (
        <OnlyView allow={access.canBrands || access.canCampaigns}>
          <ProgramAdmin />
        </OnlyView>
      )}
    </div>
  );
}

function UnitChart({ products }: { products: ProductRow[] }) {
  const rows = products
    .filter(product => (product.priceCents ?? 0) > 0)
    .sort((a, b) => b.paidOrders - a.paidOrders || productLabel(a).localeCompare(productLabel(b), "pt-BR"))
    .slice(0, 12)
    .map(product => {
      const unit = unitBreakdown(product);
      return {
        key: String(product.id),
        label: productLabel(product),
        total: unit.price,
        totalDisplay: formatCents(unit.price),
        note: unit.profit < 0 ? `Prejuízo de ${formatCents(-unit.profit)} por unidade` : undefined,
        parts: [
          { key: "profit", label: "Lucro", value: Math.max(0, unit.profit), display: formatCents(unit.profit), color: COLOR.c1 },
          { key: "commission", label: "Comissão da afiliada", value: unit.commission, display: formatCents(unit.commission), color: COLOR.c2 },
          { key: "coproducer", label: "Co-produção", value: unit.coproducer, display: formatCents(unit.coproducer), color: COLOR.c3 },
          { key: "cost", label: "Custo", value: unit.cost, display: formatCents(unit.cost), color: COLOR.c4 },
        ],
      };
    });

  return (
    <ChartCard title="Para onde vai cada venda" subtitle="Uma unidade vendida por afiliada, preço cheio. Passe o mouse para ver os valores.">
      <Legend
        items={[
          { label: "Lucro", color: COLOR.c1 },
          { label: "Comissão da afiliada", color: COLOR.c2 },
          { label: "Co-produção", color: COLOR.c3 },
          { label: "Custo", color: COLOR.c4 },
        ]}
      />
      <StackedRows rows={rows} ariaLabel="Composição do preço de cada produto" />
    </ChartCard>
  );
}
