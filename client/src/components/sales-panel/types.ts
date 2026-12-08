import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../../server/routers";

type Outputs = inferRouterOutputs<AppRouter>["salesPanel"];

export type Overview = Outputs["overview"];
export type AffiliateRow = Outputs["affiliates"][number];
export type ProductRow = Outputs["products"][number];
export type OrderRow = Outputs["orders"][number];
export type Abandoned = Outputs["abandoned"];
export type CustomerRow = Outputs["customers"][number];
export type BalanceRow = Outputs["commissions"][number];

export type Period = { from: string; to: string };

export type PanelFilters = { period: Period; brandProductId?: number };
