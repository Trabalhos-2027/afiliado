import type { Period } from "@/components/sales-panel/types";
import { inputClass } from "@/components/sales-panel/ui";
import { cn } from "@/lib/utils";
import { HUB_PERIOD_PRESETS, type HubPeriodPreset } from "@shared/adminHub";
import { todayInSaoPaulo } from "@shared/salesPanel";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

function shortDate(iso: string) {
  const [, month, day] = iso.split("-");
  return `${day}/${month}`;
}

/** Período (atalhos + datas) e produto, num botão com menu suspenso ao lado do título. */
export function FilterBar({
  preset,
  period,
  onPreset,
  onCustom,
  productId,
  onProduct,
  products,
}: {
  preset: HubPeriodPreset | "custom";
  period: Period;
  onPreset: (preset: HubPeriodPreset) => void;
  onCustom: (period: Period) => void;
  productId?: number;
  onProduct?: (id: number | undefined) => void;
  products?: { id: number; label: string }[];
}) {
  const today = todayInSaoPaulo();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const periodLabel =
    preset === "custom"
      ? `${shortDate(period.from)} – ${shortDate(period.to)}`
      : (HUB_PERIOD_PRESETS.find(item => item.id === preset)?.label ?? "Período");
  const productLabel = onProduct && productId ? products?.find(item => item.id === productId)?.label : undefined;

  return (
    <div ref={boxRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Filtros de período e produto"
        className={cn(
          "flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors hover:bg-muted sm:max-w-sm",
          (open || productLabel) && "border-accent"
        )}
      >
        <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-accent" />
        <span className="truncate">
          {periodLabel}
          {productLabel && <span className="hidden sm:inline"> · {productLabel}</span>}
        </span>
        {productLabel && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent sm:hidden" aria-hidden="true" />}
        <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div
          id={panelId}
          className="absolute right-0 top-full z-30 mt-2 w-[min(20rem,calc(100vw-2rem))] space-y-3 rounded-lg border bg-popover p-3 text-popover-foreground shadow-lg"
        >
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">Período</p>
            <div className="grid grid-cols-4 gap-1" role="group" aria-label="Período">
              {HUB_PERIOD_PRESETS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onPreset(item.id);
                    setOpen(false);
                  }}
                  aria-pressed={preset === item.id}
                  className={cn(
                    "h-8 rounded-md border px-2 text-xs font-medium transition-colors",
                    preset === item.id ? "border-accent bg-accent text-accent-foreground" : "border-border hover:bg-muted"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 text-xs text-muted-foreground">
            <input
              type="date"
              className={cn(inputClass, "h-8 min-w-0 text-xs", preset === "custom" && "border-accent")}
              value={period.from}
              max={period.to}
              onChange={event => event.target.value && onCustom({ from: event.target.value, to: period.to })}
              aria-label="Data inicial"
            />
            <span>até</span>
            <input
              type="date"
              className={cn(inputClass, "h-8 min-w-0 text-xs", preset === "custom" && "border-accent")}
              value={period.to}
              min={period.from}
              max={today}
              onChange={event => event.target.value && onCustom({ from: period.from, to: event.target.value })}
              aria-label="Data final"
            />
          </div>

          {onProduct && products && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">Produto</p>
              <select
                className={cn(inputClass, "h-8 w-full text-xs")}
                value={productId ?? ""}
                onChange={event => {
                  onProduct(event.target.value ? Number(event.target.value) : undefined);
                  setOpen(false);
                }}
                aria-label="Produto"
              >
                <option value="">Todos os produtos</option>
                {products.map(product => (
                  <option key={product.id} value={product.id}>
                    {product.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
