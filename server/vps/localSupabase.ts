/**
 * VPS sem Supabase: o próprio servidor responde nos mesmos endereços que a Supabase usava
 * (/auth/v1 e /storage/v1). O código atual (supabase-js no site e no servidor) continua igual:
 * basta apontar VITE_SUPABASE_URL e SUPABASE_URL para o domínio da VPS.
 *
 * Só liga com AUTH_PROVIDER=local. Na Vercel/Supabase nada muda.
 *
 * Cobre só o que o sistema usa hoje: entrar com senha, renovar a sessão, ler o usuário, sair,
 * criar usuário (só o servidor), chaves públicas (JWKS), enviar arquivo (só o servidor) e
 * servir arquivo público. Cadastro aberto (/signup) não existe aqui de propósito: conta nova
 * só pelo cadastro do site, que passa pelas regras de indicação.
 *
 * Tabelas: vps/db/02_local_auth.sql (rodado sozinho na primeira chamada).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { sql, type SQL } from "drizzle-orm";
import { SignJWT, exportJWK, generateKeyPair, importJWK, jwtVerify, type JWK, type KeyLike } from "jose";
import { getDb } from "../db";
import { ENV } from "../_core/env";

const ACCESS_TTL_SECONDS = 3600;
/** dois pedidos de renovação quase juntos (duas abas) recebem sessão nova os dois */
const REFRESH_REUSE_GRACE_MS = 10_000;
const MAX_UPLOAD_BYTES = 60 * 1024 * 1024;
const LOGIN_FAILURES_LIMIT = 20;
const LOGIN_FAILURES_WINDOW_MS = 15 * 60_000;

const PUBLIC_BUCKETS = (process.env.STORAGE_PUBLIC_BUCKETS ?? "avatars,community-posts")
  .split(",")
  .map(bucket => bucket.trim())
  .filter(Boolean);
const INLINE_TYPES = /^(image\/(png|jpeg|webp|gif|avif)|video\/(mp4|webm)|application\/pdf)$/;

type Row = Record<string, unknown>;
type AuthUser = {
  id: string;
  email: string;
  encrypted_password: string;
  user_metadata: Record<string, unknown> | null;
  created_at: string | Date;
  updated_at: string | Date;
  last_sign_in_at: string | Date | null;
};

export function localSupabaseEnabled() {
  return process.env.AUTH_PROVIDER === "local";
}

function uploadsDir() {
  return path.resolve(process.env.UPLOADS_DIR || "uploads");
}

function issuer() {
  return `${ENV.supabaseUrl.replace(/\/$/, "")}/auth/v1`;
}

async function rows<T extends Row>(query: SQL): Promise<T[]> {
  const db = await getDb();
  if (!db) throw new Error("banco indisponível (DATABASE_URL)");
  const result = await db.execute<T>(query);
  return Array.from(result as unknown as T[]);
}

// ---------- preparo (tabelas e pgcrypto) ----------

let ready: Promise<SQL> | null = null;

function splitStatements(text: string) {
  return text
    .split("\n")
    .filter(line => !line.trim().startsWith("--"))
    .join("\n")
    .split(/;\s*(?:\n|$)/)
    .map(statement => statement.trim())
    .filter(Boolean);
}

/** Cria as tabelas (se faltarem) e devolve o schema onde está o pgcrypto. */
function ensureReady(): Promise<SQL> {
  ready ??= (async () => {
    const file = path.resolve(process.cwd(), "vps/db/02_local_auth.sql");
    for (const statement of splitStatements(fs.readFileSync(file, "utf8"))) {
      await rows(sql.raw(statement));
    }
    const [ext] = await rows<{ schema: string }>(sql`
      SELECT n.nspname AS schema FROM pg_extension e
      JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'pgcrypto'`);
    const schema = String(ext?.schema ?? "");
    if (!/^[a-z_][a-z0-9_]*$/.test(schema)) throw new Error("pgcrypto não encontrado");
    return sql.raw(`"${schema}"`);
  })().catch(error => {
    ready = null;
    throw error;
  });
  return ready;
}

// ---------- senhas (bcrypt pelo pgcrypto, igual à Supabase) ----------

