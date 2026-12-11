/**
 * Carrega os pixels/tags configurados no admin e marca cada visita de página.
 * Fica montado uma vez, dentro do App. Se nada estiver configurado, não faz nada.
 */
import { applyTracking, trackPageView } from "@/lib/tracking";
import { trpc } from "@/lib/trpc";
import { useEffect } from "react";
import { useLocation } from "wouter";

export function TrackingScripts() {
  const { data } = trpc.tracking.settings.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const [location] = useLocation();

  useEffect(() => {
    if (data) applyTracking(data);
  }, [data]);

  useEffect(() => {
    if (data) trackPageView(data, location);
  }, [data, location]);

  return null;
}
