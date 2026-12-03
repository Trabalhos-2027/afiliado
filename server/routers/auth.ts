import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  getUserByUsername,
  recordFollowerSnapshot,
  upsertCreatorProfile,
  upsertUser,
} from "../db";
import { authEmailForUsername, getSupabaseAdmin } from "../_core/supabaseAdmin";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { normalizeUsername, USERNAME_MAX, USERNAME_MIN, USERNAME_REGEX } from "../../shared/username";
import { INTEREST_KEYS } from "../../shared/brands";
import { saveUserPreferences } from "../brandsDb";

function isValidCpf(value: string) {
  const cpf = value.replace(/\D/g, "");
  if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;
  const digit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(cpf[i]) * (length + 1 - i);
    const mod = (sum * 10) % 11;
    return mod === 10 ? 0 : mod;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .transform(normalizeUsername)
    .pipe(
      z
        .string()
        .min(USERNAME_MIN, "Usuário deve ter pelo menos 3 caracteres")
        .max(USERNAME_MAX, "Usuário deve ter no máximo 30 caracteres")
        .regex(USERNAME_REGEX, "Use letras, números, ponto (.) ou _ — ex: karen.scarpelli")
    ),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
  name: z.string().min(2, "Informe seu nome"),
  cep: z.string().min(8, "CEP inválido"),
  street: z.string().min(1, "Informe o endereço"),
  number: z.string().optional(),
  neighborhood: z.string().min(1, "Informe o bairro"),
  city: z.string().min(1, "Informe a cidade"),
  state: z.string().trim().length(2, "Informe a UF").transform(value => value.toUpperCase()),
  age: z.number().int().min(18, "Para ser creator, a idade mínima é 18 anos").max(120),
  phone: z.string().trim().regex(/^\d{10,11}$/, "Informe o telefone com DDD"),
  cpf: z.string().trim().refine(isValidCpf, "CPF inválido"),
  pixKey: z.string().trim().min(5, "Informe a chave Pix").max(120),
  contactEmail: z.string().trim().email("E-mail inválido"),
  referredByUsername: z
    .string()
    .trim()
    .transform(normalizeUsername)
    .pipe(z.string().min(USERNAME_MIN).max(USERNAME_MAX).regex(USERNAME_REGEX, "Usuário de quem indicou é inválido")),
  acceptTerms: z.boolean().refine(value => value, "Aceite os termos de uso"),
  acceptAffiliate: z.boolean().refine(value => value, "Aceite o termo de afiliação"),
  acceptLgpd: z.boolean().refine(value => value, "Aceite o termo de LGPD"),
  tiktokHandle: z.string().min(1, "Informe seu @ do TikTok"),
  instagramHandle: z.string().min(1, "Informe seu @ do Instagram"),
  currentFollowers: z.number().int().min(0),
  platformObjective: z.string().min(10, "Descreva seu objetivo (mín. 10 caracteres)"),
  profileImageBase64: z.string().optional(),
  profileImageMime: z.string().optional(),
  /** Opcionais: não bloqueiam o cadastro e podem ser alterados depois. */
  interests: z.array(z.enum(INTEREST_KEYS)).max(INTEREST_KEYS.length).optional(),
  brandIds: z.array(z.number().int().positive()).max(100).optional(),
});

async function uploadAvatar(userId: string, base64: string, mime?: string) {
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  const ext = mime?.includes("png") ? "png" : "jpg";
  const path = `${userId}.${ext}`;
  const buffer = Buffer.from(base64.replace(/^data:[^;]+;base64,/, ""), "base64");
  const { error } = await admin.storage.from("avatars").upload(path, buffer, {
    contentType: mime || "image/jpeg",
    upsert: true,
  });
  if (error) {
    console.warn("[Avatar upload]", error.message);
    return null;
  }
  const { data } = admin.storage.from("avatars").getPublicUrl(path);
  return data.publicUrl;
}

