import { Star } from "lucide-react";

export function ProductSaleMeta({ soldCount }: { soldCount: number }) {
  const soldLabel = `${soldCount} vendido(s)`;
  return (
    <p className="flex items-center gap-1 text-xs text-neutral-500" aria-label={`Sem avaliações, ${soldLabel}`}>
      <Star className="h-3.5 w-3.5 text-neutral-300" aria-hidden />
      <span>{soldLabel}</span>
    </p>
  );
}
