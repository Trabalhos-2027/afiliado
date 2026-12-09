import { visitAffiliate } from "@/lib/affiliateAttribution";
import { flushStoreEvents, trackStore } from "@/lib/storeTracking";
import { trpc } from "@/lib/trpc";
import { landingRedirectUrl } from "@shared/checkout";
import { Loader2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { useRoute } from "wouter";
import OfferLanding from "./OfferLanding";

/**
 * Link da afiliada /oferta/<marca>/<produto>?a=<usuário>&l=<link>.
 * Se o produto tem landing page cadastrada (Admin → Ofertas do checkout próprio),
 * conta o clique e leva para a landing com a afiliada e a origem do tráfego.
 * Sem landing, mostra a página de oferta de sempre (OfferLanding), sem mudança.
 */
export default function LandingGateway() {
  const [, params] = useRoute("/oferta/:brandSlug/:productSlug");
  const brandSlug = params?.brandSlug ?? "";
  const productSlug = params?.productSlug ?? "";
  const page = trpc.salesCheckout.page.useQuery(
    { brandSlug, productSlug },
    { enabled: Boolean(brandSlug && productSlug), retry: false }
  );
  const recordClick = trpc.affiliateProgram.recordClick.useMutation();
  const sent = useRef(false);

  const landingUrl = page.data?.ready && page.data.product ? page.data.landingUrl : null;

  useEffect(() => {
    if (!landingUrl || sent.current) return;
    sent.current = true;
    trackStore("product_view", page.data?.product?.id);
    flushStoreEvents();
    const search = new URLSearchParams(window.location.search);
    // quem volta sem ?a= leva para a landing a afiliada guardada nos últimos 30 dias
    const affiliate = visitAffiliate(search);
    const forward = new URLSearchParams(search);
    if (affiliate?.a && !forward.get("a")) forward.set("a", affiliate.a);
    if (affiliate?.l && !forward.get("l")) forward.set("l", String(affiliate.l));
    const destination = landingRedirectUrl(landingUrl, forward);
    const linkId = Number(search.get("l") || 0);
    const go = () => window.location.replace(destination);
    if (!linkId) {
      go();
      return;
    }
    const key = `cc-click-${linkId}`;
    let counted = false;
    try {
      counted = Boolean(sessionStorage.getItem(key));
      sessionStorage.setItem(key, "1");
    } catch {
      counted = false;
    }
    if (counted) {
      go();
      return;
    }
    // conta o clique e segue; se a contagem demorar, não segura a pessoa
    const timer = window.setTimeout(go, 1500);
    recordClick.mutate({ linkId }, { onSettled: () => {
      window.clearTimeout(timer);
      go();
    } });
  }, [landingUrl, recordClick]);

  if (page.isLoading || landingUrl) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return <OfferLanding />;
}
