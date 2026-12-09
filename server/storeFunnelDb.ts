/**
 * Funil da loja: grava os passos de quem visita (store_events) e soma por período.
 * Tabela criada por supabase/migration_funil_loja.sql.
 */
import { sql, type SQL } from "drizzle-orm";
import { SALES_PANEL_TIMEZONE } from "../shared/salesPanel";
import type { FunnelCounts, StoreEvent } from "../shared/storeFunnel";
import { getDb } from "./db";

type Row = Record<string, unknown>;
type Period = { from: string; to: string };

async function rows<T extends Row>(query: SQL): Promise<T[]> {
  const db = await getDb();
  if (!db) return [];
  const result = await db.execute<T>(query);
  return Array.from(result as unknown as T[]);
}

function num(value: unknown) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function inPeriod(column: SQL, period: Period) {
  const start = sql`((${period.from}::date)::timestamp AT TIME ZONE ${SALES_PANEL_TIMEZONE})`;
  const end = sql`((${period.to}::date + 1)::timestamp AT TIME ZONE ${SALES_PANEL_TIMEZONE})`;
  return sql`(${column} >= ${start} AND ${column} < ${end})`;
}

export type StoreEventInput = {
  event: StoreEvent;
  brandProductId?: number;
  affiliate?: string;
  linkId?: number;
};

/**
 * Grava os eventos numa instrução só. Produto, afiliada e link que não existem viram vazio
 * (a afiliada sai do link quando o nome não bate, como no checkout).
 */
export async function recordStoreEvents(visitorId: string, events: StoreEventInput[]) {
  if (!events.length) return;
  const db = await getDb();
  if (!db) return;
  const values = sql.join(
    events.map(
      item =>
        sql`(${item.event}::text, ${item.brandProductId ?? null}::int, ${item.affiliate?.toLowerCase().trim() || null}::text, ${item.linkId ?? null}::int)`
    ),
    sql`, `
  );
  await db.execute(sql`
    INSERT INTO store_events ("visitorId", event, "brandProductId", "affiliateUserId", "linkId")
    SELECT ${visitorId}::uuid, v.event, bp.id, COALESCE(u.id, l."userId"), l.id
    FROM (VALUES ${values}) AS v(event, product_id, username, link_id)
    LEFT JOIN brand_products bp ON bp.id = v.product_id
    LEFT JOIN users u ON v.username IS NOT NULL AND u.username = v.username
    LEFT JOIN affiliate_links l ON l.id = v.link_id AND (u.id IS NULL OR l."userId" = u.id)
  `);
}

function distinctVisitors(event: StoreEvent) {
  return sql`COUNT(DISTINCT e."visitorId") FILTER (WHERE e.event = ${sql.raw(`'${event}'`)})`;
}

/** Pessoas (navegadores) em cada passo no período; pedidos pagos no fim. */
export async function getFunnel(period: Period, brandProductId?: number): Promise<FunnelCounts> {
  const product = brandProductId ? sql`AND e."brandProductId" = ${brandProductId}::int` : sql``;
  const paidProduct = brandProductId ? sql`AND o."brandProductId" = ${brandProductId}::int` : sql``;
  const [row] = await rows(sql`
    SELECT
      (SELECT COUNT(DISTINCT e."visitorId") FROM store_events e
        WHERE e.event = 'store_view' AND ${inPeriod(sql`e."createdAt"`, period)}) AS store_view,
      f.product_impression, f.product_view, f.checkout_view, f.checkout_typing, f.checkout_submit,
      (SELECT COUNT(*) FROM affiliate_orders o
        WHERE o.status = 'paid' AND ${inPeriod(sql`o."paidAt"`, period)} ${paidProduct}) AS paid
    FROM (
      SELECT
        ${distinctVisitors("product_impression")} AS product_impression,
        ${distinctVisitors("product_view")} AS product_view,
        ${distinctVisitors("checkout_view")} AS checkout_view,
        ${distinctVisitors("checkout_typing")} AS checkout_typing,
        ${distinctVisitors("checkout_submit")} AS checkout_submit
      FROM store_events e
      WHERE ${inPeriod(sql`e."createdAt"`, period)} ${product}
    ) f
  `);
  return {
    // a visita à loja não é de um produto só: com filtro de produto, fica de fora
    store_view: brandProductId ? null : num(row?.store_view),
    product_impression: num(row?.product_impression),
    product_view: num(row?.product_view),
    checkout_view: num(row?.checkout_view),
    checkout_typing: num(row?.checkout_typing),
    checkout_submit: num(row?.checkout_submit),
    paid: num(row?.paid),
  };
}

export type ProductFunnelRow = {
  brandProductId: number;
  name: string;
  brandName: string;
  impressions: number;
  views: number;
  checkout: number;
  typing: number;
  submit: number;
  paid: number;
};

/** O funil de cada produto no período (só produtos com algum movimento). */
export async function getFunnelByProduct(period: Period): Promise<ProductFunnelRow[]> {
  const result = await rows(sql`
    WITH ev AS (
      SELECT
        e."brandProductId" AS id,
        ${distinctVisitors("product_impression")} AS impressions,
        ${distinctVisitors("product_view")} AS views,
        ${distinctVisitors("checkout_view")} AS checkout,
        ${distinctVisitors("checkout_typing")} AS typing,
        ${distinctVisitors("checkout_submit")} AS submit
      FROM store_events e
      WHERE e."brandProductId" IS NOT NULL AND ${inPeriod(sql`e."createdAt"`, period)}
      GROUP BY e."brandProductId"
    ),
    paid AS (
      SELECT o."brandProductId" AS id, COUNT(*) AS paid
      FROM affiliate_orders o
      WHERE o.status = 'paid' AND ${inPeriod(sql`o."paidAt"`, period)}
      GROUP BY o."brandProductId"
    )
    SELECT bp.id, bp.name, b.name AS brand_name,
      COALESCE(ev.impressions, 0) AS impressions, COALESCE(ev.views, 0) AS views,
      COALESCE(ev.checkout, 0) AS checkout, COALESCE(ev.typing, 0) AS typing,
      COALESCE(ev.submit, 0) AS submit, COALESCE(paid.paid, 0) AS paid
    FROM brand_products bp
    JOIN brands b ON b.id = bp."brandId"
    LEFT JOIN ev ON ev.id = bp.id
    LEFT JOIN paid ON paid.id = bp.id
    WHERE ev.id IS NOT NULL OR paid.id IS NOT NULL
    ORDER BY COALESCE(ev.views, 0) DESC, COALESCE(ev.impressions, 0) DESC, bp.name
  `);
  return result.map(row => ({
    brandProductId: num(row.id),
    name: String(row.name ?? ""),
    brandName: String(row.brand_name ?? ""),
    impressions: num(row.impressions),
    views: num(row.views),
    checkout: num(row.checkout),
    typing: num(row.typing),
    submit: num(row.submit),
    paid: num(row.paid),
  }));
}
