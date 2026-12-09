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

/**
 * Números da comunidade numa consulta só (o admin.overview antigo faz 19 consultas em paralelo
 * e, pelo pooler do Supabase, uma delas pode ficar presa e travar a página).
 * Mesmo formato de admin.overview: { platform, sections }.
 */
export async function getPlatformNumbers() {
  const [row] = await rows<Record<string, unknown>>(sql`
    SELECT
      (SELECT count(*) FROM users) AS users,
      (SELECT count(*) FROM users WHERE "lastSignedIn" >= now() - interval '15 minutes') AS online_users,
      (SELECT count(*) FROM users WHERE "createdAt" >= now() - interval '7 days') AS new_users_week,
      (SELECT count(*) FROM community_posts) AS posts,
      (SELECT count(*) FROM post_comments) AS comments,
      (SELECT count(*) FROM post_likes) AS likes,
      (SELECT count(*) FROM user_follows) AS follows,
      (SELECT count(*) FROM product_orders WHERE status::text IN ('paid', 'shipped', 'delivered')) AS paid_orders,
      (SELECT coalesce(sum("totalPrice"), 0) FROM product_orders WHERE status::text IN ('paid', 'shipped', 'delivered')) AS revenue,
      (SELECT count(*) FROM user_missions WHERE status::text = 'completed') AS missions_completed,
      (SELECT count(*) FROM user_achievements) AS achievements_unlocked,
      (SELECT count(*) FROM training_event_registrations) AS training_registrations,
      (SELECT count(*) FROM lesson_comments) AS lesson_comments,
      (SELECT count(*) FROM announcements) AS announcements,
      (SELECT coalesce(avg("currentFollowers"), 0) FROM follower_progress) AS avg_followers,
      (SELECT count(*) FROM missions) AS missions,
      (SELECT count(*) FROM courses) AS courses,
      (SELECT count(*) FROM training_events) AS training_events,
      (SELECT count(*) FROM learning_lessons) AS learning_lessons,
      (SELECT count(*) FROM community_posts WHERE channel::text = 'grupo-aberto') AS grupo_posts
  `);
  const n = (key: string) => num(row?.[key]);
  return {
    platform: {
      users: n("users"),
      onlineUsers: n("online_users"),
      newUsersWeek: n("new_users_week"),
      posts: n("posts"),
      comments: n("comments"),
      likes: n("likes"),
      follows: n("follows"),
      paidOrders: n("paid_orders"),
      revenue: n("revenue"),
      missionsCompleted: n("missions_completed"),
      achievementsUnlocked: n("achievements_unlocked"),
      trainingRegistrations: n("training_registrations"),
      lessonComments: n("lesson_comments"),
      announcements: n("announcements"),
      avgFollowers: n("avg_followers"),
    },
    sections: {
      missions: n("missions"),
      courses: n("courses"),
      trainingEvents: n("training_events"),
      learningLessons: n("learning_lessons"),
      grupoPosts: n("grupo_posts"),
    },
  };
}
