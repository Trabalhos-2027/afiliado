/**
 * Configuração global de rastreamento do site (GTM, Google Analytics, Google Ads,
 * Meta Pixel e TikTok Pixel). Fica num arquivo separado para não alterar drizzle/schema.ts.
 * É uma linha única (id = 1).
 */
import { integer, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

export const trackingSettings = pgTable("tracking_settings", {
  id: integer("id").primaryKey().default(1),
  gtmId: varchar("gtmId", { length: 20 }),
  ga4Id: varchar("ga4Id", { length: 20 }),
  googleAdsId: varchar("googleAdsId", { length: 20 }),
  googleAdsPurchaseLabel: varchar("googleAdsPurchaseLabel", { length: 60 }),
  metaPixelId: varchar("metaPixelId", { length: 32 }),
  tiktokPixelId: varchar("tiktokPixelId", { length: 40 }),
  updatedAt: timestamp("updatedAt", { withTimezone: true }).defaultNow().notNull(),
});

export type TrackingSettingsRow = typeof trackingSettings.$inferSelect;
