/**
 * Checkout próprio: ofertas com comissão fixa, rascunho do checkout (carrinho abandonado)
 * e o pedido. Grava só nas tabelas novas (sales_offers, sales_product_pages,
 * sales_customers, sales_checkouts) e cria o pedido pela função que já existe
 * (createAffiliateOrder), então o webhook da InfinitePay segue igual.
 */
import { createHash, randomBytes } from "node:crypto";
import { and, asc, eq, isNull, sql, type SQL } from "drizzle-orm";
import { affiliateLinks } from "../drizzle/schema";
import { salesCheckouts } from "../drizzle/salesPanelSchema";
import { salesOffers, salesProductPages } from "../drizzle/checkoutSchema";
import { getDb } from "./db";

export const CHECKOUT_MIGRATION =
  "Execute supabase/migration_painel_vendas.sql e depois supabase/migration_checkout_proprio.sql no SQL Editor do Supabase.";

export function isCheckoutMissingTable(error: unknown) {
  const message = error instanceof Error ? `${error.message} ${String((error as { cause?: unknown }).cause ?? "")}` : String(error);
  return /42P01|does not exist/i.test(message) && /sales_|affiliate_/i.test(message);
}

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

/* ---------- ofertas ---------- */

export type OfferInput = {
  id?: number;
  brandProductId: number;
  slug: string;
  label: string;
  quantity: number;
  priceCents: number;
  compareAtCents: number | null;
  /** null = segue a comissão do Programa × quantidade. */
  commissionCents: number | null;
  shippingCents: number;
  active: boolean;
  sortOrder: number;
};

export async function listOffers(brandProductId: number, activeOnly: boolean) {
  const db = await database();
  const where = activeOnly
    ? and(eq(salesOffers.brandProductId, brandProductId), eq(salesOffers.active, true))
    : eq(salesOffers.brandProductId, brandProductId);
  return db.select().from(salesOffers).where(where).orderBy(asc(salesOffers.sortOrder), asc(salesOffers.priceCents));
}

export async function listAllOffers() {
  const db = await database();
  return db
    .select()
    .from(salesOffers)
    .orderBy(asc(salesOffers.brandProductId), asc(salesOffers.sortOrder), asc(salesOffers.priceCents));
}

export async function findOffer(brandProductId: number, slug: string) {
  const db = await database();
  const [row] = await db
    .select()
    .from(salesOffers)
    .where(and(eq(salesOffers.brandProductId, brandProductId), eq(salesOffers.slug, slug)))
    .limit(1);
  return row ?? null;
}

export async function saveOffer(input: OfferInput) {
  const db = await database();
  const values = {
    brandProductId: input.brandProductId,
    slug: input.slug,
    label: input.label,
    quantity: input.quantity,
    priceCents: input.priceCents,
    compareAtCents: input.compareAtCents,
    commissionCents: input.commissionCents,
    shippingCents: input.shippingCents,
    active: input.active,
    sortOrder: input.sortOrder,
    updatedAt: new Date(),
  };
  try {
    if (input.id) {
      const [row] = await db.update(salesOffers).set(values).where(eq(salesOffers.id, input.id)).returning();
      return row ?? null;
    }
    const [row] = await db.insert(salesOffers).values(values).returning();
    return row ?? null;
  } catch (error) {
    const message = error instanceof Error ? `${error.message} ${String((error as { cause?: unknown }).cause ?? "")}` : "";
    if (/sales_offers_product_slug_key|23505/.test(message)) {
      throw new Error("Já existe uma oferta com esse código neste produto.");
    }
    throw error;
  }
}

export async function deleteOffer(id: number) {
  const db = await database();
  await db.delete(salesOffers).where(eq(salesOffers.id, id));
}

/* ---------- página do produto (landing + GTM) ---------- */

export async function getProductPage(brandProductId: number) {
  const db = await database();
  const [row] = await db
    .select()
    .from(salesProductPages)
    .where(eq(salesProductPages.brandProductId, brandProductId))
    .limit(1);
  return row ?? null;
}

export async function listProductPages() {
  const db = await database();
  return db.select().from(salesProductPages);
}

export async function saveProductPage(input: { brandProductId: number; landingUrl: string | null; gtmId: string | null }) {
  const db = await database();
  const values = { landingUrl: input.landingUrl, gtmId: input.gtmId, updatedAt: new Date() };
  await db
    .insert(salesProductPages)
    .values({ brandProductId: input.brandProductId, ...values })
    .onConflictDoUpdate({ target: salesProductPages.brandProductId, set: values });
}

/* ---------- link da afiliada ---------- */

