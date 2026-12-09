import { ProductSaleMeta } from "@/components/ProductSaleMeta";
import { ShopFrame, type StoreHost } from "@/components/ShopFrame";
import { useStoreImpressions, useTrackStore } from "@/hooks/useStoreTracking";
import { trpc } from "@/lib/trpc";
import { Loader2, Search } from "lucide-react";
import { useMemo, useState, useEffect } from "react";
import { Link } from "wouter";

function formatBrl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function discountPercent(priceCents: number, compareAtCents: number | null) {
  if (!compareAtCents || compareAtCents <= priceCents) return null;
  return Math.round((1 - priceCents / compareAtCents) * 100);
}

export default function Storefront() {
  const params = new URLSearchParams(window.location.search);
  const affiliate = params.get("a");
  const linkId = Number(params.get("l") || 0);
  const { data, isLoading, isError } = trpc.affiliateProgram.vitrine.useQuery();
  const hostQuery = trpc.affiliateProgram.storeHost.useQuery(
    { username: affiliate ?? "" },
    { enabled: Boolean(affiliate), retry: false }
  );
  const recordClick = trpc.affiliateProgram.recordClick.useMutation();
  const [counted, setCounted] = useState(false);
  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState("todas");
  const [sort, setSort] = useState<"catalogo" | "menor" | "maior">("catalogo");

  useEffect(() => {
    if (counted || !linkId) return;
    const key = `cc-click-${linkId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    setCounted(true);
    recordClick.mutate({ linkId });
  }, [counted, linkId, recordClick]);

  const products = useMemo(
    () => (data?.products ?? []).filter(product => product.priceCents),
    [data?.products]
  );
  const brands = useMemo(
    () => [...new Set(products.map(product => product.brandName))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [products]
  );
  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt-BR");
    const filtered = products.filter(product => {
      if (brand !== "todas" && product.brandName !== brand) return false;
      if (!term) return true;
      return `${product.name} ${product.brandName}`.toLocaleLowerCase("pt-BR").includes(term);
    });
    if (sort === "menor") return [...filtered].sort((a, b) => (a.priceCents ?? 0) - (b.priceCents ?? 0));
    if (sort === "maior") return [...filtered].sort((a, b) => (b.priceCents ?? 0) - (a.priceCents ?? 0));
    return filtered;
  }, [products, query, brand, sort]);

  useTrackStore("store_view");
  useStoreImpressions(visible);

  const search = new URLSearchParams();
  if (affiliate) search.set("a", affiliate);
  if (linkId) search.set("l", String(linkId));
  const suffix = search.toString() ? `?${search.toString()}` : "";
  const host = (affiliate ? hostQuery.data : null) as StoreHost | null;

  if (isLoading) {
    return (
      <ShopFrame host={host}>
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </ShopFrame>
    );
  }

  return (
    <ShopFrame host={host}>
      {!host ? <h1 className="mb-4 text-2xl font-semibold">Loja</h1> : null}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Buscar produto"
            className="h-11 w-full rounded-md border border-neutral-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-neutral-900"
          />
        </label>
        <select
          value={sort}
          onChange={event => setSort(event.target.value as typeof sort)}
          className="h-11 rounded-md border border-neutral-200 bg-white px-3 text-sm"
          aria-label="Ordenar"
        >
          <option value="catalogo">Ordem do catálogo</option>
          <option value="menor">Menor preço</option>
          <option value="maior">Maior preço</option>
        </select>
      </div>

      {brands.length > 1 && (
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          <FilterChip active={brand === "todas"} onClick={() => setBrand("todas")}>
            Todas
          </FilterChip>
          {brands.map(name => (
            <FilterChip key={name} active={brand === name} onClick={() => setBrand(name)}>
              {name}
            </FilterChip>
          ))}
        </div>
      )}

      <p className="mb-3 text-xs text-neutral-500">
        {visible.length} {visible.length === 1 ? "produto" : "produtos"}
      </p>

      <div className="grid grid-cols-2 items-stretch gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {visible.map(product => {
          const image = product.imageUrls[0];
          const price = product.priceCents ?? 0;
          const off = discountPercent(price, product.compareAtCents);
          return (
            <Link
              key={product.id}
              href={`/oferta/${product.brandSlug}/${product.slug}${suffix}`}
              className="flex h-full min-h-full flex-col overflow-hidden rounded-md border border-neutral-200 bg-white transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="relative aspect-square shrink-0 bg-white p-3">
                {off ? (
                  <span className="absolute left-2 top-2 rounded-sm bg-neutral-950 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                    -{off}%
                  </span>
                ) : null}
                {image ? <img src={image} alt="" className="h-full w-full object-contain" /> : null}
              </div>
              <div className="flex flex-1 flex-col gap-1 px-3 pb-3">
                <p className="truncate text-[11px] uppercase tracking-wide text-neutral-500">{product.brandName}</p>
                <h2 className="line-clamp-2 h-10 text-sm leading-5 text-neutral-800">{product.name}</h2>
                <div className="mt-1">
                  <p className="h-4 text-xs text-neutral-400 line-through">
                    {product.compareAtCents && product.compareAtCents > price ? formatBrl(product.compareAtCents) : ""}
                  </p>
                  <p className="text-base font-semibold leading-5 text-neutral-950">{formatBrl(price)}</p>
                </div>
                <ProductSaleMeta soldCount={product.soldCount} />
                <span className="mt-auto inline-flex h-9 items-center justify-center rounded-md bg-neutral-950 text-sm font-medium text-white">
                  Comprar
                </span>
              </div>
            </Link>
          );
        })}
      </div>
      {isError && <p className="mt-4 text-sm text-neutral-500">Não foi possível carregar a loja.</p>}
      {!isError && products.length === 0 && <p className="mt-4 text-sm text-neutral-500">Nenhum produto com preço publicado.</p>}
      {!isError && products.length > 0 && visible.length === 0 && (
        <p className="mt-4 text-sm text-neutral-500">Nenhum produto com esse filtro.</p>
      )}
    </ShopFrame>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full border px-3 py-1.5 text-xs ${
        active ? "border-neutral-950 bg-neutral-950 text-white" : "border-neutral-200 bg-white text-neutral-700"
      }`}
    >
      {children}
    </button>
  );
}
