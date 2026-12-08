import { Card } from "@/components/ui/card";
import { formatTrpcErrorMessage } from "@/lib/formatTrpcError";
import { cn } from "@/lib/utils";
import { SALES_PANEL_TIMEZONE, formatCents } from "@shared/salesPanel";
import { AlertTriangle, Download, Inbox, Loader2 } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

export { formatCents };

export function Loading() {
  return (
    <div className="flex justify-center py-16" role="status" aria-label="Carregando">
      <Loader2 className="h-7 w-7 animate-spin text-accent" />
    </div>
  );
}

export function ErrorState({ error }: { error: unknown }) {
  const message =
    error && typeof error === "object" && "message" in error
      ? formatTrpcErrorMessage(error as Parameters<typeof formatTrpcErrorMessage>[0])
      : "Não foi possível carregar.";
  return (
    <Card className="flex items-start gap-3 border-destructive/40 p-4 text-sm">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
      <p>{message}</p>
    </Card>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-2 p-10 text-center">
      <Inbox className="h-6 w-6 text-muted-foreground" />
      <p className="font-medium">{title}</p>
      {children && <div className="max-w-md text-sm text-muted-foreground">{children}</div>}
    </Card>
  );
}

export function StatTile({
  label,
  value,
  detail,
  tone = "default",
}: {
  label: string;
  value: string;
  detail?: ReactNode;
  tone?: "default" | "good" | "bad";
}) {
  return (
    <Card className="p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 text-2xl font-semibold tabular-nums",
          tone === "good" && "text-emerald-700 dark:text-emerald-400",
          tone === "bad" && "text-destructive"
        )}
      >
        {value}
      </p>
      {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
    </Card>
  );
}

/** Tabela com rolagem horizontal no celular. */
export function TableShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">{children}</table>
      </div>
    </Card>
  );
}

export function Th({ children, align = "left" }: { children?: ReactNode; align?: "left" | "right" }) {
  return (
    <th
      className={cn(
        "whitespace-nowrap border-b border-border bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground",
        align === "right" ? "text-right" : "text-left"
      )}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  align = "left",
  className,
  colSpan,
}: {
  children?: ReactNode;
  align?: "left" | "right";
  className?: string;
  colSpan?: number;
}) {
  return (
    <td
      colSpan={colSpan}
      className={cn("border-b border-border px-3 py-2 align-top", align === "right" && "text-right tabular-nums", className)}
    >
      {children}
    </td>
  );
}

export function SectionTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <h2 className="text-base font-semibold">{title}</h2>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function CsvButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50"
    >
      <Download className="h-3.5 w-3.5" />
      Exportar CSV
    </button>
  );
}

export function downloadCsv(filename: string, csv: string) {
  // BOM para o Excel reconhecer os acentos.
  const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

const dateFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: SALES_PANEL_TIMEZONE, day: "2-digit", month: "2-digit", year: "numeric" });
const dateTimeFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: SALES_PANEL_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, dayOfMonth] = value.split("-");
    return `${dayOfMonth}/${month}/${year}`;
  }
  return dateFormat.format(new Date(value));
}

export function formatDateTime(value: Date | string | null | undefined) {
  if (!value) return "—";
  return dateTimeFormat.format(new Date(value));
}

export function formatPercent(value: number | null | undefined) {
  if (value === null || value === undefined) return "—";
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

export function formatNumber(value: number) {
  return value.toLocaleString("pt-BR");
}

export function personLabel(person: { username: string | null; name: string | null } | null | undefined) {
  if (!person) return "—";
  if (person.name && person.username) return `${person.name} (@${person.username})`;
  return person.name ?? (person.username ? `@${person.username}` : "—");
}

export const ORDER_STATUS: Record<string, { label: string; className: string }> = {
  paid: { label: "Pago", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400" },
  pending: { label: "Pendente", className: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" },
  canceled: { label: "Cancelado", className: "bg-muted text-muted-foreground" },
  refunded: { label: "Estornado", className: "bg-destructive/15 text-destructive" },
};

export function StatusBadge({ status }: { status: string }) {
  const info = ORDER_STATUS[status] ?? { label: status, className: "bg-muted text-muted-foreground" };
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", info.className)}>{info.label}</span>;
}

/** Link de WhatsApp com DDI 55 quando o número vier sem ele. */
export function whatsappLink(phone: string, text?: string) {
  const digits = phone.replace(/\D/g, "");
  const full = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export const inputClass =
  "h-9 rounded-md border border-border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring dark:[color-scheme:dark]";

/** Valor em reais para planilha (vírgula decimal, sem "R$"). */
export function csvMoney(cents: number | null | undefined) {
  if (cents === null || cents === undefined) return "";
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function csvDate(value: Date | string | null | undefined) {
  return value ? formatDateTime(value) : "";
}

/** Valor que só muda depois de uma pausa na digitação. */
export function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
