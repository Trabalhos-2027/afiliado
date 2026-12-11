/**
 * Tabelas do painel de vendas (supabase/migration_painel_vendas.sql).
 * Ficam num arquivo separado para não mexer no schema principal.
 */
import { boolean, date, integer, jsonb, pgTable, serial, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { affiliateLinks, affiliateOrders, brandProducts, users } from "./schema";

export const salesProductCosts = pgTable("sales_product_costs", {
  id: serial("id").primaryKey(),
  brandProductId: integer("brandProductId")
    .notNull()
    .references(() => brandProducts.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull(),
  kind: varchar("kind", { length: 16 }).default("fixed").notNull(),
  amountCents: integer("amountCents").default(0).notNull(),
  percentBps: integer("percentBps").default(0).notNull(),
  createdBy: integer("createdBy").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("createdAt", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).defaultNow().notNull(),
});

export const salesCommissionPayouts = pgTable("sales_commission_payouts", {
  id: serial("id").primaryKey(),
  userId: integer("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  amountCents: integer("amountCents").notNull(),
  paidOn: date("paidOn", { mode: "string" }).defaultNow().notNull(),
  note: varchar("note", { length: 200 }),
  createdBy: integer("createdBy").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("createdAt", { withTimezone: true }).defaultNow().notNull(),
});

export const salesCustomers = pgTable("sales_customers", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 160 }),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 20 }),
  document: varchar("document", { length: 14 }),
  createdAt: timestamp("createdAt", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).defaultNow().notNull(),
});

export const salesCheckouts = pgTable("sales_checkouts", {
  id: serial("id").primaryKey(),
  publicId: uuid("publicId").defaultRandom().notNull().unique(),
  brandProductId: integer("brandProductId")
    .notNull()
    .references(() => brandProducts.id, { onDelete: "restrict" }),
  offerLabel: varchar("offerLabel", { length: 120 }),
  quantity: integer("quantity").default(1).notNull(),
  amountCents: integer("amountCents").default(0).notNull(),
  affiliateUserId: integer("affiliateUserId").references(() => users.id, { onDelete: "set null" }),
  linkId: integer("linkId").references(() => affiliateLinks.id, { onDelete: "set null" }),
  couponCode: varchar("couponCode", { length: 32 }),
  customerId: integer("customerId").references(() => salesCustomers.id, { onDelete: "set null" }),
  customerName: varchar("customerName", { length: 160 }),
  customerEmail: varchar("customerEmail", { length: 320 }),
  customerPhone: varchar("customerPhone", { length: 20 }),
  shippingCep: varchar("shippingCep", { length: 9 }),
  shippingStreet: varchar("shippingStreet", { length: 200 }),
  shippingNumber: varchar("shippingNumber", { length: 20 }),
  shippingComplement: varchar("shippingComplement", { length: 120 }),
  shippingDistrict: varchar("shippingDistrict", { length: 120 }),
  shippingCity: varchar("shippingCity", { length: 120 }),
  shippingState: varchar("shippingState", { length: 2 }),
  marketingConsent: boolean("marketingConsent").default(false).notNull(),
  orderNsu: varchar("orderNsu", { length: 64 })
    .unique()
    .references(() => affiliateOrders.orderNsu, { onDelete: "set null" }),
  utm: jsonb("utm").$type<Record<string, string>>().default({}).notNull(),
  // Sinais do navegador (fbp/fbc/ttp/_ga/ip/ua) para o rastreamento pelo servidor.
  clientSignals: jsonb("clientSignals").$type<Record<string, string>>(),
  createdAt: timestamp("createdAt", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).defaultNow().notNull(),
});

export type SalesProductCost = typeof salesProductCosts.$inferSelect;
export type SalesCommissionPayout = typeof salesCommissionPayouts.$inferSelect;
export type SalesCustomer = typeof salesCustomers.$inferSelect;
export type SalesCheckout = typeof salesCheckouts.$inferSelect;