async function hashPassword(password: string) {
  const pc = await ensureReady();
  const [row] = await rows<{ hash: string }>(sql`SELECT ${pc}.crypt(${password}, ${pc}.gen_salt('bf', 10)) AS hash`);
  return row.hash;
}

async function passwordMatches(password: string, hash: string) {
  // $2b$/$2y$ são o mesmo bcrypt; o pgcrypto só entende o prefixo $2a$
  const normalized = hash.replace(/^\$2[by]\$/, "$2a$");
  if (!normalized.startsWith("$2a$")) return false;
  try {
    const pc = await ensureReady();
    const [row] = await rows<{ ok: boolean }>(sql`SELECT ${pc}.crypt(${password}, ${normalized}) = ${normalized} AS ok`);
    return row?.ok === true;
  } catch {
    return false;
  }
}

const failures = new Map<string, number[]>();

function recentFailures(email: string) {
  const now = Date.now();
  const list = (failures.get(email) ?? []).filter(at => now - at < LOGIN_FAILURES_WINDOW_MS);
  if (list.length) failures.set(email, list);
  else failures.delete(email);
  return list;
}

function recordFailure(email: string) {
  failures.set(email, [...recentFailures(email), Date.now()]);
  if (failures.size > 5000) {
    for (const key of Array.from(failures.keys())) recentFailures(key);
  }
}

// ---------- chave e tokens ----------

type SigningKey = { kid: string; privateKey: KeyLike | Uint8Array; publicKey: KeyLike | Uint8Array; publicJwks: JWK[] };
let keyCache: SigningKey | null = null;

async function signingKey(): Promise<SigningKey> {
  if (keyCache) return keyCache;
  await ensureReady();
  const load = () =>
    rows<{ kid: string; private_jwk: JWK; public_jwk: JWK }>(
      sql`SELECT kid, private_jwk, public_jwk FROM local_auth.signing_keys ORDER BY created_at, kid`
    );
  let keys = await load();
  if (!keys.length) {
    const { privateKey, publicKey } = await generateKeyPair("ES256", { extractable: true });
    const kid = crypto.randomUUID();
    const extra = { kid, alg: "ES256", use: "sig" };
    const privateJwk = { ...(await exportJWK(privateKey)), ...extra };
    const publicJwk = { ...(await exportJWK(publicKey)), ...extra };
    await rows(sql`
      INSERT INTO local_auth.signing_keys (kid, private_jwk, public_jwk)
      SELECT ${kid}, ${JSON.stringify(privateJwk)}::jsonb, ${JSON.stringify(publicJwk)}::jsonb
      WHERE NOT EXISTS (SELECT 1 FROM local_auth.signing_keys)`);
    keys = await load();
  }
  const [first] = keys;
  keyCache = {
    kid: first.kid,
    privateKey: await importJWK(first.private_jwk, "ES256"),
    publicKey: await importJWK(first.public_jwk, "ES256"),
    publicJwks: keys.map(key => key.public_jwk),
  };
  return keyCache;
}

