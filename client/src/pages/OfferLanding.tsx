import { ProductLanding } from "@/components/ProductLanding";
import type { StoreHost } from "@/components/ShopFrame";
import { trpc } from "@/lib/trpc";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useRoute } from "wouter";
import { toast } from "sonner";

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
  const checkout = trpc.affiliateProgram.checkout.useMutation({
    onSuccess: result => {
      window.location.href = result.url;
    },
    onError: error => toast.error(error.message),
  });
  const product = data?.product;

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
      pending={checkout.isPending}
      onBuy={() =>
        checkout.mutate({
          brandSlug,
          productSlug,
          affiliateUsername,
          couponCode: coupon.trim() || undefined,
        })
      }
    />
  );
}
