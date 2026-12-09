/**
 * Consultas novas da aba Administração unificada (gráficos semanais e faixas de seguidores).
 * Só leitura; não muda nenhuma tabela.
 */
import { sql, type SQL } from "drizzle-orm";
import { FOLLOWER_GOAL, FOLLOWER_MID, type WeeklyKind } from "../shared/adminHub";
import { SALES_PANEL_TIMEZONE } from "../shared/salesPanel";
import { getDb } from "./db";

type Row = Record<string, unknown>;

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

function day(value: unknown) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? "").slice(0, 10);
}

/** Contagem por semana (segunda a domingo, horário de Brasília), das últimas `weeks` semanas. */
export async function getWeeklyCounts(kind: WeeklyKind, weeks: number) {
  const local = (column: SQL) => sql`(${column} AT TIME ZONE ${SALES_PANEL_TIMEZONE})`;
  const source =
    kind === "signups"
      ? sql`SELECT ${local(sql`u."createdAt"`)} AS at FROM users u`
      : sql`SELECT ${local(sql`m."completedAt"`)} AS at FROM user_missions m WHERE m.status = 'completed' AND m."completedAt" IS NOT NULL`;

  const result = await rows<{ week: unknown; total: unknown }>(sql`
    WITH bounds AS (
      SELECT date_trunc('week', (now() AT TIME ZONE ${SALES_PANEL_TIMEZONE}))::date AS this_week
    ),
    weeks AS (
      SELECT generate_series(
        (this_week - ${weeks - 1}::int * 7)::timestamp,
        this_week::timestamp,
        interval '1 week'
      )::date AS week
      FROM bounds
    ),
    events AS (${source})
    SELECT w.week, COUNT(e.at) AS total
    FROM weeks w
    LEFT JOIN events e ON date_trunc('week', e.at)::date = w.week
    GROUP BY w.week
    ORDER BY w.week
  `);

  return result.map(item => ({ week: day(item.week), total: num(item.total) }));
}

/** Creators por faixa de seguidores no TikTok, usando o registro mais recente de cada pessoa. */
export async function getFollowerTiers() {
  const [result] = await rows<{ at_goal: unknown; mid: unknown; low: unknown }>(sql`
    WITH latest AS (
      SELECT DISTINCT ON (f."userId") f."currentFollowers" AS followers
      FROM follower_progress f
      ORDER BY f."userId", f."lastUpdated" DESC
    )
    SELECT
      COUNT(*) FILTER (WHERE followers >= ${FOLLOWER_GOAL}) AS at_goal,
      COUNT(*) FILTER (WHERE followers >= ${FOLLOWER_MID} AND followers < ${FOLLOWER_GOAL}) AS mid,
      COUNT(*) FILTER (WHERE followers < ${FOLLOWER_MID}) AS low
    FROM latest
  `);
  return { atGoal: num(result?.at_goal), mid: num(result?.mid), low: num(result?.low) };
}
