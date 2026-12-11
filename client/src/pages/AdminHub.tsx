import { FilterBar } from "@/components/admin-hub/FilterBar";
import { CommunitySection, ContentSection, UsersSection } from "@/components/admin-hub/PlatformSections";
import { AffiliatesSection, OverviewSection, ProductsSection, SalesSection, type SectionProps } from "@/components/admin-hub/SalesSections";
import { TrackingSection } from "@/components/admin-hub/TrackingAdmin";
import type { Period } from "@/components/sales-panel/types";
import { ErrorState } from "@/components/sales-panel/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import {
  HUB_SECTION_LABELS,
  PERIOD_SECTIONS,
  PRODUCT_FILTER_SECTIONS,
  type HubAccess,
  type HubSection,
  type HubPeriodPreset,
  hubParts,
  hubPeriodFromPreset,
  parseSection,
  visibleSections,
} from "@shared/adminHub";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  LineChart,
  Loader2,
  MessagesSquare,
  Package,
  ReceiptText,
  Shield,
  UserCog,
  Users,
} from "lucide-react";
import { type ComponentType, useMemo, useState } from "react";
import { useLocation, useSearch } from "wouter";

const ICONS: Record<HubSection, typeof BarChart3> = {
  geral: BarChart3,
  vendas: ReceiptText,
  afiliados: Users,
  produtos: Package,
  conteudo: BookOpen,
  comunidade: MessagesSquare,
  usuarios: UserCog,
  rastreamento: LineChart,
};

const SECTIONS: Record<HubSection, ComponentType<SectionProps>> = {
  geral: OverviewSection,
  vendas: SalesSection,
  afiliados: AffiliatesSection,
  produtos: ProductsSection,
  conteudo: ContentSection,
  comunidade: CommunitySection,
  usuarios: UsersSection,
  rastreamento: TrackingSection,
};

/** Aba Administração: junta a antiga Administração com o Painel de vendas. */
export default function AdminHub() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const access = useAdminAccess();
  const salesAccess = trpc.salesPanel.access.useQuery(undefined, { retry: false });
  const salesAllowed = salesAccess.data?.allowed === true;
  const salesStatus = trpc.salesPanel.status.useQuery(undefined, { enabled: salesAllowed });
  const salesReady = salesAllowed && salesStatus.data?.affiliateReady === true;

  const hubAccess: HubAccess = {
    sales: salesReady,
    seeAll: access.isAdmin || access.isSuperAdmin,
    analytics: access.canViewAnalytics,
    users: access.canManageUsers,
    brands: access.canBrands,
    campaigns: access.canCampaigns,
    shop: access.canShop,
    learning: access.canLearning,
    moderate: access.canModerate,
  };
  const parts = hubParts(hubAccess);
  const sections = visibleSections(hubAccess);

  const requested = parseSection(new URLSearchParams(search).get("secao"));
  const [chosen, setChosen] = useState<HubSection | null>(requested);
  const section = chosen && sections.includes(chosen) ? chosen : sections[0];

  const [preset, setPreset] = useState<HubPeriodPreset | "custom">("30d");
  const [period, setPeriod] = useState<Period>(() => hubPeriodFromPreset("30d"));
  const [productId, setProductId] = useState<number | undefined>();

  const products = trpc.salesPanel.products.useQuery({ period }, { enabled: salesReady });
  const productOptions = useMemo(
    () =>
      [...(products.data ?? [])]
        .sort((a, b) => a.brandName.localeCompare(b.brandName, "pt-BR") || a.name.localeCompare(b.name, "pt-BR"))
        .map(product => ({ id: product.id, label: `${product.brandName} · ${product.name}` })),
    [products.data]
  );

  const loading = access.isLoading || salesAccess.isLoading || (salesAllowed && salesStatus.isLoading);
  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  if (!section) {
    return (
      <Card className="mx-auto max-w-md py-16 text-center">
        <Shield className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
        <p className="mb-4 text-muted-foreground">Você não tem acesso à administração.</p>
        <Button variant="outline" onClick={() => setLocation("/dashboard")}>
          Voltar
        </Button>
      </Card>
    );
  }

  function pick(next: HubSection) {
    setChosen(next);
    setLocation(`/admin?secao=${next}`, { replace: true });
  }

  const Section = SECTIONS[section];
  const showFilters = parts.sales && PERIOD_SECTIONS.includes(section);
  const productFilter = PRODUCT_FILTER_SECTIONS.includes(section);
  const filters = { period, brandProductId: productFilter ? productId : undefined };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="flex min-w-0 items-center gap-2 text-xl font-bold sm:text-3xl">
          <Shield className="h-6 w-6 shrink-0 text-accent sm:h-7 sm:w-7" />
          Administração
        </h1>
        {showFilters && (
          <FilterBar
            preset={preset}
            period={period}
            onPreset={next => {
              setPreset(next);
              setPeriod(hubPeriodFromPreset(next));
            }}
            onCustom={next => {
              if (next.from > next.to) return;
              setPreset("custom");
              setPeriod(next);
            }}
            productId={productId}
            onProduct={productFilter ? setProductId : undefined}
            products={productOptions}
          />
        )}
      </div>

      {salesAllowed && salesStatus.error && <ErrorState error={salesStatus.error} />}
      {salesAllowed && salesStatus.data?.message && (
        <Card className="flex items-start gap-3 border-amber-300 p-4 text-sm dark:border-amber-500/50">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <p>{salesStatus.data.message}</p>
        </Card>
      )}

      <nav className="flex gap-1 overflow-x-auto pb-1 scrollbar-hide" aria-label="Seções da administração">
        {sections.map(item => {
          const Icon = ICONS[item];
          return (
            <button
              key={item}
              type="button"
              onClick={() => pick(item)}
              aria-current={section === item ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                section === item ? "bg-accent text-accent-foreground" : "bg-muted/60 text-muted-foreground hover:bg-muted"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {HUB_SECTION_LABELS[item]}
            </button>
          );
        })}
      </nav>

      <Section key={section} parts={parts} access={access} filters={filters} products={products.data ?? []} />
    </div>
  );
}