export async function findLink(linkId: number) {
  const db = await database();
  const [row] = await db
    .select({ id: affiliateLinks.id, userId: affiliateLinks.userId })
    .from(affiliateLinks)
    .where(eq(affiliateLinks.id, linkId))
    .limit(1);
  return row ?? null;
}

/**
 * Cliente que volta sem o link: procura o checkout mais recente (até 30 dias) com o mesmo e-mail,
 * WhatsApp ou CPF que tinha afiliada. Assim o carrinho abandonado que vira compra depois conta para ela.
 */
export async function findRecentAffiliateForCustomer(
  customer: { email?: string | null; phone?: string | null; document?: string | null },
  days = 30
) {
  const email = customer.email?.trim().toLowerCase() || null;
  const phone = customer.phone?.trim() || null;
  const document = customer.document?.trim() || null;
  if (!email && !phone && !document) return null;
  const [row] = await rows<{ affiliateUserId: number; linkId: number | null }>(sql`
    SELECT c."affiliateUserId", c."linkId"
    FROM sales_checkouts c
    LEFT JOIN sales_customers sc ON sc.id = c."customerId"
    WHERE c."affiliateUserId" IS NOT NULL
      AND c."updatedAt" > NOW() - make_interval(days => ${days})
      AND (
        (${email}::text IS NOT NULL AND lower(c."customerEmail") = ${email})
        OR (${phone}::text IS NOT NULL AND c."customerPhone" = ${phone})
        OR (${document}::text IS NOT NULL AND sc.document = ${document})
      )
    ORDER BY c."updatedAt" DESC
    LIMIT 1
  `);
  return row ? { affiliateUserId: Number(row.affiliateUserId), linkId: row.linkId == null ? null : Number(row.linkId) } : null;
}

/* ---------- checkout (rascunho e pedido) ---------- */

export type CheckoutFields = {
  brandProductId: number;
  offerLabel: string;
  quantity: number;
  amountCents: number;
  affiliateUserId: number | null;
  linkId: number | null;
  couponCode: string | null;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  shippingCep: string | null;
  shippingStreet: string | null;
  shippingNumber: string | null;
  shippingComplement: string | null;
  shippingDistrict: string | null;
  shippingCity: string | null;
  shippingState: string | null;
  marketingConsent: boolean;
  utm: Record<string, string>;
  clientSignals?: Record<string, string> | null;
};

/**
 * Grava o que a pessoa já preencheu. O mesmo "publicId" atualiza a mesma linha
 * enquanto ela não virou pedido; depois disso começa uma linha nova.
 */
export async function saveCheckout(publicId: string | null, fields: CheckoutFields, customerId: number | null = null) {
  const db = await database();
  const values = { ...fields, customerId, updatedAt: new Date() };
  if (publicId) {
    const [updated] = await db
      .update(salesCheckouts)
      .set(values)
      .where(
        and(
          eq(salesCheckouts.publicId, publicId),
          eq(salesCheckouts.brandProductId, fields.brandProductId),
          isNull(salesCheckouts.orderNsu)
        )
      )
      .returning({ id: salesCheckouts.id, publicId: salesCheckouts.publicId });
    if (updated) return updated;
  }
  const [created] = await db
    .insert(salesCheckouts)
    .values(values)
    .returning({ id: salesCheckouts.id, publicId: salesCheckouts.publicId });
  return created;
}

export async function attachOrder(checkoutId: number, orderNsu: string) {
  const db = await database();
  await db.update(salesCheckouts).set({ orderNsu, updatedAt: new Date() }).where(eq(salesCheckouts.id, checkoutId));
}

/** Cliente pelo e-mail (sem diferenciar maiúsculas). Atualiza nome, telefone e CPF. */
export async function upsertCustomer(input: { name: string; email: string; phone: string; document: string | null }) {
  const [row] = await rows<{ id: number }>(sql`
    INSERT INTO sales_customers (name, email, phone, document)
    VALUES (${input.name}, ${input.email.toLowerCase()}, ${input.phone}, ${input.document})
    ON CONFLICT (lower(email)) WHERE email IS NOT NULL
    DO UPDATE SET
      name = EXCLUDED.name,
      phone = EXCLUDED.phone,
      document = COALESCE(EXCLUDED.document, sales_customers.document),
      "updatedAt" = NOW()
    RETURNING id
  `);
  return row ? Number(row.id) : null;
}

/** Código do pedido que vai para a InfinitePay. Aleatório, para não dar para adivinhar o de outra pessoa. */
export function newOrderNsu() {
  return `cp${Date.now().toString(36)}${randomBytes(6).toString("hex")}`;
}

/* ---------- página de retorno ---------- */

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

