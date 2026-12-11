import { ProductLanding } from "@/components/ProductLanding";
import type { StoreHost } from "@/components/ShopFrame";
import { useTrackStore } from "@/hooks/useStoreTracking";
import { trpc } from "@/lib/trpc";
import { checkoutUrlFromProduct } from "@shared/checkout";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useRoute } from "wouter";

export default function OfferLanding() {
  const [, params] = useRoute("/oferta/:brandSlug/:productSlug");
  const brandSlug = params?.brandSlug ?? "";
  const productSlug = params?.productSlug ?? "";
  const search = new URLSearchParams(window.location.search);
  const affiliateUsername = search.get("a") ?? undefined;
  const linkId = Number(search.get("l") || 0);
  const hostQuery = trpc.affiliateProgram.storeHost.useQuery(
    { username: affiliateUsername ?? "" },
    { enabled: Boolean(affiliateUsername), retry: false }
  );
  const host = (affiliateUsername ? hostQuery.data : null) as StoreHost | null;
  const backHref = affiliateUsername
    ? `/loja?a=${encodeURIComponent(affiliateUsername)}${linkId ? `&l=${linkId}` : ""}`
    : "/loja";
  const [coupon, setCoupon] = useState("");
  const [counted, setCounted] = useState(false);
  const recordClick = trpc.affiliateProgram.recordClick.useMutation();
  const { data, isLoading, isError } = trpc.affiliateProgram.offer.useQuery(
    { brandSlug, productSlug },
    { enabled: Boolean(brandSlug && productSlug) }
  );
  // Frete (fixo por oferta) para o cálculo por CEP na página.
  const checkout = trpc.salesCheckout.page.useQuery(
    { brandSlug, productSlug },
    { enabled: Boolean(brandSlug && productSlug), retry: false }
  );
  const product = data?.product;
  useTrackStore("product_view", product?.id, Boolean(product));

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

  if (isError) {
    return (
      <main className="mx-auto max-w-lg p-8 text-center">
        <h1 className="text-xl font-semibold">Não foi possível abrir o produto</h1>
        <p className="mt-2 text-sm text-muted-foreground">Tente de novo em instantes.</p>
      </main>
    );
  }

  if (!data?.ready) {
    return (
      <main className="mx-auto max-w-lg p-8 text-center">
        <h1 className="text-xl font-semibold">Vitrine em preparação</h1>
        <p className="mt-2 text-sm text-muted-foreground">{data?.message ?? "O catálogo de venda ainda não está disponível."}</p>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="mx-auto max-w-lg p-8 text-center">
        <h1 className="text-xl font-semibold">Produto indisponível</h1>
        <p className="mt-2 text-sm text-muted-foreground">Este link não está publicado ou o preço ainda não foi definido.</p>
      </main>
    );
  }

  return (
    <ProductLanding
      product={product}
      host={host}
      backHref={backHref}
      coupon={coupon}
      onCoupon={setCoupon}
      pending={false}
      shippingCents={
        checkout.isLoading
          ? undefined
          : (checkout.data?.ready ? checkout.data.offers : []).slice().sort((a, b) => a.priceCents - b.priceCents)[0]?.shippingCents ?? null
      }
      onBuy={() => {
        // Comprar abre o checkout próprio, levando afiliada, link, cupom e utm da página
        window.location.href = checkoutUrlFromProduct(brandSlug, productSlug, search, coupon);
      }}
    />
  );
}
