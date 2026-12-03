import { ProductSaleMeta } from "@/components/ProductSaleMeta";
import { trpc } from "@/lib/trpc";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";

function formatBrl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function Storefront() {
  const params = new URLSearchParams(window.location.search);
  const affiliate = params.get("a");
  const linkId = Number(params.get("l") || 0);
  const { data, isLoading, isError } = trpc.affiliateProgram.vitrine.useQuery();
  const recordClick = trpc.affiliateProgram.recordClick.useMutation();
  const [counted, setCounted] = useState(false);

  useEffect(() => {
    if (counted || !linkId) return;
    const key = `cc-click-${linkId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    setCounted(true);
    recordClick.mutate({ linkId });
  }, [counted, linkId, recordClick]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  const products = (data?.products ?? []).filter(product => product.priceCents);
  const search = new URLSearchParams();
  if (affiliate) search.set("a", affiliate);
  if (linkId) search.set("l", String(linkId));
  const suffix = search.toString() ? `?${search.toString()}` : "";

  return (
    <main className="mx-auto max-w-6xl space-y-6 bg-neutral-100 p-4 md:p-8">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Loja</h1>
        <p className="text-sm text-neutral-500">Escolha um produto para ir à página de compra.</p>
      </div>
      <div className="grid grid-cols-2 items-stretch gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {products.map(product => {
          const image = product.imageUrls[0];
          return (
            <Link key={product.id} href={`/oferta/${product.brandSlug}/${product.slug}${suffix}`} className="flex h-full min-h-full flex-col overflow-hidden rounded-md border border-neutral-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="aspect-square shrink-0 bg-white p-3">
                  {image ? <img src={image} alt="" className="h-full w-full object-contain" /> : null}
                </div>
                <div className="flex h-[92px] shrink-0 flex-col justify-between px-3 pb-3">
                  <h2 className="line-clamp-2 h-10 text-sm leading-5 text-neutral-800">{product.name}</h2>
                  <p className="text-base font-semibold leading-5 text-neutral-950">{formatBrl(product.priceCents ?? 0)}</p>
                  <ProductSaleMeta soldCount={product.soldCount} />
                </div>
            </Link>
          );
        })}
      </div>
      {isError && <p className="text-sm text-neutral-500">Não foi possível carregar a loja.</p>}
      {!isError && products.length === 0 && <p className="text-sm text-neutral-500">Nenhum produto com preço publicado.</p>}
    </main>
  );
}
