import { Card } from "@/components/ui/card";
import { readableTextColor } from "@shared/brands";
import { trpc } from "@/lib/trpc";
import { Loader2, Megaphone, Package } from "lucide-react";
import { Link, useRoute } from "wouter";

function softTint(hex: string | null | undefined, alpha = 0.14): string {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return "var(--muted)";
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function BrandDetail() {
  const [, params] = useRoute("/marcas/:slug");
  const slug = params?.slug ?? "";
  const { data, isLoading, isError } = trpc.brands.getBySlug.useQuery({ slug }, { enabled: !!slug, retry: false });
  const { data: brandCampaigns = [] } = trpc.campaigns.listVisible.useQuery(
    { brandId: data?.brand.id ?? 0, includeClosed: false },
    { enabled: Boolean(data?.brand.id) }
  );

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card className="p-10 text-center space-y-3 max-w-xl mx-auto">
        <p className="font-medium">Marca não encontrada</p>
        <p className="text-sm text-muted-foreground">Ela pode não existir ou ainda não ter sido publicada.</p>
        <Link href="/marcas">
          <a className="text-accent hover:underline text-sm">Ver todas as marcas</a>
        </Link>
      </Card>
    );
  }

  const { brand, products } = data;
  const accent = brand.accentColor ?? "var(--accent)";

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      <Link href="/marcas">
        <a className="text-sm text-muted-foreground hover:text-foreground">← Marcas e produtos</a>
      </Link>

      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="h-1.5 w-full" style={{ backgroundColor: accent }} aria-hidden />
        <div
          className="relative flex min-h-[140px] sm:min-h-[180px] items-center justify-center px-6 py-8"
          style={{
            background: brand.coverUrl
              ? undefined
              : `linear-gradient(165deg, ${softTint(brand.accentColor, 0.22)} 0%, ${softTint(brand.accentColor, 0.06)} 100%)`,
          }}
        >
          {brand.coverUrl && (
            <img src={brand.coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
          )}
          {brand.logoUrl ? (
            <img
              src={brand.logoUrl}
              alt={`Logo ${brand.name}`}
              className="relative z-[1] max-h-20 sm:max-h-28 w-auto max-w-[min(100%,320px)] object-contain drop-shadow-sm"
            />
          ) : (
            <div
              className="relative z-[1] flex h-20 w-20 items-center justify-center rounded-2xl text-3xl font-bold shadow-sm"
              style={{ backgroundColor: accent, color: readableTextColor(brand.accentColor) }}
            >
              {brand.name.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <div className="px-5 sm:px-6 pb-6 pt-5 border-t border-border/60 space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{brand.name}</h1>
          {brand.communicationConcept && (
            <p className="text-lg font-semibold" style={{ color: accent }}>
              {brand.communicationConcept}
            </p>
          )}
          {brand.description && (
            <p className="pt-1 text-muted-foreground whitespace-pre-line max-w-3xl leading-relaxed">{brand.description}</p>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Package className="h-5 w-5" /> Produtos
        </h2>
        {products.length === 0 ? (
          <Card className="p-6 text-sm text-muted-foreground">Nenhum produto publicado para esta marca ainda.</Card>
        ) : (
          <div className="grid grid-cols-2 items-stretch gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {products.map(product => (
              <Link
                key={product.id}
                href={`/marcas/${brand.slug}/${product.slug}`}
                className="flex h-full flex-col overflow-hidden rounded-md border border-neutral-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="aspect-square shrink-0 bg-white p-3">
                  {product.imageUrls[0] ? (
                    <img src={product.imageUrls[0]} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Package className="h-8 w-8 text-neutral-300" />
                    </div>
                  )}
                </div>
                <div className="flex h-24 shrink-0 flex-col gap-1 px-3 pb-3">
                  <p className="h-4 truncate text-xs leading-4 text-neutral-500">{product.category ?? ""}</p>
                  <h3 className="line-clamp-2 h-10 text-sm font-semibold leading-5 text-neutral-800">{product.name}</h3>
                  <p className="line-clamp-1 h-5 text-sm leading-5 text-neutral-500">{product.description ?? ""}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Megaphone className="h-5 w-5" /> Campanhas
        </h2>
        {brandCampaigns.length === 0 ? (
          <Card className="p-6 text-sm text-muted-foreground">
            Nenhuma campanha aberta para {brand.name} no momento. Quando houver, os critérios, prazos e condições
            aparecerão aqui.
          </Card>
        ) : (
          <div className="space-y-2">
            {brandCampaigns.map(c => (
              <Link key={c.id} href={`/campanhas/${c.slug}`}>
                <a className="block rounded-xl border border-border bg-card p-4 hover:shadow-sm transition-shadow">
                  <p className="font-semibold">{c.title}</p>
                  {c.description && (
                    <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{c.description}</p>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {c.acceptingApplications ? "Aceitando candidaturas" : "Publicada"}
                  </p>
                </a>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
