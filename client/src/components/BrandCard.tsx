import { readableTextColor } from "@shared/brands";
import { Link } from "wouter";

export type BrandCardData = {
  id: number;
  slug: string;
  name: string;
  logoUrl: string | null;
  coverUrl: string | null;
  description: string | null;
  communicationConcept: string | null;
  accentColor: string | null;
  productCount?: number;
};

/** Fundo suave a partir da cor de destaque (para área da logo). */
function softTint(hex: string | null | undefined, alpha = 0.12): string {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return "var(--muted)";
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function BrandAvatar({
  brand,
  size = 56,
}: {
  brand: Pick<BrandCardData, "name" | "logoUrl" | "accentColor">;
  size?: number;
}) {
  const bg = brand.accentColor ?? "var(--accent)";
  const fg = brand.accentColor ? readableTextColor(brand.accentColor) : "#ffffff";
  return (
    <div
      className="shrink-0 overflow-hidden rounded-xl border border-border bg-card flex items-center justify-center font-bold p-1.5"
      style={{
        width: size,
        height: size,
        backgroundColor: brand.logoUrl ? softTint(brand.accentColor, 0.08) : bg,
        color: fg,
      }}
    >
      {brand.logoUrl ? (
        <img src={brand.logoUrl} alt={`Logo ${brand.name}`} className="h-full w-full object-contain" />
      ) : (
        <span style={{ fontSize: size * 0.4 }}>{brand.name.charAt(0).toUpperCase()}</span>
      )}
    </div>
  );
}

export function BrandCard({ brand }: { brand: BrandCardData }) {
  const image = brand.logoUrl || brand.coverUrl;
  const countLabel =
    typeof brand.productCount !== "number"
      ? null
      : brand.productCount === 0
        ? "Nenhum produto"
        : `${brand.productCount} ${brand.productCount === 1 ? "produto" : "produtos"}`;

  return (
    <Link
      href={`/marcas/${brand.slug}`}
      className="flex h-full min-h-full flex-col overflow-hidden rounded-md border border-neutral-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="aspect-square bg-white p-3">
        {image ? (
          <img src={image} alt="" className="h-full w-full object-contain" />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center text-3xl font-semibold"
            style={{ color: readableTextColor(brand.accentColor), backgroundColor: brand.accentColor ?? "#e5e5e5" }}
          >
            {brand.name.charAt(0).toUpperCase()}
          </div>
        )}
      </div>
      <div className="mt-auto flex min-h-[72px] flex-col justify-between px-3 pb-3">
        <h3 className="line-clamp-2 h-10 text-sm leading-5 text-neutral-800">{brand.name}</h3>
        {countLabel ? <p className="text-sm leading-5 text-neutral-500">{countLabel}</p> : <span className="h-5" />}
      </div>
    </Link>
  );
}
