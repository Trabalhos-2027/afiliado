/**
 * Configuração global de rastreamento.
 * - settings: pública (o site precisa ler os IDs para carregar os pixels).
 * - save: só o administrador principal.
 */
import { z } from "zod";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { getSecretStatus, getTracking, saveTracking } from "../trackingDb";

const field = z.string().trim().max(60).nullish();
// Tokens podem ser longos; validação de formato acontece no servidor (cleanSecretField).
const secret = z.string().trim().max(500).nullish();

export const trackingRouter = router({
  // Público: só os IDs dos pixels (o site precisa deles). Tokens nunca saem daqui.
  settings: publicProcedure.query(() => getTracking()),
  // Admin: diz quais tokens já estão configurados (nunca o valor).
  secretStatus: adminProcedure.query(() => getSecretStatus()),
  save: adminProcedure
    .input(
      z.object({
        gtmId: field,
        ga4Id: field,
        googleAdsId: field,
        googleAdsPurchaseLabel: field,
        metaPixelId: field,
        tiktokPixelId: field,
        // Segredos do server-side; em branco = mantém o token atual.
        metaAccessToken: secret,
        metaTestEventCode: secret,
        tiktokAccessToken: secret,
        ga4ApiSecret: secret,
      })
    )
    .mutation(({ input }) => saveTracking(input)),
});