const clean = (value: unknown) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/**
 * Dados da compradora em SHA-256, no formato da correspondência avançada da Meta
 * (em, ph, fn, ln, ct, st, zp, country). O texto puro não sai do servidor.
 */
export function hashedBuyer(raw: {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  city?: string | null;
  state?: string | null;
  cep?: string | null;
}) {
  const [first, ...rest] = clean(raw.name).split(/\s+/).filter(Boolean);
  let phone = String(raw.phone ?? "").replace(/\D/g, "");
  if (phone && phone.length <= 11) phone = `55${phone}`;
  const fields: Record<string, string> = {
    em: clean(raw.email),
    ph: phone,
    fn: first ?? "",
    ln: rest.length ? rest[rest.length - 1] : "",
    ct: clean(raw.city).replace(/[^a-z]/g, ""),
    st: clean(raw.state).replace(/[^a-z]/g, "").slice(0, 2),
    zp: String(raw.cep ?? "").replace(/\D/g, ""),
    country: "br",
  };
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(fields)) if (value) out[key] = sha256(value);
  return out;
}

export async function getReceipt(orderNsu: string) {
  const [row] = await rows(sql`
    SELECT
      o."orderNsu", o.status, o."amountCents", o."captureMethod", o."couponCode",
      p.id AS product_id, p.name AS product_name, b.name AS brand_name,
      c."offerLabel", c.quantity, c."customerName", c."customerEmail", c."customerPhone",
      c."shippingCity", c."shippingState", c."shippingCep",
      pg."gtmId"
    FROM affiliate_orders o
    JOIN brand_products p ON p.id = o."brandProductId"
    JOIN brands b ON b.id = p."brandId"
    LEFT JOIN sales_checkouts c ON c."orderNsu" = o."orderNsu"
    LEFT JOIN sales_product_pages pg ON pg."brandProductId" = o."brandProductId"
    WHERE o."orderNsu" = ${orderNsu}
    LIMIT 1
  `);
  if (!row) return null;
  return {
    orderNsu: String(row.orderNsu),
    status: String(row.status),
    amountCents: Number(row.amountCents),
    captureMethod: (row.captureMethod as string | null) ?? null,
    couponCode: (row.couponCode as string | null) ?? null,
    productId: Number(row.product_id),
    productName: String(row.product_name ?? ""),
    brandName: String(row.brand_name ?? ""),
    offerLabel: (row.offerLabel as string | null) ?? null,
    quantity: row.quantity == null ? 1 : Number(row.quantity),
    firstName: String(row.customerName ?? "").trim().split(/\s+/)[0] || null,
    gtmId: (row.gtmId as string | null) ?? null,
    userData: hashedBuyer({
      name: row.customerName as string | null,
      email: row.customerEmail as string | null,
      phone: row.customerPhone as string | null,
      city: row.shippingCity as string | null,
      state: row.shippingState as string | null,
      cep: row.shippingCep as string | null,
    }),
  };
}

/**
 * Dados crus do pedido para disparar as conversões pelo servidor (Meta/TikTok/GA4).
 * Só roda no servidor; o texto puro é usado para gerar os hashes e nunca vai ao navegador.
 */
export async function getOrderForConversions(orderNsu: string) {
  const [row] = await rows(sql`
    SELECT
      o."orderNsu", o.status, o."amountCents",
      p.name AS product_name, b.name AS brand_name,
      c."offerLabel", c.quantity,
      c."customerName", c."customerEmail", c."customerPhone",
      c."shippingCity", c."shippingState", c."shippingCep",
      c."clientSignals"
    FROM affiliate_orders o
    JOIN brand_products p ON p.id = o."brandProductId"
    JOIN brands b ON b.id = p."brandId"
    LEFT JOIN sales_checkouts c ON c."orderNsu" = o."orderNsu"
    WHERE o."orderNsu" = ${orderNsu}
    LIMIT 1
  `);
  if (!row) return null;
  const signals = (row.clientSignals as Record<string, string> | null) ?? {};
  return {
    orderNsu: String(row.orderNsu),
    status: String(row.status),
    amountCents: Number(row.amountCents),
    productName: String(row.product_name ?? ""),
    brandName: String(row.brand_name ?? ""),
    offerLabel: (row.offerLabel as string | null) ?? null,
    quantity: row.quantity == null ? 1 : Number(row.quantity),
    name: (row.customerName as string | null) ?? null,
    email: (row.customerEmail as string | null) ?? null,
    phone: (row.customerPhone as string | null) ?? null,
    city: (row.shippingCity as string | null) ?? null,
    state: (row.shippingState as string | null) ?? null,
    cep: (row.shippingCep as string | null) ?? null,
    signals,
  };
}
