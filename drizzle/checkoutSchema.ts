/**
 * Tabelas do checkout próprio (supabase/migration_checkout_proprio.sql).
 * Ficam num arquivo separado para não alterar drizzle/schema.ts.
 */
import { boolean, integer, pgTable, serial, timestamp, unique, varchar } from "drizzle-orm/pg-core";
import { brandProducts } from "./schema";

export const salesOffers = pgTable(
  "sales_offers",
  {
    id: serial("id").primaryKey(),
    brandProductId: integer("brandProductId")
      .notNull()
      .references(() => brandProducts.id, { onDelete: "cascade" }),
    slug: varchar("slug", { length: 60 }).notNull(),
    label: varchar("label", { length: 120 }).notNull(),
    quantity: integer("quantity").default(1).notNull(),
    priceCents: integer("priceCents").notNull(),
    compareAtCents: integer("compareAtCents"),
    /** Vazio = comissão do Programa × quantidade. */
    commissionCents: integer("commissionCents"),
    shippingCents: integer("shippingCents").default(0).notNull(),
    active: boolean("active").default(true).notNull(),
    sortOrder: integer("sortOrder").default(0).notNull(),
    createdAt: timestamp("createdAt", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updatedAt", { withTimezone: true }).defaultNow().notNull(),
  },
  table => [unique("sales_offers_product_slug_key").on(table.brandProductId, table.slug)]
);

export const salesProductPages = pgTable("sales_product_pages", {
  brandProductId: integer("brandProductId")
    .primaryKey()
    .references(() => brandProducts.id, { onDelete: "cascade" }),
  landingUrl: varchar("landingUrl", { length: 500 }),
  gtmId: varchar("gtmId", { length: 20 }),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).defaultNow().notNull(),
});

export type SalesOffer = typeof salesOffers.$inferSelect;
export type SalesProductPage = typeof salesProductPages.$inferSelect;
