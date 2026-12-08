/**
 * Consultas do painel de vendas. Só lê as tabelas do programa de afiliados
 * e grava apenas nas tabelas novas (supabase/migration_painel_vendas.sql).
 */
import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";
import { brandProducts, brands, users } from "../drizzle/schema";
import { salesCommissionPayouts, salesProductCosts } from "../drizzle/salesPanelSchema";
import { ABANDONED_AFTER_MINUTES, SALES_PANEL_TIMEZONE } from "../shared/salesPanel";
import { getDb } from "./db";

export const SALES_PANEL_MIGRATION =
  "Execute supabase/migration_painel_vendas.sql no SQL Editor do Supabase para liberar esta parte do painel.";

const REQUIRED_TABLES = {
  affiliate: ["affiliate_orders", "affiliate_order_shares", "affiliate_links", "affiliate_sale_products"],
  panel: ["sales_product_costs", "sales_commission_payouts", "sales_customers", "sales_checkouts"],
} as const;

export type Period = { from: string; to: string };

export type OrderFilters = Period & {
  status?: "pending" | "paid" | "canceled" | "refunded";
  brandProductId?: number;
  affiliateUserId?: number;
  search?: string;
};

async function database() {
  const db = await getDb();
  if (!db) throw new Error("Banco indisponível");
  return db;
}

type Row = Record<string, unknown>;

async function rows<T extends Row>(query: SQL): Promise<T[]> {
  const db = await database();
  const result = await db.execute<T>(query);
  return Array.from(result as unknown as T[]);
}

