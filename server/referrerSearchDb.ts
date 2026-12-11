import { and, asc, desc, eq, isNotNull, or, sql } from "drizzle-orm";
import { creatorProfiles, users } from "../drizzle/schema";
import { getDb } from "./db";

/** Tira acentos e deixa minúsculo: "Câmila" e "camila" viram a mesma coisa. */
export function normalizeSearch(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

const ACCENTED = "áàâãäéèêëíìîïóòôõöúùûüç";
const PLAIN = "aaaaaeeeeiiiiooooouuuuc";

/**
 * Busca quem indicou pelo nome ou pelo usuário (cadastro de creator).
 * Devolve só o que aparece na lista: nome, usuário e foto.
 */
export async function searchReferrers(query: string, limit = 8) {
  const db = await getDb();
  if (!db) return [];
  const q = normalizeSearch(query).replace(/^@/, "").replace(/[%_\\]/g, "\\$&");
  if (q.length < 2) return [];

  const name = sql`translate(lower(coalesce(${users.name}, '')), ${ACCENTED}, ${PLAIN})`;
  const username = sql`lower(${users.username})`;
  const contains = `%${q}%`;
  const starts = `${q}%`;

  return db
    .select({
      username: users.username,
      name: users.name,
      photoUrl: creatorProfiles.profileImageUrl,
    })
    .from(users)
    .leftJoin(creatorProfiles, eq(creatorProfiles.userId, users.id))
    .where(and(isNotNull(users.username), or(sql`${name} like ${contains}`, sql`${username} like ${contains}`)))
    .orderBy(
      desc(sql`(${name} like ${starts} or ${username} like ${starts})`),
      asc(users.name),
      asc(users.username)
    )
    .limit(limit);
}
