/**
 * Configuração global de rastreamento.
 * - settings: pública (o site precisa ler os IDs para carregar os pixels).
 * - save: só o administrador principal.
 */
import { z } from "zod";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { getTracking, saveTracking } from "../trackingDb";

const field = z.string().trim().max(60).nullish();

export const trackingRouter = router({
  settings: publicProcedure.query(() => getTracking()),
  save: adminProcedure
    .input(
      z.object({
        gtmId: field,
        ga4Id: field,
        googleAdsId: field,
        googleAdsPurchaseLabel: field,
        metaPixelId: field,
        tiktokPixelId: field,
      })
    )
    .mutation(({ input }) => saveTracking(input)),
});
