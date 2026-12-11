import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { searchReferrers } from "../referrerSearchDb";

export const referrerSearchRouter = router({
  /** Cadastro: quem indicou, pelo nome ou pelo usuário. Sem login (a pessoa ainda não tem conta). */
  search: publicProcedure
    .input(z.object({ q: z.string().trim().min(2).max(40) }))
    .query(async ({ input }) => {
      try {
        return await searchReferrers(input.q);
      } catch (error) {
        console.error("[referrers] busca falhou:", error);
        return [];
      }
    }),
});
