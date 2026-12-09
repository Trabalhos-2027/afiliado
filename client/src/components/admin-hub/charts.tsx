import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Slice } from "@shared/adminHub";
import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import "./hub.css";

/** Cores por papel. A ordem não muda: a mesma coisa tem sempre a mesma cor. */
export const COLOR = {
  c1: "var(--hub-c1)",
  c2: "var(--hub-c2)",
  c3: "var(--hub-c3)",
  c4: "var(--hub-c4)",
  neutral: "var(--hub-neutral)",
  good: "var(--hub-good)",
  warn: "var(--hub-warn)",
  bad: "var(--hub-bad)",
  ordinal: ["var(--hub-o1)", "var(--hub-o2)", "var(--hub-o3)"],
} as const;

export const SERIES = [COLOR.c1, COLOR.c2, COLOR.c3, COLOR.c4];

export type ChartItem = Slice & { color: string; display: string };

/** Dá cor e texto a cada fatia; "outros" fica cinza. */
export function paint(slices: readonly Slice[], format: (value: number) => string, colors: Record<string, string> = {}): ChartItem[] {
  let next = 0;
  return slices.map(slice => ({
    ...slice,
    display: format(slice.value),
    color: colors[slice.key] ?? (slice.key === "outros" ? COLOR.neutral : SERIES[next++ % SERIES.length]),
  }));
}

/** Uma cor só (gráfico de uma série); "outros" fica cinza. */
export function paintOne(slices: readonly Slice[], format: (value: number) => string, color: string = COLOR.c1): ChartItem[] {
  return slices.map(slice => ({ ...slice, display: format(slice.value), color: slice.key === "outros" ? COLOR.neutral : color }));
}

