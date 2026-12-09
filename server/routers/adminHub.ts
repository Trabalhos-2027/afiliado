import { z } from "zod";
import { ADMIN_PERMISSIONS } from "../../shared/adminPermissions";
import { WEEKLY_KINDS } from "../../shared/adminHub";
import { router, viewProcedure } from "../_core/trpc";
import { getFollowerTiers, getPlatformNumbers, getWeeklyCounts } from "../adminHubDb";

/** Dados novos da aba Administração unificada. Mesmo acesso das telas de números da Administração. */
export const adminHubRouter = router({
  weekly: viewProcedure(ADMIN_PERMISSIONS.ANALYTICS_VIEW)
    .input(z.object({ kind: z.enum(WEEKLY_KINDS), weeks: z.number().int().min(4).max(26).default(8) }))
    .query(({ input }) => getWeeklyCounts(input.kind, input.weeks)),

  followerTiers: viewProcedure(ADMIN_PERMISSIONS.ANALYTICS_VIEW).query(() => getFollowerTiers()),

  platform: viewProcedure(ADMIN_PERMISSIONS.ANALYTICS_VIEW).query(() => getPlatformNumbers()),
});
