import { trackStore } from "@/lib/storeTracking";
import type { StoreEvent } from "@shared/storeFunnel";
import { useEffect } from "react";

/** Registra o passo do funil uma vez quando a tela abre (e o produto, se houver, já carregou). */
export function useTrackStore(event: StoreEvent, brandProductId?: number | null, ready = true) {
  useEffect(() => {
    if (!ready) return;
    trackStore(event, brandProductId ?? undefined);
  }, [event, brandProductId, ready]);
}

/** Na loja: registra cada produto que aparece na tela (pelo menos metade do cartão visível). */
export function useStoreImpressions(products: readonly { id: number; brandSlug: string; slug: string }[]) {
  useEffect(() => {
    if (!products.length || typeof IntersectionObserver === "undefined") return;
    const byPath = new Map(products.map(product => [`/oferta/${product.brandSlug}/${product.slug}`, product.id]));
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          const id = byPath.get(new URL((entry.target as HTMLAnchorElement).href).pathname);
          if (id) trackStore("product_impression", id);
        }
      },
      { threshold: 0.5 }
    );
    document.querySelectorAll<HTMLAnchorElement>('a[href^="/oferta/"]').forEach(anchor => observer.observe(anchor));
    return () => observer.disconnect();
  }, [products]);
}