/** Somas do Postgres chegam como texto (bigint). */
function num(value: unknown) {
  if (value === null || value === undefined) return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Datas de consultas em SQL puro chegam como texto ("2026-12-08 12:42:44.29+00"). */
function when(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value;
  const parsed = new Date(String(value).replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00"));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function day(value: unknown) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? "").slice(0, 10);
}

function startOf(period: Period) {
  return sql`((${period.from}::date)::timestamp AT TIME ZONE ${SALES_PANEL_TIMEZONE})`;
}

function endOf(period: Period) {
  return sql`((${period.to}::date + 1)::timestamp AT TIME ZONE ${SALES_PANEL_TIMEZONE})`;
}

function inPeriod(column: SQL, period: Period) {
  return sql`(${column} >= ${startOf(period)} AND ${column} < ${endOf(period)})`;
}

/** Custo de um pedido: soma dos custos do produto (fixos + percentuais sobre o valor). */
const orderCost = sql`COALESCE((
  SELECT SUM(
    CASE WHEN c.kind = 'percent'
      THEN ROUND(o."amountCents" * c."percentBps" / 10000.0)
      ELSE c."amountCents"
    END
  )
  FROM sales_product_costs c
  WHERE c."brandProductId" = o."brandProductId"
), 0)`;

/** Comissões (afiliado + co-produção) de um pedido. */
const orderShares = (role?: "affiliate" | "coproducer") => sql`COALESCE((
  SELECT SUM(s."amountCents") FROM affiliate_order_shares s
  WHERE s."orderId" = o.id ${role ? sql`AND s.role = ${role}` : sql``}
), 0)`;

export async function getPanelStatus() {
  const all = [...REQUIRED_TABLES.affiliate, ...REQUIRED_TABLES.panel];
  const found = await rows<{ name: string; present: boolean }>(sql`
    SELECT name, to_regclass('public.' || name) IS NOT NULL AS present
    FROM unnest(ARRAY[${sql.join(
      all.map(table => sql`${table}`),
      sql`, `
    )}]::text[]) AS name
  `);
  const missing = new Set(found.filter(item => !item.present).map(item => item.name));
  const affiliateReady = REQUIRED_TABLES.affiliate.every(table => !missing.has(table));
  const panelReady = REQUIRED_TABLES.panel.every(table => !missing.has(table));
  return {
    affiliateReady,
    panelReady,
    message: !affiliateReady
      ? "Execute supabase/migration_affiliate_program.sql no SQL Editor do Supabase."
      : panelReady
        ? null
        : SALES_PANEL_MIGRATION,
  };
}

export async function getOverview(period: Period, brandProductId?: number) {
  const productFilter = brandProductId ? sql`AND o."brandProductId" = ${brandProductId}` : sql``;
  const [totals] = await rows(sql`
    SELECT
      COUNT(*) FILTER (WHERE o.status = 'paid' AND ${inPeriod(sql`o."paidAt"`, period)}) AS paid_orders,
      COALESCE(SUM(o."amountCents") FILTER (WHERE o.status = 'paid' AND ${inPeriod(sql`o."paidAt"`, period)}), 0) AS revenue,
      COALESCE(SUM(${orderShares("affiliate")}) FILTER (WHERE o.status = 'paid' AND ${inPeriod(sql`o."paidAt"`, period)}), 0) AS affiliate_commission,
      COALESCE(SUM(${orderShares("coproducer")}) FILTER (WHERE o.status = 'paid' AND ${inPeriod(sql`o."paidAt"`, period)}), 0) AS coproducer_commission,
      COALESCE(SUM(${orderCost}) FILTER (WHERE o.status = 'paid' AND ${inPeriod(sql`o."paidAt"`, period)}), 0) AS costs,
      COUNT(*) FILTER (WHERE ${inPeriod(sql`o."createdAt"`, period)}) AS started_orders,
      COUNT(*) FILTER (WHERE o.status = 'paid' AND ${inPeriod(sql`o."createdAt"`, period)}) AS started_paid,
      COUNT(*) FILTER (WHERE o.status = 'pending' AND ${inPeriod(sql`o."createdAt"`, period)}) AS pending_orders,
      COUNT(*) FILTER (WHERE o.status IN ('canceled', 'refunded') AND ${inPeriod(sql`o."createdAt"`, period)}) AS lost_orders,
      COUNT(*) FILTER (WHERE o.status = 'paid' AND o."affiliateUserId" IS NOT NULL AND ${inPeriod(sql`o."paidAt"`, period)}) AS affiliate_orders
    FROM affiliate_orders o
    WHERE TRUE ${productFilter}
  `);

  const daily = await rows(sql`
    SELECT
      (o."paidAt" AT TIME ZONE ${SALES_PANEL_TIMEZONE})::date AS day,
      COUNT(*) AS orders,
      COALESCE(SUM(o."amountCents"), 0) AS revenue,
      COALESCE(SUM(${orderShares()}), 0) AS commission,
      COALESCE(SUM(${orderCost}), 0) AS costs
    FROM affiliate_orders o
    WHERE o.status = 'paid' AND ${inPeriod(sql`o."paidAt"`, period)} ${productFilter}
    GROUP BY 1
    ORDER BY 1
  `);

  const [clicks] = await rows(sql`
    SELECT COALESCE(SUM(l.clicks), 0) AS clicks, COUNT(DISTINCT l."userId") AS affiliates
    FROM affiliate_links l
    ${brandProductId ? sql`WHERE l."brandProductId" = ${brandProductId}` : sql``}
  `);

  return {
    paidOrders: num(totals?.paid_orders),
    revenueCents: num(totals?.revenue),
    affiliateCommissionCents: num(totals?.affiliate_commission),
    coproducerCommissionCents: num(totals?.coproducer_commission),
    costCents: num(totals?.costs),
    startedOrders: num(totals?.started_orders),
    startedPaid: num(totals?.started_paid),
    pendingOrders: num(totals?.pending_orders),
    lostOrders: num(totals?.lost_orders),
    affiliateOrders: num(totals?.affiliate_orders),
    totalClicks: num(clicks?.clicks),
    affiliatesWithLinks: num(clicks?.affiliates),
    daily: daily.map(item => ({
      day: day(item.day),
      orders: num(item.orders),
      revenueCents: num(item.revenue),
      commissionCents: num(item.commission),
      costCents: num(item.costs),
    })),
  };
}

export async function getAffiliateRanking(period: Period, brandProductId?: number) {
  const orderProduct = brandProductId ? sql`AND o."brandProductId" = ${brandProductId}` : sql``;
  const linkProduct = brandProductId ? sql`WHERE l."brandProductId" = ${brandProductId}` : sql``;
  const result = await rows(sql`
    WITH link_stats AS (
      SELECT l."userId" AS user_id, SUM(l.clicks) AS clicks, COUNT(*) AS links
      FROM affiliate_links l
      ${linkProduct}
      GROUP BY 1
    ),
    order_stats AS (
      SELECT
        o."affiliateUserId" AS user_id,
        COUNT(*) FILTER (WHERE ${inPeriod(sql`o."createdAt"`, period)}) AS started,
        COUNT(*) FILTER (WHERE o.status = 'paid' AND ${inPeriod(sql`o."paidAt"`, period)}) AS paid,
        COALESCE(SUM(o."amountCents") FILTER (WHERE o.status = 'paid' AND ${inPeriod(sql`o."paidAt"`, period)}), 0) AS revenue,
        COUNT(*) FILTER (WHERE o.status = 'paid' AND o."couponCode" IS NOT NULL AND ${inPeriod(sql`o."paidAt"`, period)}) AS coupon_sales,
        MAX(o."paidAt") FILTER (WHERE o.status = 'paid') AS last_sale
      FROM affiliate_orders o
      WHERE o."affiliateUserId" IS NOT NULL ${orderProduct}
      GROUP BY 1
    ),
    commission_stats AS (
      SELECT s."userId" AS user_id, SUM(s."amountCents") AS commission
      FROM affiliate_order_shares s
      JOIN affiliate_orders o ON o.id = s."orderId"
      WHERE s.role = 'affiliate' AND o.status = 'paid' AND ${inPeriod(sql`o."paidAt"`, period)} ${orderProduct}
      GROUP BY 1
    )
    SELECT
      u.id, u.username, u.name,
      cp.code AS coupon_code,
      COALESCE(ls.clicks, 0) AS clicks,
      COALESCE(ls.links, 0) AS links,
      COALESCE(os.started, 0) AS started,
      COALESCE(os.paid, 0) AS paid,
      COALESCE(os.revenue, 0) AS revenue,
      COALESCE(os.coupon_sales, 0) AS coupon_sales,
      os.last_sale,
      COALESCE(cs.commission, 0) AS commission
    FROM users u
    LEFT JOIN link_stats ls ON ls.user_id = u.id
    LEFT JOIN order_stats os ON os.user_id = u.id
    LEFT JOIN commission_stats cs ON cs.user_id = u.id
    LEFT JOIN affiliate_coupons cp ON cp."userId" = u.id
    WHERE ls.user_id IS NOT NULL OR os.user_id IS NOT NULL
    ORDER BY revenue DESC, paid DESC, clicks DESC, u.id
    LIMIT 500
  `);
  return result.map(item => ({
    userId: num(item.id),
    username: (item.username as string | null) ?? null,
    name: (item.name as string | null) ?? null,
    couponCode: (item.coupon_code as string | null) ?? null,
    clicks: num(item.clicks),
    links: num(item.links),
    startedOrders: num(item.started),
    paidOrders: num(item.paid),
    revenueCents: num(item.revenue),
    couponSales: num(item.coupon_sales),
    commissionCents: num(item.commission),
    lastSaleAt: when(item.last_sale),
  }));
}

export async function getProductSummary(period: Period) {
  const products = await rows(sql`
    SELECT
      p.id, p.name, p.slug, p.status, b.name AS brand_name, b.slug AS brand_slug,
      sp."priceCents" AS price, sp."commissionCents" AS commission,
      COALESCE((SELECT SUM(cp."amountCents") FROM affiliate_coproducers cp WHERE cp."brandProductId" = p.id), 0) AS coproducer,
      COALESCE(st.paid, 0) AS paid,
      COALESCE(st.revenue, 0) AS revenue,
      COALESCE(st.commissions, 0) AS commissions,
      COALESCE(st.costs, 0) AS costs
    FROM brand_products p
    JOIN brands b ON b.id = p."brandId"
    LEFT JOIN affiliate_sale_products sp ON sp."brandProductId" = p.id
    LEFT JOIN (
      SELECT
        o."brandProductId" AS product_id,
        COUNT(*) AS paid,
        SUM(o."amountCents") AS revenue,
        SUM(${orderShares()}) AS commissions,
        SUM(${orderCost}) AS costs
      FROM affiliate_orders o
      WHERE o.status = 'paid' AND ${inPeriod(sql`o."paidAt"`, period)}
      GROUP BY 1
    ) st ON st.product_id = p.id
    WHERE p.status <> 'archived' OR st.product_id IS NOT NULL
    ORDER BY revenue DESC, b.name, p."sortOrder", p.name
  `);

  const db = await database();
  const costs = await db
    .select({
      id: salesProductCosts.id,
      brandProductId: salesProductCosts.brandProductId,
      name: salesProductCosts.name,
      kind: salesProductCosts.kind,
      amountCents: salesProductCosts.amountCents,
      percentBps: salesProductCosts.percentBps,
      updatedAt: salesProductCosts.updatedAt,
    })
    .from(salesProductCosts)
    .orderBy(asc(salesProductCosts.brandProductId), asc(salesProductCosts.id));

  return products.map(item => {
    const id = num(item.id);
    return {
      id,
      name: String(item.name ?? ""),
      slug: String(item.slug ?? ""),
      status: String(item.status ?? ""),
      brandName: String(item.brand_name ?? ""),
      brandSlug: String(item.brand_slug ?? ""),
      priceCents: item.price === null || item.price === undefined ? null : num(item.price),
      affiliateCommissionCents: item.commission === null || item.commission === undefined ? null : num(item.commission),
      coproducerCents: num(item.coproducer),
      paidOrders: num(item.paid),
      revenueCents: num(item.revenue),
      commissionCents: num(item.commissions),
      costCents: num(item.costs),
      costs: costs.filter(cost => cost.brandProductId === id),
    };
  });
}

export async function listOrders(filters: OrderFilters) {
  const conditions: SQL[] = [inPeriod(sql`o."createdAt"`, filters)];
  if (filters.status) conditions.push(sql`o.status = ${filters.status}`);
  if (filters.brandProductId) conditions.push(sql`o."brandProductId" = ${filters.brandProductId}`);
  if (filters.affiliateUserId) conditions.push(sql`o."affiliateUserId" = ${filters.affiliateUserId}`);
  const search = filters.search?.trim();
  if (search) {
    const like = `%${search.replace(/[\\%_]/g, char => `\\${char}`)}%`;
    conditions.push(sql`(
      o."orderNsu" ILIKE ${like}
      OR o."couponCode" ILIKE ${like}
      OR u.username ILIKE ${like}
      OR u.name ILIKE ${like}
      OR c."customerName" ILIKE ${like}
      OR c."customerEmail" ILIKE ${like}
      OR c."customerPhone" ILIKE ${like}
    )`);
  }
  const result = await rows(sql`
    SELECT
      o.id, o."orderNsu", o.status, o."amountCents", o."commissionCents", o."couponCode",
      o."captureMethod", o."createdAt", o."paidAt",
      p.name AS product_name, b.name AS brand_name,
      u.id AS affiliate_id, u.username AS affiliate_username, u.name AS affiliate_name,
      ${orderShares()} AS shares,
      ${orderCost} AS cost,
      c."customerName", c."customerEmail", c."customerPhone", c."offerLabel", c.quantity,
      c."shippingCep", c."shippingStreet", c."shippingNumber", c."shippingComplement",
      c."shippingDistrict", c."shippingCity", c."shippingState"
    FROM affiliate_orders o
    JOIN brand_products p ON p.id = o."brandProductId"
    JOIN brands b ON b.id = p."brandId"
    LEFT JOIN users u ON u.id = o."affiliateUserId"
    LEFT JOIN sales_checkouts c ON c."orderNsu" = o."orderNsu"
    WHERE ${sql.join(conditions, sql` AND `)}
    ORDER BY o."createdAt" DESC
    LIMIT 500
  `);
  return result.map(item => ({
    id: num(item.id),
    orderNsu: String(item.orderNsu ?? ""),
    status: String(item.status ?? ""),
    amountCents: num(item.amountCents),
    commissionCents: num(item.shares),
    costCents: num(item.cost),
    couponCode: (item.couponCode as string | null) ?? null,
    captureMethod: (item.captureMethod as string | null) ?? null,
    createdAt: when(item.createdAt) as Date,
    paidAt: when(item.paidAt),
    productName: String(item.product_name ?? ""),
    brandName: String(item.brand_name ?? ""),
    affiliate: item.affiliate_id
      ? {
          id: num(item.affiliate_id),
          username: (item.affiliate_username as string | null) ?? null,
          name: (item.affiliate_name as string | null) ?? null,
        }
      : null,
    customer: item.customerName || item.customerEmail || item.customerPhone
      ? {
          name: (item.customerName as string | null) ?? null,
          email: (item.customerEmail as string | null) ?? null,
          phone: (item.customerPhone as string | null) ?? null,
        }
      : null,
    offerLabel: (item.offerLabel as string | null) ?? null,
    quantity: item.quantity === null || item.quantity === undefined ? null : num(item.quantity),
    shipping: item.shippingCep
      ? {
          cep: String(item.shippingCep ?? ""),
          street: (item.shippingStreet as string | null) ?? null,
          number: (item.shippingNumber as string | null) ?? null,
          complement: (item.shippingComplement as string | null) ?? null,
          district: (item.shippingDistrict as string | null) ?? null,
          city: (item.shippingCity as string | null) ?? null,
          state: (item.shippingState as string | null) ?? null,
        }
      : null,
  }));
}

export async function listAbandoned(period: Period, brandProductId?: number, olderThanMinutes = ABANDONED_AFTER_MINUTES) {
  const cutoff = sql`(NOW() - make_interval(mins => ${olderThanMinutes}))`;
  const cartProduct = brandProductId ? sql`AND c."brandProductId" = ${brandProductId}` : sql``;
  const orderProduct = brandProductId ? sql`AND o."brandProductId" = ${brandProductId}` : sql``;
  const carts = await rows(sql`
    SELECT
      c.id, c."createdAt", c."updatedAt", c."customerName", c."customerEmail", c."customerPhone",
      c."marketingConsent", c."offerLabel", c.quantity, c."amountCents", c."couponCode",
      c."shippingCity", c."shippingState",
      p.name AS product_name, b.name AS brand_name,
      u.username AS affiliate_username, u.name AS affiliate_name,
      o.status AS order_status
    FROM sales_checkouts c
    JOIN brand_products p ON p.id = c."brandProductId"
    JOIN brands b ON b.id = p."brandId"
    LEFT JOIN users u ON u.id = c."affiliateUserId"
    LEFT JOIN affiliate_orders o ON o."orderNsu" = c."orderNsu"
    WHERE (o.status IS NULL OR o.status <> 'paid')
      AND c."updatedAt" < ${cutoff}
      AND (c."customerEmail" IS NOT NULL OR c."customerPhone" IS NOT NULL)
      AND ${inPeriod(sql`c."createdAt"`, period)}
      ${cartProduct}
    ORDER BY c."updatedAt" DESC
    LIMIT 500
  `);

  const unpaid = await rows(sql`
    SELECT
      o.id, o."orderNsu", o."createdAt", o."amountCents", o."couponCode",
      p.name AS product_name, b.name AS brand_name,
      u.username AS affiliate_username, u.name AS affiliate_name
    FROM affiliate_orders o
    JOIN brand_products p ON p.id = o."brandProductId"
    JOIN brands b ON b.id = p."brandId"
    LEFT JOIN users u ON u.id = o."affiliateUserId"
    WHERE o.status = 'pending'
      AND o."createdAt" < ${cutoff}
      AND ${inPeriod(sql`o."createdAt"`, period)}
      AND NOT EXISTS (SELECT 1 FROM sales_checkouts c WHERE c."orderNsu" = o."orderNsu")
      ${orderProduct}
    ORDER BY o."createdAt" DESC
    LIMIT 500
  `);

  const affiliate = (item: Row) =>
    item.affiliate_username || item.affiliate_name
      ? { username: (item.affiliate_username as string | null) ?? null, name: (item.affiliate_name as string | null) ?? null }
      : null;

  return {
    olderThanMinutes,
    carts: carts.map(item => ({
      id: num(item.id),
      createdAt: when(item.createdAt) as Date,
      updatedAt: when(item.updatedAt) as Date,
      customerName: (item.customerName as string | null) ?? null,
      customerEmail: (item.customerEmail as string | null) ?? null,
      customerPhone: (item.customerPhone as string | null) ?? null,
      marketingConsent: Boolean(item.marketingConsent),
      offerLabel: (item.offerLabel as string | null) ?? null,
      quantity: num(item.quantity) || 1,
      amountCents: num(item.amountCents),
      couponCode: (item.couponCode as string | null) ?? null,
      city: (item.shippingCity as string | null) ?? null,
      state: (item.shippingState as string | null) ?? null,
      productName: String(item.product_name ?? ""),
      brandName: String(item.brand_name ?? ""),
      affiliate: affiliate(item),
      orderStatus: (item.order_status as string | null) ?? null,
    })),
    unpaidOrders: unpaid.map(item => ({
      id: num(item.id),
      orderNsu: String(item.orderNsu ?? ""),
      createdAt: when(item.createdAt) as Date,
      amountCents: num(item.amountCents),
      couponCode: (item.couponCode as string | null) ?? null,
      productName: String(item.product_name ?? ""),
      brandName: String(item.brand_name ?? ""),
      affiliate: affiliate(item),
    })),
  };
}

export async function listCustomers(search?: string) {
  const term = search?.trim();
  const like = term ? `%${term.replace(/[\\%_]/g, char => `\\${char}`)}%` : null;
  const result = await rows(sql`
    WITH stats AS (
      SELECT
        c."customerId" AS customer_id,
        COUNT(*) AS checkouts,
        COUNT(*) FILTER (WHERE o.status = 'paid') AS orders,
        COALESCE(SUM(o."amountCents") FILTER (WHERE o.status = 'paid'), 0) AS spent,
        MAX(o."paidAt") FILTER (WHERE o.status = 'paid') AS last_purchase,
        MAX(c."updatedAt") AS last_activity,
        BOOL_OR(c."marketingConsent") AS consent,
        (ARRAY_AGG(c."affiliateUserId" ORDER BY c."createdAt") FILTER (WHERE c."affiliateUserId" IS NOT NULL))[1] AS first_affiliate,
        (ARRAY_AGG(c."shippingCity" || '/' || c."shippingState" ORDER BY c."updatedAt" DESC) FILTER (WHERE c."shippingCity" IS NOT NULL))[1] AS city
      FROM sales_checkouts c
      LEFT JOIN affiliate_orders o ON o."orderNsu" = c."orderNsu"
      WHERE c."customerId" IS NOT NULL
      GROUP BY 1
    )
    SELECT
      sc.id, sc.name, sc.email, sc.phone, sc."createdAt",
      COALESCE(st.checkouts, 0) AS checkouts,
      COALESCE(st.orders, 0) AS orders,
      COALESCE(st.spent, 0) AS spent,
      st.last_purchase, st.last_activity, COALESCE(st.consent, FALSE) AS consent, st.city,
      u.username AS affiliate_username, u.name AS affiliate_name
    FROM sales_customers sc
    LEFT JOIN stats st ON st.customer_id = sc.id
    LEFT JOIN users u ON u.id = st.first_affiliate
    ${like ? sql`WHERE sc.name ILIKE ${like} OR sc.email ILIKE ${like} OR sc.phone ILIKE ${like}` : sql``}
    ORDER BY COALESCE(st.last_activity, sc."createdAt") DESC
    LIMIT 1000
  `);
  return result.map(item => ({
    id: num(item.id),
    name: (item.name as string | null) ?? null,
    email: (item.email as string | null) ?? null,
    phone: (item.phone as string | null) ?? null,
    createdAt: when(item.createdAt) as Date,
    checkouts: num(item.checkouts),
    paidOrders: num(item.orders),
    spentCents: num(item.spent),
    lastPurchaseAt: when(item.last_purchase),
    lastActivityAt: when(item.last_activity),
    marketingConsent: Boolean(item.consent),
    city: (item.city as string | null) ?? null,
    affiliate:
      item.affiliate_username || item.affiliate_name
        ? { username: (item.affiliate_username as string | null) ?? null, name: (item.affiliate_name as string | null) ?? null }
        : null,
  }));
}

export async function getCommissionBalances() {
  const result = await rows(sql`
    WITH earned AS (
      SELECT
        s."userId" AS user_id,
        COALESCE(SUM(s."amountCents") FILTER (WHERE s.role = 'affiliate'), 0) AS affiliate,
        COALESCE(SUM(s."amountCents") FILTER (WHERE s.role = 'coproducer'), 0) AS coproducer,
        COUNT(DISTINCT s."orderId") AS orders
      FROM affiliate_order_shares s
      JOIN affiliate_orders o ON o.id = s."orderId"
      WHERE o.status = 'paid'
      GROUP BY 1
    ),
    paid AS (
      SELECT "userId" AS user_id, SUM("amountCents") AS total, MAX("paidOn") AS last_paid
      FROM sales_commission_payouts
      GROUP BY 1
    )
    SELECT
      u.id, u.username, u.name,
      COALESCE(e.affiliate, 0) AS affiliate,
      COALESCE(e.coproducer, 0) AS coproducer,
      COALESCE(e.orders, 0) AS orders,
      COALESCE(p.total, 0) AS paid,
      p.last_paid
    FROM users u
    LEFT JOIN earned e ON e.user_id = u.id
    LEFT JOIN paid p ON p.user_id = u.id
    WHERE e.user_id IS NOT NULL OR p.user_id IS NOT NULL
    ORDER BY (COALESCE(e.affiliate, 0) + COALESCE(e.coproducer, 0) - COALESCE(p.total, 0)) DESC, u.id
  `);
  return result.map(item => {
    const earned = num(item.affiliate) + num(item.coproducer);
    const paid = num(item.paid);
    return {
      userId: num(item.id),
      username: (item.username as string | null) ?? null,
      name: (item.name as string | null) ?? null,
      affiliateCents: num(item.affiliate),
      coproducerCents: num(item.coproducer),
      earnedCents: earned,
      paidOrders: num(item.orders),
      paidOutCents: paid,
      balanceCents: earned - paid,
      lastPaidOn: item.last_paid ? day(item.last_paid) : null,
    };
  });
}

export async function listPayouts(userId?: number) {
  const db = await database();
  return db
    .select({
      id: salesCommissionPayouts.id,
      userId: salesCommissionPayouts.userId,
      username: users.username,
      name: users.name,
      amountCents: salesCommissionPayouts.amountCents,
      paidOn: salesCommissionPayouts.paidOn,
      note: salesCommissionPayouts.note,
      createdAt: salesCommissionPayouts.createdAt,
    })
    .from(salesCommissionPayouts)
    .innerJoin(users, eq(users.id, salesCommissionPayouts.userId))
    .where(userId ? eq(salesCommissionPayouts.userId, userId) : undefined)
    .orderBy(desc(salesCommissionPayouts.paidOn), desc(salesCommissionPayouts.id))
    .limit(500);
}

export async function createPayout(input: {
  userId: number;
  amountCents: number;
  paidOn: string;
  note: string | null;
  createdBy: number;
}) {
  const db = await database();
  const [row] = await db.insert(salesCommissionPayouts).values(input).returning();
  return row;
}

export async function deletePayout(id: number) {
  const db = await database();
  await db.delete(salesCommissionPayouts).where(eq(salesCommissionPayouts.id, id));
}

export async function productExists(brandProductId: number) {
  const db = await database();
  const [row] = await db
    .select({ id: brandProducts.id })
    .from(brandProducts)
    .innerJoin(brands, eq(brands.id, brandProducts.brandId))
    .where(eq(brandProducts.id, brandProductId))
    .limit(1);
  return Boolean(row);
}

export async function userExists(userId: number) {
  const db = await database();
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
  return Boolean(row);
}

export async function saveProductCost(input: {
  id?: number;
  brandProductId: number;
  name: string;
  kind: "fixed" | "percent";
  amountCents: number;
  percentBps: number;
  createdBy: number;
}) {
  const db = await database();
  const values = {
    brandProductId: input.brandProductId,
    name: input.name,
    kind: input.kind,
    amountCents: input.kind === "fixed" ? input.amountCents : 0,
    percentBps: input.kind === "percent" ? input.percentBps : 0,
  };
  if (input.id) {
    const [row] = await db
      .update(salesProductCosts)
      .set({ ...values, updatedAt: new Date() })
      .where(and(eq(salesProductCosts.id, input.id), eq(salesProductCosts.brandProductId, input.brandProductId)))
      .returning();
    return row ?? null;
  }
  const [row] = await db
    .insert(salesProductCosts)
    .values({ ...values, createdBy: input.createdBy })
    .returning();
  return row ?? null;
}

export async function deleteProductCost(id: number) {
  const db = await database();
  await db.delete(salesProductCosts).where(eq(salesProductCosts.id, id));
}

/** Tabela que falta ou coluna inexistente: o painel mostra o aviso da migration. */
export function isMissingTable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const code = (error as { code?: string } | null)?.code;
  return code === "42P01" || /relation .* does not exist/i.test(message);
}