export const authRouter = router({
  me: publicProcedure.query(({ ctx }) => ctx.user),

  logout: publicProcedure.mutation(({ ctx }) => {
    ctx.res.clearCookie?.("cc_session");
    return { success: true } as const;
  }),

  register: publicProcedure.input(registerSchema).mutation(async ({ input }) => {
    try {
    const admin = getSupabaseAdmin();
    if (!admin) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "Servidor sem SUPABASE_SERVICE_ROLE_KEY configurada",
      });
    }

    const existing = await getUserByUsername(input.username);
    if (existing) {
      throw new TRPCError({ code: "CONFLICT", message: "Este usuário já existe" });
    }
    if (input.referredByUsername === input.username) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "A indicação precisa ser de outra pessoa" });
    }
    const referrer = await getUserByUsername(input.referredByUsername);
    if (!referrer) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Não encontramos quem te indicou. Confira o usuário." });
    }
    const acceptedAt = new Date();

    const email = authEmailForUsername(input.username);
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        username: input.username.toLowerCase(),
        name: input.name,
      },
    });

    if (authError || !authData.user) {
      const msg = authError?.message ?? "Não foi possível criar a conta";
      if (msg.toLowerCase().includes("already") || msg.toLowerCase().includes("registered")) {
        throw new TRPCError({ code: "CONFLICT", message: "Este usuário já existe" });
      }
      throw new TRPCError({ code: "BAD_REQUEST", message: msg });
    }

    const openId = authData.user.id;
    let profileImageUrl: string | null = null;
    if (input.profileImageBase64) {
      profileImageUrl = await uploadAvatar(openId, input.profileImageBase64, input.profileImageMime);
    }

    try {
      await upsertUser({
        openId,
        username: input.username.toLowerCase(),
        name: input.name,
        email,
        loginMethod: "password",
        lastSignedIn: new Date(),
      });
    } catch (e) {
      console.warn("[Register] upsertUser failed — check DATABASE_URL e migration_auth_fields.sql:", e);
    }

    const dbUser = await getUserByUsername(input.username);
    if (dbUser) {
      try {
        await upsertCreatorProfile(dbUser.id, {
          profileImageUrl: profileImageUrl ?? undefined,
          cep: input.cep.replace(/\D/g, ""),
          street: input.street,
          number: input.number,
          neighborhood: input.neighborhood,
          city: input.city,
          state: input.state,
          age: input.age,
          tiktokHandle: input.tiktokHandle.replace(/^@/, ""),
          instagramHandle: input.instagramHandle.replace(/^@/, ""),
          platformObjective: input.platformObjective,
          phone: input.phone.replace(/\D/g, ""),
          cpf: input.cpf.replace(/\D/g, ""),
          pixKey: input.pixKey.trim(),
          contactEmail: input.contactEmail.trim().toLowerCase(),
          referredByUserId: referrer.id,
          acceptedTermsAt: acceptedAt,
          acceptedAffiliateAt: acceptedAt,
          acceptedLgpdAt: acceptedAt,
        });

        const target = 2000;
        await recordFollowerSnapshot(dbUser.id, input.currentFollowers, "manual");
      } catch (e) {
        console.warn("[Register] Profile save failed — check DATABASE_URL:", e);
      }

      // Interesses são opcionais e nunca devem impedir a criação da conta.
      if (input.interests !== undefined || input.brandIds !== undefined) {
        try {
          await saveUserPreferences(
            dbUser.id,
            Array.from(new Set(input.interests ?? [])),
            Array.from(new Set(input.brandIds ?? []))
          );
        } catch (e) {
          console.warn("[Register] Preferences save skipped (aplique migration_movimento_etapa1.sql?):", e);
        }
      }
    } else {
      console.warn("[Register] User not in DB — check DATABASE_URL and migration_auth_fields.sql");
    }

    const { data: signIn, error: signInError } = await admin.auth.signInWithPassword({
      email,
      password: input.password,
    });

    if (signInError || !signIn.session) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Conta criada, mas falha ao iniciar sessão. Faça login.",
      });
    }

    return {
      accessToken: signIn.session.access_token,
      refreshToken: signIn.session.refresh_token,
      expiresIn: signIn.session.expires_in,
    };
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      console.error("[Register]", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: error instanceof Error ? error.message : "Erro ao criar conta",
      });
    }
  }),

  legal: protectedProcedure.query(async ({ ctx }) => {
    try {
      const { getCreatorProfile } = await import("../db");
      const profile = await getCreatorProfile(ctx.user.id);
      const needsAcceptance = !profile?.acceptedTermsAt || !profile.acceptedAffiliateAt || !profile.acceptedLgpdAt;
      return { needsAcceptance };
    } catch {
      return { needsAcceptance: false };
    }
  }),

  acceptLegal: protectedProcedure
    .input(
      z.object({
        acceptTerms: z.boolean().refine(value => value, "Aceite os termos de uso"),
        acceptAffiliate: z.boolean().refine(value => value, "Aceite o termo de afiliação"),
        acceptLgpd: z.boolean().refine(value => value, "Aceite o termo de LGPD"),
      })
    )
    .mutation(async ({ ctx }) => {
      const acceptedAt = new Date();
      await upsertCreatorProfile(ctx.user.id, {
        acceptedTermsAt: acceptedAt,
        acceptedAffiliateAt: acceptedAt,
        acceptedLgpdAt: acceptedAt,
      });
      return { ok: true };
    }),

  login: publicProcedure
    .input(
      z.object({
        username: z.string().min(3),
        password: z.string().min(1),
      })
    )
    .mutation(async ({ input }) => {
      try {
      const admin = getSupabaseAdmin();
      if (!admin) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Servidor sem SUPABASE_SERVICE_ROLE_KEY configurada",
        });
      }

      const dbUser = await getUserByUsername(input.username);
      const email = dbUser?.email ?? authEmailForUsername(input.username);

      const { data, error } = await admin.auth.signInWithPassword({
        email,
        password: input.password,
      });

      if (error || !data.session) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Usuário ou senha incorretos",
        });
      }

      try {
        await upsertUser({
          openId: data.user.id,
          username: input.username.toLowerCase(),
          name: data.user.user_metadata?.name ?? dbUser?.name,
          email,
          loginMethod: "password",
          lastSignedIn: new Date(),
        });
      } catch (e) {
        console.warn("[Login] upsertUser failed:", e);
      }

      return {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresIn: data.session.expires_in,
      };
      } catch (error) {
        if (error instanceof TRPCError) throw error;
        console.error("[Login]", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Erro ao entrar. Tente novamente.",
        });
      }
    }),
});
