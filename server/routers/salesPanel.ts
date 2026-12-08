import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { canOpenSalesPanel, salesPanelAdmins } from "../../shared/salesPanel";
import { protectedProcedure, router } from "../_core/trpc";
import {
  SALES_PANEL_MIGRATION,
  createPayout,
  deletePayout,
  deleteProductCost,
  getAffiliateRanking,
  getCommissionBalances,
  getOverview,
  getPanelStatus,
  getProductSummary,
  isMissingTable,
  listAbandoned,
  listCustomers,
  listOrders,
  listPayouts,
  productExists,
  saveProductCost,
  userExists,
} from "../salesPanelDb";

function allowed(username: string | null | undefined) {
  return canOpenSalesPanel(username, salesPanelAdmins(process.env.SALES_PANEL_ADMINS));
}

/** Só os administradores do painel de vendas (lista em shared/salesPanel.ts + SALES_PANEL_ADMINS). */
const panelProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  if (!allowed(ctx.user.username)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Você não tem acesso ao painel de vendas" });
  }
  try {
    return await next({ ctx });
  } catch (error) {
    if (isMissingTable(error)) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: SALES_PANEL_MIGRATION, cause: error });
    }
    throw error;
  }
});

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data no formato AAAA-MM-DD");

const period = z
  .object({ from: day, to: day })
  .refine(value => value.from <= value.to, { message: "A data inicial precisa vir antes da final" });

const productId = z.number().int().positive().optional();

export const salesPanelRouter = router({
  access: protectedProcedure.query(({ ctx }) => ({ allowed: allowed(ctx.user.username) })),

  status: panelProcedure.query(() => getPanelStatus()),

  overview: panelProcedure
    .input(z.object({ period, brandProductId: productId }))
    .query(({ input }) => getOverview(input.period, input.brandProductId)),

  affiliates: panelProcedure
    .input(z.object({ period, brandProductId: productId }))
    .query(({ input }) => getAffiliateRanking(input.period, input.brandProductId)),

  products: panelProcedure.input(z.object({ period })).query(({ input }) => getProductSummary(input.period)),

  orders: panelProcedure
    .input(
      z.object({
        period,
        status: z.enum(["pending", "paid", "canceled", "refunded"]).optional(),
        brandProductId: productId,
        affiliateUserId: z.number().int().positive().optional(),
        search: z.string().max(120).optional(),
      })
    )
    .query(({ input }) =>
      listOrders({
        ...input.period,
        status: input.status,
        brandProductId: input.brandProductId,
        affiliateUserId: input.affiliateUserId,
        search: input.search,
      })
    ),

  abandoned: panelProcedure
    .input(z.object({ period, brandProductId: productId }))
    .query(({ input }) => listAbandoned(input.period, input.brandProductId)),

  customers: panelProcedure
    .input(z.object({ search: z.string().max(120).optional() }))
    .query(({ input }) => listCustomers(input.search)),

  commissions: panelProcedure.query(() => getCommissionBalances()),

  payouts: panelProcedure
    .input(z.object({ userId: z.number().int().positive().optional() }))
    .query(({ input }) => listPayouts(input.userId)),

  addPayout: panelProcedure
    .input(
      z.object({
        userId: z.number().int().positive(),
        amountCents: z.number().int().positive().max(100_000_000),
        paidOn: day,
        note: z.string().trim().max(200).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!(await userExists(input.userId))) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Usuário não encontrado" });
      }
      return createPayout({ ...input, note: input.note || null, createdBy: ctx.user.id });
    }),

  deletePayout: panelProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await deletePayout(input.id);
      return { ok: true };
    }),

  saveCost: panelProcedure
    .input(
      z.object({
        id: z.number().int().positive().optional(),
        brandProductId: z.number().int().positive(),
        name: z.string().trim().min(1, "Dê um nome ao custo").max(120),
        kind: z.enum(["fixed", "percent"]),
        amountCents: z.number().int().min(0).max(100_000_000),
        percentBps: z.number().int().min(0).max(10_000),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (!(await productExists(input.brandProductId))) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Produto não encontrado" });
      }
      const row = await saveProductCost({ ...input, createdBy: ctx.user.id });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Custo não encontrado" });
      return row;
    }),

  deleteCost: panelProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await deleteProductCost(input.id);
      return { ok: true };
    }),
});
