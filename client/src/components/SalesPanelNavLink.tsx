import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { TrendingUp } from "lucide-react";
import { Link } from "wouter";

/**
 * Item "Painel de vendas" do menu lateral.
 * Só aparece para quem o servidor libera (lista fixa + variável SALES_PANEL_ADMINS).
 */
export function SalesPanelNavLink({ location, onNavigate }: { location: string; onNavigate?: () => void }) {
  const access = trpc.salesPanel.access.useQuery(undefined, { retry: false, staleTime: 60_000 });
  if (!access.data?.allowed) return null;

  const active = location === "/painel-vendas" || location.startsWith("/painel-vendas/");
  return (
    <div className="mt-2 px-1">
      <Link href="/painel-vendas">
        <a
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
            active ? "bg-accent/15 text-accent font-medium" : "text-foreground/80 hover:bg-muted/60"
          )}
        >
          <TrendingUp className="h-4 w-4 shrink-0" />
          <span>Painel de vendas</span>
        </a>
      </Link>
    </div>
  );
}
