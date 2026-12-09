import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { canOpenSalesPanel, salesPanelAdmins } from "../../shared/salesPanel";
import { isVisitorId, MAX_EVENTS_PER_CALL, STORE_EVENTS } from "../../shared/storeFunnel";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { getFunnel, getFunnelByProduct, recordStoreEvents } from "../storeFunnelDb";

/** Mesmo acesso do painel de vendas (lista em shared/salesPanel.ts + SALES_PANEL_ADMINS). */
const panelProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  if (!canOpenSalesPanel(ctx.user.username, salesPanelAdmins(process.env.SALES_PANEL_ADMINS))) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Você não tem acesso ao painel de vendas" });
  }
  return next({ ctx });
});

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data no formato AAAA-MM-DD");
const period = z
  .object({ from: day, to: day })
  .refine(value => value.from <= value.to, { message: "A data inicial precisa vir antes da final" });

const eventInput = z.object({
  event: z.enum(STORE_EVENTS),
  brandProductId: z.number().int().positive().optional(),
  affiliate: z.string().trim().min(1).max(50).optional(),
  linkId: z.number().int().positive().optional(),
});

export const storeFunnelRouter = router({
  /** Chamado pela loja, página do produto e checkout. Sem login; nunca atrapalha a compra. */
  track: publicProcedure
    .input(
      z.object({
        visitorId: z.string().refine(isVisitorId, "Visitante inválido"),
        events: z.array(eventInput).min(1).max(MAX_EVENTS_PER_CALL),
      })
    )
    .mutation(async ({ input }) => {
      try {
        await recordStoreEvents(input.visitorId, input.events);
      } catch (error) {
        console.warn("[funil] não gravou eventos", error instanceof Error ? error.message : error);
      }
      return { ok: true };
    }),

  summary: panelProcedure
    .input(z.object({ period, brandProductId: z.number().int().positive().optional() }))
    .query(({ input }) => getFunnel(input.period, input.brandProductId)),

  byProduct: panelProcedure.input(z.object({ period })).query(({ input }) => getFunnelByProduct(input.period)),
});