/** "R$ 18,4 mil" para caber no meio da rosca. */
export function compactCents(cents: number) {
  const reais = Math.abs(cents) / 100;
  const sign = cents < 0 ? "-" : "";
  if (reais >= 1_000_000) return `${sign}R$ ${(reais / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (reais >= 10_000) return `${sign}R$ ${(reais / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return `${sign}R$ ${reais.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;
}

function percentOf(value: number, total: number) {
  if (!total) return "0%";
  const pct = (value / total) * 100;
  return `${pct < 1 && pct > 0 ? "<1" : Math.round(pct)}%`;
}

export function ChartCard({
  title,
  subtitle,
  action,
  className,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={cn("min-w-0 gap-0 p-5", className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-semibold leading-snug">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

export function ChartEmpty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-muted-foreground">{children}</p>;
}

function TipBox({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="font-semibold">{title}</p>
      {lines.map(line => (
        <p key={line} className="text-muted-foreground">
          {line}
        </p>
      ))}
    </div>
  );
}

/** Rosca com legenda ao lado (nome, valor e %). A legenda também serve de tabela. */
export function Donut({
  items,
  centerLabel,
  centerValue,
  ariaLabel,
}: {
  items: ChartItem[];
  centerLabel: string;
  centerValue: string;
  ariaLabel: string;
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (!total) return <ChartEmpty>Nada para mostrar neste período.</ChartEmpty>;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative h-40 w-40 shrink-0" role="img" aria-label={ariaLabel}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={items}
              dataKey="value"
              nameKey="label"
              innerRadius="62%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270}
              stroke="var(--card)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {items.map(item => (
                <Cell key={item.key} fill={item.color} />
              ))}
            </Pie>
            <Tooltip
              allowEscapeViewBox={{ x: true, y: true }}
              wrapperStyle={{ zIndex: 20 }}
              content={({ active, payload }) => {
                const item = active ? (payload?.[0]?.payload as ChartItem | undefined) : undefined;
                return item ? <TipBox title={item.label} lines={[`${item.display} · ${percentOf(item.value, total)}`]} /> : null;
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] text-muted-foreground">{centerLabel}</span>
          <span className="text-base font-bold tabular-nums">{centerValue}</span>
        </div>
      </div>
      <ul className="min-w-[170px] flex-1 space-y-2 text-sm">
        {items.map(item => (
          <li key={item.key} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: item.color }} aria-hidden="true" />
            <span className="min-w-0 flex-1">{item.label}</span>
            <span className="font-semibold tabular-nums">{item.display}</span>
            <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{percentOf(item.value, total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Barras deitadas, uma por linha, com o valor escrito ao lado. */
export function BarList({
  items,
  ariaLabel,
  labelWidth = "minmax(90px, 32%)",
}: {
  items: ChartItem[];
  ariaLabel: string;
  labelWidth?: string;
}) {
  if (!items.length) return <ChartEmpty>Nada para mostrar neste período.</ChartEmpty>;
  const max = Math.max(...items.map(item => item.value)) || 1;
  return (
    <ul className="space-y-1" aria-label={ariaLabel}>
      {items.map(item => (
        <li
          key={item.key}
          title={`${item.label}: ${item.display}`}
          className="grid items-center gap-3 rounded-md px-1 py-1 text-sm hover:bg-muted/50"
          style={{ gridTemplateColumns: `${labelWidth} minmax(48px, 1fr) auto` }}
        >
          <span className="truncate">{item.label}</span>
          <span className="block h-4">
            <span
              className="block h-4 rounded-r"
              style={{ width: `${Math.max(1.5, (item.value / max) * 100)}%`, background: item.color }}
            />
          </span>
          <span className="text-right font-semibold tabular-nums">{item.display}</span>
        </li>
      ))}
    </ul>
  );
}

/** Colunas por semana. */
export function WeeklyColumns({
  data,
  unit,
  ariaLabel,
}: {
  data: { label: string; value: number }[];
  unit: (value: number) => string;
  ariaLabel: string;
}) {
  if (!data.length) return <ChartEmpty>Sem dados ainda.</ChartEmpty>;
  return (
    <div className="h-56" role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.6 }}
            content={({ active, payload }) => {
              const row = active ? (payload?.[0]?.payload as { label: string; value: number } | undefined) : undefined;
              return row ? <TipBox title={`Semana de ${row.label}`} lines={[unit(row.value)]} /> : null;
            }}
          />
          <Bar dataKey="value" fill={COLOR.c1} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
      {items.map(item => (
        <span key={item.label} className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: item.color }} aria-hidden="true" />
          {item.label}
        </span>
      ))}
    </div>
  );
}

export type StackRow = {
  key: string;
  label: string;
  total: number;
  totalDisplay: string;
  parts: { key: string; label: string; value: number; display: string; color: string }[];
  note?: string;
};

/** Barra empilhada por linha: cada pedaço é uma parte do total. */
export function StackedRows({ rows, ariaLabel }: { rows: StackRow[]; ariaLabel: string }) {
  if (!rows.length) return <ChartEmpty>Nenhum produto com preço cadastrado.</ChartEmpty>;
  const max = Math.max(...rows.map(row => row.total)) || 1;
  return (
    <ul className="space-y-2" aria-label={ariaLabel}>
      {rows.map(row => {
        const shown = row.parts.filter(part => part.value > 0);
        return (
          <li key={row.key} className="grid items-center gap-3 text-sm" style={{ gridTemplateColumns: "minmax(90px, 34%) minmax(48px, 1fr) auto" }}>
            <span className="truncate" title={row.label}>
              {row.label}
            </span>
            <span className="block">
              <span className="flex h-[18px] gap-[2px]" style={{ width: `${Math.max(2, (row.total / max) * 100)}%` }}>
                {shown.map((part, index) => (
                  <span
                    key={part.key}
                    title={`${part.label}: ${part.display}`}
                    className={cn("block h-full", index === shown.length - 1 && "rounded-r")}
                    style={{ flex: `${part.value} 1 0`, background: part.color }}
                  />
                ))}
              </span>
              {row.note && <span className="mt-0.5 block text-xs text-destructive">{row.note}</span>}
            </span>
            <span className="min-w-[72px] text-right font-semibold tabular-nums">{row.totalDisplay}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Abas internas de uma seção. */
export function SubTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  if (tabs.length < 2) return null;
  return (
    <div className="flex gap-1 overflow-x-auto rounded-lg bg-muted/60 p-1 scrollbar-hide" role="tablist">
      {tabs.map(tab => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            "shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
            value === tab.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
