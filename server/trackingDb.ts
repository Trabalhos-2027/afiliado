/**
 * Leitura e gravação da configuração global de rastreamento (tabela tracking_settings).
 * Linha única id = 1. Se a tabela ainda não existir, devolve tudo vazio (não quebra o site).
 *
 * IDs dos pixels (TrackingConfig): públicos, o navegador precisa deles.
 * Tokens (TrackingSecrets): segredos, só o servidor lê — nunca saem para o navegador.
 */
import { eq } from "drizzle-orm";
import { trackingSettings } from "../drizzle/trackingSchema";
import {
  cleanSecretField,
  cleanTracking,
  EMPTY_SECRETS,
  EMPTY_TRACKING,
  secretStatus,
  TRACKING_SECRET_FIELDS,
  type TrackingConfig,
  type TrackingSecrets,
} from "../shared/tracking";
import { getDb } from "./db";

export const TRACKING_MIGRATION = "Rode supabase/migration_tracking_settings.sql no banco.";

function isMissingTable(error: unknown) {
  const message = error instanceof Error ? `${error.message} ${String((error as { cause?: unknown }).cause ?? "")}` : String(error);
  return /42P01|does not exist/i.test(message) && /tracking_settings/i.test(message);
}

type FullRow = {
  config: TrackingConfig;
  secrets: TrackingSecrets;
};

async function readRow(): Promise<FullRow> {
  try {
    const db = await getDb();
    if (!db) return { config: EMPTY_TRACKING, secrets: EMPTY_SECRETS };
    const rows = await db.select().from(trackingSettings).where(eq(trackingSettings.id, 1)).limit(1);
    const row = rows[0];
    if (!row) return { config: EMPTY_TRACKING, secrets: EMPTY_SECRETS };
    return {
      config: {
        gtmId: row.gtmId ?? null,
        ga4Id: row.ga4Id ?? null,
        googleAdsId: row.googleAdsId ?? null,
        googleAdsPurchaseLabel: row.googleAdsPurchaseLabel ?? null,
        metaPixelId: row.metaPixelId ?? null,
        tiktokPixelId: row.tiktokPixelId ?? null,
      },
      secrets: {
        metaAccessToken: row.metaAccessToken ?? null,
        metaTestEventCode: row.metaTestEventCode ?? null,
        tiktokAccessToken: row.tiktokAccessToken ?? null,
        ga4ApiSecret: row.ga4ApiSecret ?? null,
      },
    };
  } catch (error) {
    if (isMissingTable(error)) return { config: EMPTY_TRACKING, secrets: EMPTY_SECRETS };
    throw error;
  }
}

/** Só os IDs dos pixels (público, vai para o navegador). */
export async function getTracking(): Promise<TrackingConfig> {
  return (await readRow()).config;
}

/** IDs + tokens (só servidor — usado ao disparar as conversões). */
export async function getServerTracking(): Promise<FullRow> {
  return readRow();
}

/** Diz, para o painel, quais tokens já estão configurados (nunca o valor). */
export async function getSecretStatus(): Promise<Record<keyof TrackingSecrets, boolean>> {
  return secretStatus((await readRow()).secrets);
}

/**
 * Salva os IDs (sobrescreve) e os tokens (em branco = mantém o token atual, para
 * o painel não apagar um segredo sem querer). Só o admin principal chama isto.
 */
export async function saveTracking(
  input: Partial<Record<keyof TrackingConfig | keyof TrackingSecrets, string | null>>
): Promise<{ config: TrackingConfig; secrets: Record<keyof TrackingSecrets, boolean> }> {
  const config = cleanTracking(input);
  const db = await getDb();
  if (!db) throw new Error("Banco indisponível");

  const current = (await readRow()).secrets;
  const secrets: TrackingSecrets = { ...current };
  for (const key of TRACKING_SECRET_FIELDS) {
    const provided = input[key];
    // Só mexe no token quando o painel enviou algo (não-vazio). Em branco = mantém.
    if (provided != null && String(provided).trim() !== "") {
      const cleaned = cleanSecretField(key, String(provided));
      if (cleaned) secrets[key] = cleaned;
    }
  }

  const values = { id: 1 as const, ...config, ...secrets, updatedAt: new Date() };
  await db
    .insert(trackingSettings)
    .values(values)
    .onConflictDoUpdate({ target: trackingSettings.id, set: { ...config, ...secrets, updatedAt: new Date() } });
  return { config, secrets: secretStatus(secrets) };
}
