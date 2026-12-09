import type { Period } from "@/components/sales-panel/types";
import { inputClass } from "@/components/sales-panel/ui";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { PERIOD_PRESETS, type PeriodPreset, todayInSaoPaulo } from "@shared/salesPanel";

/** Período (atalhos + datas) e produto, no topo das seções de relatório. */
export function FilterBar({
  preset,
  period,
  onPreset,
  onCustom,
  productId,
  onProduct,
  products,
}: {
  preset: PeriodPreset | "custom";
  period: Period;
  onPreset: (preset: PeriodPreset) => void;
  onCustom: (period: Period) => void;
  productId?: number;
  onProduct?: (id: number | undefined) => void;
  products?: { id: number; label: string }[];
}) {
  const today = todayInSaoPaulo();
  return (
    <Card className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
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
      {onProduct && products && (
        <select
          className={cn(inputClass, "h-8 max-w-full text-xs sm:ml-auto")}
          value={productId ?? ""}
          onChange={event => onProduct(event.target.value ? Number(event.target.value) : undefined)}
          aria-label="Produto"
        >
          <option value="">Todos os produtos</option>
          {products.map(product => (
            <option key={product.id} value={product.id}>
              {product.label}
            </option>
          ))}
        </select>
      )}
    </Card>
  );
}
