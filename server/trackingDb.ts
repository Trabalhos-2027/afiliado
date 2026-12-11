/**
 * Leitura e gravação da configuração global de rastreamento (tabela tracking_settings).
 * Linha única id = 1. Se a tabela ainda não existir, devolve tudo vazio (não quebra o site).
 */
import { eq } from "drizzle-orm";
import { trackingSettings } from "../drizzle/trackingSchema";
import { cleanTracking, EMPTY_TRACKING, type TrackingConfig } from "../shared/tracking";
import { getDb } from "./db";

export const TRACKING_MIGRATION = "Rode supabase/migration_tracking_settings.sql no banco.";

function isMissingTable(error: unknown) {
  const message = error instanceof Error ? `${error.message} ${String((error as { cause?: unknown }).cause ?? "")}` : String(error);
  return /42P01|does not exist/i.test(message) && /tracking_settings/i.test(message);
}

export async function getTracking(): Promise<TrackingConfig> {
  try {
    const db = await getDb();
    if (!db) return EMPTY_TRACKING;
    const rows = await db.select().from(trackingSettings).where(eq(trackingSettings.id, 1)).limit(1);
    const row = rows[0];
    if (!row) return EMPTY_TRACKING;
    return {
      gtmId: row.gtmId ?? null,
      ga4Id: row.ga4Id ?? null,
      googleAdsId: row.googleAdsId ?? null,
      googleAdsPurchaseLabel: row.googleAdsPurchaseLabel ?? null,
      metaPixelId: row.metaPixelId ?? null,
      tiktokPixelId: row.tiktokPixelId ?? null,
    };
  } catch (error) {
    if (isMissingTable(error)) return EMPTY_TRACKING;
    throw error;
  }
}

export async function saveTracking(input: Partial<Record<keyof TrackingConfig, string | null>>): Promise<TrackingConfig> {
  const clean = cleanTracking(input);
  const db = await getDb();
  if (!db) throw new Error("Banco indisponível");
  await db
    .insert(trackingSettings)
    .values({ id: 1, ...clean, updatedAt: new Date() })
    .onConflictDoUpdate({ target: trackingSettings.id, set: { ...clean, updatedAt: new Date() } });
  return clean;
}