function sha256(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function iso(value: string | Date | null | undefined) {
  return value ? new Date(value).toISOString() : null;
}

function userJson(user: AuthUser) {
  return {
    id: user.id,
    aud: "authenticated",
    role: "authenticated",
    email: user.email,
    email_confirmed_at: iso(user.created_at),
    phone: "",
    confirmed_at: iso(user.created_at),
    last_sign_in_at: iso(user.last_sign_in_at),
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: user.user_metadata ?? {},
    identities: [],
    created_at: iso(user.created_at),
    updated_at: iso(user.updated_at),
    is_anonymous: false,
  };
}

async function issueSession(user: AuthUser, existingSessionId?: string) {
  const key = await signingKey();
  let sessionId = existingSessionId;
  if (!sessionId) {
    const [session] = await rows<{ id: string }>(
      sql`INSERT INTO local_auth.sessions (user_id) VALUES (${user.id}::uuid) RETURNING id`
    );
    sessionId = session.id;
  }
  const refreshToken = crypto.randomBytes(32).toString("base64url");
  await rows(sql`
    INSERT INTO local_auth.refresh_tokens (token_hash, session_id) VALUES (${sha256(refreshToken)}, ${sessionId}::uuid)`);
  const now = Math.floor(Date.now() / 1000);
  const accessToken = await new SignJWT({
    email: user.email,
    phone: "",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: user.user_metadata ?? {},
    role: "authenticated",
    aal: "aal1",
    amr: [{ method: "password", timestamp: now }],
    session_id: sessionId,
    is_anonymous: false,
  })
    .setProtectedHeader({ alg: "ES256", kid: key.kid, typ: "JWT" })
    .setIssuer(issuer())
    .setAudience("authenticated")
    .setSubject(user.id)
    .setIssuedAt(now)
    .setExpirationTime(now + ACCESS_TTL_SECONDS)
    .sign(key.privateKey);
  return {
    access_token: accessToken,
    token_type: "bearer",
    expires_in: ACCESS_TTL_SECONDS,
    expires_at: now + ACCESS_TTL_SECONDS,
    refresh_token: refreshToken,
    user: userJson(user),
  };
}

function bearer(req: Request) {
  const header = req.get("authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

function sameSecret(a: string, b: string) {
  const left = Buffer.from(sha256(a));
  const right = Buffer.from(sha256(b));
  return crypto.timingSafeEqual(left, right);
}

/** Pedido feito pelo próprio servidor (chave de serviço). */
function isService(req: Request) {
  const key = ENV.supabaseServiceKey;
  if (!key) return false;
  return [req.get("apikey") ?? "", bearer(req)].some(candidate => candidate !== "" && sameSecret(candidate, key));
}

async function sessionFromToken(req: Request) {
  const token = bearer(req);
  if (!token) return null;
  try {
    const key = await signingKey();
    const { payload } = await jwtVerify(token, key.publicKey, { issuer: issuer(), audience: "authenticated" });
    const sessionId = String(payload.session_id ?? "");
    const [row] = await rows<AuthUser & { revoked_at: string | null }>(sql`
      SELECT u.*, s.revoked_at FROM local_auth.users u
      JOIN local_auth.sessions s ON s.user_id = u.id
      WHERE u.id = ${String(payload.sub)}::uuid AND s.id = ${sessionId}::uuid`);
    if (!row || row.revoked_at) return null;
    return { user: row, sessionId };
  } catch {
    return null;
  }
}

function authError(res: Response, status: number, code: string, message: string) {
  res.status(status).json({ code, error_code: code, msg: message, error: code, error_description: message });
}

const wrap =
  (handler: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(error => {
      console.error("[VPS auth/storage]", error);
      if (res.headersSent) return next(error);
      authError(res, 500, "unexpected_failure", "Erro interno");
    });
  };

// ---------- /auth/v1 ----------

async function token(req: Request, res: Response) {
  const grant = String(req.query.grant_type ?? "");
  if (grant === "password") {
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    if (!email || !password) return authError(res, 400, "validation_failed", "Missing email or password");
    if (recentFailures(email).length >= LOGIN_FAILURES_LIMIT) {
      return authError(res, 429, "over_request_rate_limit", "Too many login attempts, try again later");
    }
    await ensureReady();
    const [user] = await rows<AuthUser>(sql`SELECT * FROM local_auth.users WHERE lower(email) = ${email}`);
    if (!user || !(await passwordMatches(password, user.encrypted_password))) {
      recordFailure(email);
      return authError(res, 400, "invalid_credentials", "Invalid login credentials");
    }
    failures.delete(email);
    const [updated] = await rows<AuthUser>(
      sql`UPDATE local_auth.users SET last_sign_in_at = NOW() WHERE id = ${user.id}::uuid RETURNING *`
    );
    return res.json(await issueSession(updated ?? user));
  }

  if (grant === "refresh_token") {
    const refreshToken = String(req.body?.refresh_token ?? "");
    await ensureReady();
    const [row] = await rows<{ session_id: string; user_id: string; used_at: string | null; revoked_at: string | null }>(sql`
      SELECT r.session_id, s.user_id, r.used_at, s.revoked_at
      FROM local_auth.refresh_tokens r JOIN local_auth.sessions s ON s.id = r.session_id
      WHERE r.token_hash = ${sha256(refreshToken)}`);
    if (!row || row.revoked_at) {
      return authError(res, 400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
    }
    if (row.used_at && Date.now() - new Date(row.used_at).getTime() > REFRESH_REUSE_GRACE_MS) {
      return authError(res, 400, "refresh_token_already_used", "Invalid Refresh Token: Already Used");
    }
    await rows(sql`
      UPDATE local_auth.refresh_tokens SET used_at = COALESCE(used_at, NOW()) WHERE token_hash = ${sha256(refreshToken)}`);
    await rows(sql`
      DELETE FROM local_auth.refresh_tokens
      WHERE session_id = ${row.session_id}::uuid AND used_at < NOW() - INTERVAL '1 day'`);
    const [user] = await rows<AuthUser>(sql`SELECT * FROM local_auth.users WHERE id = ${row.user_id}::uuid`);
    if (!user) return authError(res, 400, "user_not_found", "User not found");
    return res.json(await issueSession(user, row.session_id));
  }

  return authError(res, 400, "unsupported_grant_type", "Unsupported grant type");
}

async function currentUser(req: Request, res: Response) {
  const session = await sessionFromToken(req);
  if (!session) return authError(res, 401, "bad_jwt", "Invalid or expired token");
  res.json(userJson(session.user));
}

async function logout(req: Request, res: Response) {
  const session = await sessionFromToken(req);
  if (!session) return authError(res, 401, "bad_jwt", "Invalid or expired token");
  const scope = String(req.query.scope ?? "global");
  if (scope === "local") {
    await rows(sql`UPDATE local_auth.sessions SET revoked_at = NOW() WHERE id = ${session.sessionId}::uuid`);
  } else if (scope === "others") {
    await rows(sql`
      UPDATE local_auth.sessions SET revoked_at = NOW()
      WHERE user_id = ${session.user.id}::uuid AND id <> ${session.sessionId}::uuid AND revoked_at IS NULL`);
  } else {
    await rows(sql`
      UPDATE local_auth.sessions SET revoked_at = NOW() WHERE user_id = ${session.user.id}::uuid AND revoked_at IS NULL`);
  }
  res.status(204).end();
}

async function createUser(req: Request, res: Response) {
  if (!isService(req)) return authError(res, 403, "not_admin", "User not allowed");
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const password = String(req.body?.password ?? "");
  const metadata = req.body?.user_metadata && typeof req.body.user_metadata === "object" ? req.body.user_metadata : {};
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return authError(res, 400, "validation_failed", "Invalid email");
  if (password.length < 6) return authError(res, 422, "weak_password", "Password should be at least 6 characters");
  await ensureReady();
  const [exists] = await rows(sql`SELECT 1 FROM local_auth.users WHERE lower(email) = ${email}`);
  if (exists) {
    return authError(res, 422, "email_exists", "A user with this email address has already been registered");
  }
  const [user] = await rows<AuthUser>(sql`
    INSERT INTO local_auth.users (email, encrypted_password, user_metadata)
    VALUES (${email}, ${await hashPassword(password)}, ${JSON.stringify(metadata)}::jsonb)
    RETURNING *`);
  res.json(userJson(user));
}

async function jwks(_req: Request, res: Response) {
  const key = await signingKey();
  res.set("Cache-Control", "public, max-age=300").json({ keys: key.publicJwks });
}

// ---------- /storage/v1 ----------

function safeTarget(bucket: string, rawName: string) {
  const name = String(rawName ?? "").replace(/^\/+/, "");
  if (!/^[a-z0-9][a-z0-9_-]{0,62}$/.test(bucket)) return null;
  if (!name || name.includes("\0") || name.includes("\\")) return null;
  if (name.split("/").some(part => part === "" || part === "." || part === "..")) return null;
  const base = path.join(uploadsDir(), bucket);
  const file = path.resolve(base, name);
  if (!file.startsWith(base + path.sep)) return null;
  return { name, file };
}

function storageError(res: Response, status: number, error: string, message: string) {
  res.status(status).json({ statusCode: String(status), error, message });
}

async function upload(req: Request, res: Response) {
  if (!isService(req)) return storageError(res, 403, "Unauthorized", "Only the server can upload");
  const bucket = String(req.params.bucket);
  const target = safeTarget(bucket, (req.params as Record<string, string>)[0]);
  if (!target) return storageError(res, 400, "InvalidKey", "Invalid file path");
  const contentType = String(req.get("content-type") ?? "application/octet-stream").split(";")[0].trim();
  if (contentType.startsWith("multipart/")) {
    return storageError(res, 415, "UnsupportedType", "Send the file as raw bytes");
  }
  const body = req.body;
  if (!Buffer.isBuffer(body) || body.length === 0) return storageError(res, 400, "EmptyBody", "Empty file");
  const upsert = req.method === "PUT" || String(req.get("x-upsert")) === "true";
  if (!upsert && fs.existsSync(target.file)) {
    return storageError(res, 409, "Duplicate", "The resource already exists");
  }
  await fs.promises.mkdir(path.dirname(target.file), { recursive: true });
  const temp = `${target.file}.${crypto.randomUUID()}.tmp`;
  await fs.promises.writeFile(temp, body);
  await fs.promises.rename(temp, target.file);
  await ensureReady();
  await rows(sql`
    INSERT INTO local_storage.objects (bucket, name, content_type, size)
    VALUES (${bucket}, ${target.name}, ${contentType}, ${body.length})
    ON CONFLICT (bucket, name) DO UPDATE
      SET content_type = EXCLUDED.content_type, size = EXCLUDED.size, updated_at = NOW()`);
  res.json({ Key: `${bucket}/${target.name}`, Id: crypto.randomUUID() });
}

async function servePublic(req: Request, res: Response) {
  const bucket = String(req.params.bucket);
  const target = PUBLIC_BUCKETS.includes(bucket) ? safeTarget(bucket, (req.params as Record<string, string>)[0]) : null;
  if (!target || !fs.existsSync(target.file)) return storageError(res, 404, "not_found", "Object not found");
  let contentType = "";
  try {
    const [meta] = await rows<{ content_type: string | null }>(sql`
      SELECT content_type FROM local_storage.objects WHERE bucket = ${bucket} AND name = ${target.name}`);
    contentType = meta?.content_type ?? "";
  } catch {
    // sem banco ainda dá para servir pelo nome do arquivo
  }
  if (contentType) res.type(contentType);
  else res.type(path.extname(target.file) || "application/octet-stream");
  const finalType = String(res.get("Content-Type") ?? "").split(";")[0];
  res.set({
    "Cache-Control": "public, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    // o que não é imagem, vídeo ou PDF baixa em vez de abrir no site
    ...(INLINE_TYPES.test(finalType) ? {} : { "Content-Disposition": "attachment" }),
  });
  res.sendFile(target.file, { dotfiles: "deny" });
}

/** Registra /auth/v1 e /storage/v1. Não faz nada sem AUTH_PROVIDER=local. */
export function mountLocalSupabase(app: Express) {
  if (!localSupabaseEnabled()) return;
  if (!ENV.supabaseUrl || !ENV.supabaseServiceKey) {
    console.error("[VPS] AUTH_PROVIDER=local precisa de SUPABASE_URL (domínio do site) e SUPABASE_SERVICE_ROLE_KEY");
  }

  const auth = express.Router();
  auth.use(express.json({ limit: "1mb" }));
  auth.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  auth.get("/.well-known/jwks.json", wrap(jwks));
  auth.post("/token", wrap(token));
  auth.get("/user", wrap(currentUser));
  auth.post("/logout", wrap(logout));
  auth.post("/admin/users", wrap(createUser));
  auth.use((_req, res) => authError(res, 404, "not_found", "Not found"));
  app.use("/auth/v1", auth);

  const storage = express.Router();
  const raw = express.raw({ type: () => true, limit: MAX_UPLOAD_BYTES });
  storage.get("/object/public/:bucket/*", wrap(servePublic));
  storage.post("/object/:bucket/*", raw, wrap(upload));
  storage.put("/object/:bucket/*", raw, wrap(upload));
  storage.use((_req, res) => storageError(res, 404, "not_found", "Not found"));
  app.use("/storage/v1", storage);

  ensureReady()
    .then(() => signingKey())
    .then(() => console.log(`[VPS] login e arquivos locais ligados (arquivos em ${uploadsDir()})`))
    .catch(error => console.error("[VPS] falha ao preparar login/arquivos:", error));
}
