import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { ADMIN_PERMISSIONS } from "../../shared/adminPermissions";
import {
  BRAZIL_STATES,
  checkoutOffers,
  formatCep,
  isFullName,
  isSafeLandingUrl,
  isValidCep,
  isValidCpf,
  isValidEmail,
  isValidGtmId,
  isValidPhone,
  normalizePhone,
  offerCommissionCents,
  offerTotalCents,
  onlyDigits,
  slugify,
} from "../../shared/checkout";
import { ENV } from "../_core/env";
import { createInfinitePayLink, isInfinitePayConfigured } from "../_core/infinitepay";
import { permissionProcedure, publicProcedure, router, viewProcedure } from "../_core/trpc";
import { createAffiliateOrder, findCoupon, findUserIdByUsername, getPublishedSale } from "../affiliateProgramDb";
import {
  CHECKOUT_MIGRATION,
  attachOrder,
  deleteOffer,
  findLink,
  findRecentAffiliateForCustomer,
  getProductPage,
  getReceipt,
  isCheckoutMissingTable,
  listAllOffers,
  listOffers,
  listProductPages,
  newOrderNsu,
  saveCheckout,
  saveOffer,
  saveProductPage,
  upsertCustomer,
  type CheckoutFields,
} from "../checkoutDb";

const viewStaff = viewProcedure([ADMIN_PERMISSIONS.BRANDS_MANAGE, ADMIN_PERMISSIONS.CAMPAIGNS_MANAGE]);
const staff = permissionProcedure([ADMIN_PERMISSIONS.BRANDS_MANAGE, ADMIN_PERMISSIONS.CAMPAIGNS_MANAGE]);

/** Erro de tabela que falta vira um aviso com a migração; o resto segue como está. */
function rethrow(error: unknown): never {
  if (error instanceof TRPCError) throw error;
  if (isCheckoutMissingTable(error)) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: CHECKOUT_MIGRATION, cause: error });
  }
  const message = error instanceof Error ? error.message : "Não foi possível concluir";
  throw new TRPCError({ code: "BAD_REQUEST", message, cause: error });
}

const slug = z.string().trim().min(1).max(80);
const optionalText = (max: number) => z.string().trim().max(max).optional();

const target = z.object({
  brandSlug: slug,
  productSlug: slug,
  offerSlug: slug,
  affiliateUsername: z.string().trim().min(1).max(50).optional(),
  linkId: z.number().int().positive().optional(),
  couponCode: z.string().trim().min(4).max(32).optional(),
  utm: z.record(z.string().max(40), z.string().max(200)).default({}),
});

const draftInput = target.extend({
  publicId: z.string().uuid().optional(),
  name: optionalText(160),
  email: optionalText(320),
  phone: optionalText(20),
  cep: optionalText(9),
  street: optionalText(200),
  number: optionalText(20),
  complement: optionalText(120),
  district: optionalText(120),
  city: optionalText(120),
  state: optionalText(2),
  marketingConsent: z.boolean().default(false),
});

const signalsInput = z
  .object({
    fbp: z.string().trim().max(120),
    fbc: z.string().trim().max(200),
    ttp: z.string().trim().max(120),
    ttclid: z.string().trim().max(200),
    gaClientId: z.string().trim().max(64),
    ua: z.string().trim().max(400),
  })
  .partial()
  .optional();

/** Monta os sinais do navegador + IP do comprador, sem campos vazios. */
function buildClientSignals(
  signals: z.infer<typeof signalsInput>,
  ip: string | null
): Record<string, string> | null {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(signals ?? {})) {
    const v = String(value ?? "").trim();
    if (v) out[key] = v;
  }
  if (ip) out.ip = ip;
  return Object.keys(out).length ? out : null;
}

/** IP do comprador atrás do proxy (Traefik/Coolify). */
function clientIp(ctx: { req: { headers: Record<string, string | string[] | undefined> } }): string | null {
  const fwd = ctx.req.headers["x-forwarded-for"];
  const raw = Array.isArray(fwd) ? fwd[0] : fwd;
  const first = (raw ?? "").split(",")[0].trim();
  if (first) return first;
  const real = ctx.req.headers["x-real-ip"];
  const realStr = Array.isArray(real) ? real[0] : real;
  return (realStr ?? "").trim() || null;
}

const startInput = target.extend({
  publicId: z.string().uuid().optional(),
  signals: signalsInput,
  name: z.string().trim().max(160).refine(isFullName, "Escreva nome e sobrenome"),
  email: z.string().trim().max(320).refine(isValidEmail, "E-mail inválido"),
  phone: z.string().trim().max(20).refine(isValidPhone, "WhatsApp com DDD inválido"),
  document: z.string().trim().max(14).refine(isValidCpf, "CPF inválido"),
  cep: z.string().trim().max(9).refine(isValidCep, "CEP inválido"),
  street: z.string().trim().min(2, "Preencha a rua").max(200),
  number: z.string().trim().min(1, "Preencha o número").max(20),
  complement: optionalText(120),
  district: z.string().trim().min(2, "Preencha o bairro").max(120),
  city: z.string().trim().min(2, "Preencha a cidade").max(120),
  state: z
    .string()
    .trim()
    .transform(value => value.toUpperCase())
    .refine(value => (BRAZIL_STATES as readonly string[]).includes(value), "Estado inválido"),
  marketingConsent: z.boolean().default(false),
});

/** Produto publicado + oferta ativa (a cadastrada ou, sem nenhuma, a automática do produto). */
async function loadOffer(brandSlug: string, productSlug: string, offerSlug: string) {
  const found = await getPublishedSale(brandSlug, productSlug);
  if (!found.ready) throw new TRPCError({ code: "PRECONDITION_FAILED", message: found.message ?? "Catálogo indisponível" });
  const product = found.product;
  if (!product) throw new TRPCError({ code: "NOT_FOUND", message: "Produto indisponível" });
  const offer = checkoutOffers(await listOffers(product.id, true), product).find(item => item.slug === offerSlug);
  if (!offer) throw new TRPCError({ code: "NOT_FOUND", message: "Essa oferta não está mais disponível" });
  return { product, offer };
}

/**
 * Quem leva a comissão: o usuário do link (?a=, ou o guardado no navegador por 30 dias), senão o dono do
 * link (?l=), senão o dono do cupom, senão a afiliada do último checkout da mesma cliente (e-mail, WhatsApp
 * ou CPF) nos últimos 30 dias.
 */
async function resolveAffiliate(
  input: { affiliateUsername?: string; linkId?: number; couponCode?: string },
  strictCoupon: boolean,
  customer?: { email?: string | null; phone?: string | null; document?: string | null }
) {
  let affiliateUserId = input.affiliateUsername ? await findUserIdByUsername(input.affiliateUsername) : null;
  let linkId: number | null = null;
  if (input.linkId) {
    const link = await findLink(input.linkId);
    if (link && (!affiliateUserId || link.userId === affiliateUserId)) {
      linkId = link.id;
      affiliateUserId = affiliateUserId ?? link.userId;
    }
  }
  let couponCode: string | null = null;
  let discountPercent = 0;
  if (input.couponCode) {
    const coupon = await findCoupon(input.couponCode);
    if (coupon) {
      couponCode = coupon.code;
      discountPercent = coupon.discountPercent;
      affiliateUserId = affiliateUserId ?? coupon.userId;
    } else if (strictCoupon) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Cupom não encontrado." });
    }
  }
  if (!affiliateUserId && customer) {
    const returning = await findRecentAffiliateForCustomer(customer);
    if (returning) {
      affiliateUserId = returning.affiliateUserId;
      linkId = linkId ?? returning.linkId;
    }
  }
  return { affiliateUserId, linkId, couponCode, discountPercent };
}

const orNull = (value: string | undefined | null) => (value && value.trim() ? value.trim() : null);

export const salesCheckoutRouter = router({
  /** Página do checkout: produto, ofertas ativas e o GTM do produto. Não mostra a comissão. */
  page: publicProcedure.input(z.object({ brandSlug: slug, productSlug: slug })).query(async ({ input }) => {
    const found = await getPublishedSale(input.brandSlug, input.productSlug);
    if (!found.ready) return { ready: false as const, message: found.message ?? "Catálogo indisponível" };
    const product = found.product;
    if (!product) return { ready: true as const, product: null, offers: [], landingUrl: null, gtmId: null };
    try {
      const [offers, page] = await Promise.all([listOffers(product.id, true), getProductPage(product.id)]);
      return {
        ready: true as const,
        product: {
          id: product.id,
          name: product.name,
          slug: product.slug,
          brandName: product.brandName,
          brandSlug: product.brandSlug,
          imageUrl: product.imageUrls?.[0] ?? null,
          logoUrl: product.logoUrl,
          accentColor: product.accentColor,
        },
        offers: checkoutOffers(offers, product).map(offer => ({
          slug: offer.slug,
          label: offer.label,
          quantity: offer.quantity,
          priceCents: offer.priceCents,
          compareAtCents: offer.compareAtCents,
          shippingCents: offer.shippingCents,
        })),
        landingUrl: page?.landingUrl ?? null,
        gtmId: page?.gtmId ?? null,
      };
    } catch (error) {
      if (isCheckoutMissingTable(error)) return { ready: false as const, message: CHECKOUT_MIGRATION };
      throw error;
    }
  }),

  /** Desconto do cupom, para mostrar o total antes de pagar. */
  coupon: publicProcedure.input(z.object({ code: z.string().trim().min(4).max(32) })).query(async ({ input }) => {
    const coupon = await findCoupon(input.code);
    return coupon ? { code: coupon.code, discountPercent: coupon.discountPercent } : null;
  }),

  /**
   * Rascunho: grava o que já foi preenchido assim que há e-mail ou WhatsApp.
   * É o que aparece em "Carrinhos abandonados" se a pessoa não pagar.
   */
  draft: publicProcedure.input(draftInput).mutation(async ({ input }) => {
    const email = input.email && isValidEmail(input.email) ? input.email.toLowerCase() : null;
    const phone = input.phone && isValidPhone(input.phone) ? normalizePhone(input.phone) : null;
    if (!email && !phone) return { publicId: input.publicId ?? null };
    try {
      const { product, offer } = await loadOffer(input.brandSlug, input.productSlug, input.offerSlug);
      const who = await resolveAffiliate(input, false, { email, phone });
      const fields: CheckoutFields = {
        brandProductId: product.id,
        offerLabel: offer.label,
        quantity: offer.quantity,
        amountCents: offerTotalCents(offer, who.discountPercent),
        affiliateUserId: who.affiliateUserId,
        linkId: who.linkId,
        couponCode: who.couponCode,
        customerName: orNull(input.name),
        customerEmail: email,
        customerPhone: phone,
        shippingCep: input.cep && isValidCep(input.cep) ? formatCep(input.cep) : null,
        shippingStreet: orNull(input.street),
        shippingNumber: orNull(input.number),
        shippingComplement: orNull(input.complement),
        shippingDistrict: orNull(input.district),
        shippingCity: orNull(input.city),
        shippingState: orNull(input.state)?.toUpperCase().slice(0, 2) ?? null,
        marketingConsent: input.marketingConsent,
        utm: input.utm,
      };
      const saved = await saveCheckout(input.publicId ?? null, fields);
      return { publicId: saved?.publicId ?? null };
    } catch (error) {
      rethrow(error);
    }
  }),

  /** Fecha o checkout: grava cliente e checkout, cria o pedido e o link de pagamento da InfinitePay. */
  start: publicProcedure.input(startInput).mutation(async ({ input, ctx }) => {
    if (!isInfinitePayConfigured()) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "Pagamento ainda não configurado. Defina INFINITEPAY_HANDLE no servidor.",
      });
    }
    try {
      const { product, offer } = await loadOffer(input.brandSlug, input.productSlug, input.offerSlug);
      const email = input.email.toLowerCase();
      const phone = normalizePhone(input.phone);
      const who = await resolveAffiliate(input, true, { email, phone, document: onlyDigits(input.document) });
      const amountCents = offerTotalCents(offer, who.discountPercent);
      if (amountCents < 100) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "O desconto desse cupom passa do preço da oferta." });
      }
      const customerId = await upsertCustomer({
        name: input.name,
        email,
        phone,
        document: onlyDigits(input.document),
      });
      const checkout = await saveCheckout(
        input.publicId ?? null,
        {
          brandProductId: product.id,
          offerLabel: offer.label,
          quantity: offer.quantity,
          amountCents,
          affiliateUserId: who.affiliateUserId,
          linkId: who.linkId,
          couponCode: who.couponCode,
          customerName: input.name,
          customerEmail: email,
          customerPhone: phone,
          shippingCep: formatCep(input.cep),
          shippingStreet: input.street,
          shippingNumber: input.number,
          shippingComplement: orNull(input.complement),
          shippingDistrict: input.district,
          shippingCity: input.city,
          shippingState: input.state,
          marketingConsent: input.marketingConsent,
          utm: input.utm,
          clientSignals: buildClientSignals(input.signals, clientIp(ctx)),
        },
        customerId
      );
      if (!checkout) throw new Error("Não foi possível salvar o checkout.");

      const orderNsu = newOrderNsu();
      const url = await createInfinitePayLink({
        orderNsu,
        description: `${product.name} - ${offer.label}`.slice(0, 120),
        priceCents: amountCents,
        redirectUrl: `${ENV.appUrl}/compra/retorno`,
        webhookUrl: `${ENV.appUrl}/api/infinitepay/webhook`,
        buyer: {
          name: input.name,
          email,
          phone,
          address: {
            cep: input.cep,
            street: input.street,
            number: input.number,
            neighborhood: input.district,
            city: input.city,
            state: input.state,
            complement: orNull(input.complement),
          },
        },
      });
      await createAffiliateOrder({
        orderNsu,
        brandProductId: product.id,
        affiliateUserId: who.affiliateUserId,
        amountCents,
        commissionCents: who.affiliateUserId ? offerCommissionCents(offer, product.commissionCents) : 0,
        checkoutUrl: url,
        couponCode: who.couponCode,
      });
      await attachOrder(checkout.id, orderNsu);
      return { url, orderNsu };
    } catch (error) {
      rethrow(error);
    }
  }),

  /** Resumo do pedido para a página de retorno: valor, oferta e dados em SHA-256 para o pixel. */
  receipt: publicProcedure.input(z.object({ orderNsu: z.string().min(4).max(64) })).query(async ({ input }) => {
    try {
      return await getReceipt(input.orderNsu);
    } catch (error) {
      if (isCheckoutMissingTable(error)) return null;
      throw error;
    }
  }),

  admin: router({
    /** Ofertas e páginas de todos os produtos (o nome e o preço vêm de affiliateProgram.admin.sales). */
    list: viewStaff.query(async () => {
      try {
        const [offers, pages] = await Promise.all([listAllOffers(), listProductPages()]);
        return { ready: true as const, offers, pages };
      } catch (error) {
        if (isCheckoutMissingTable(error)) return { ready: false as const, message: CHECKOUT_MIGRATION, offers: [], pages: [] };
        throw error;
      }
    }),

    saveOffer: staff
      .input(
        z.object({
          id: z.number().int().positive().optional(),
          brandProductId: z.number().int().positive(),
          slug: z.string().trim().max(60).optional(),
          label: z.string().trim().min(2, "Dê um nome à oferta").max(120),
          quantity: z.number().int().min(1).max(100),
          priceCents: z.number().int().min(100).max(10_000_000),
          compareAtCents: z.number().int().positive().max(10_000_000).nullable(),
          commissionCents: z.number().int().min(0).max(10_000_000).nullable(),
          shippingCents: z.number().int().min(0).max(1_000_000),
          active: z.boolean(),
          sortOrder: z.number().int().min(0).max(1000),
        })
      )
      .mutation(async ({ input }) => {
        if (input.compareAtCents != null && input.compareAtCents <= input.priceCents) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "O preço antigo precisa ser maior que o preço da oferta." });
        }
        if (input.commissionCents != null && input.commissionCents > input.priceCents) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "A comissão não pode passar do preço da oferta." });
        }
        const code = slugify(input.slug || input.label);
        if (!code) throw new TRPCError({ code: "BAD_REQUEST", message: "Código da oferta inválido." });
        try {
          return await saveOffer({ ...input, slug: code });
        } catch (error) {
          rethrow(error);
        }
      }),

    deleteOffer: staff.input(z.object({ id: z.number().int().positive() })).mutation(async ({ input }) => {
      try {
        await deleteOffer(input.id);
        return { ok: true };
      } catch (error) {
        rethrow(error);
      }
    }),

    savePage: staff
      .input(
        z.object({
          brandProductId: z.number().int().positive(),
          landingUrl: z.string().trim().max(500),
          gtmId: z.string().trim().max(20),
        })
      )
      .mutation(async ({ input }) => {
        const landingUrl = input.landingUrl || null;
        const gtmId = input.gtmId ? input.gtmId.toUpperCase() : null;
        if (landingUrl && !isSafeLandingUrl(landingUrl)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Use o endereço completo da landing, começando com https://" });
        }
        if (gtmId && !isValidGtmId(gtmId)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "O ID do Tag Manager tem o formato GTM-XXXXXXX." });
        }
        try {
          await saveProductPage({ brandProductId: input.brandProductId, landingUrl, gtmId });
          return { ok: true };
        } catch (error) {
          rethrow(error);
        }
      }),
  }),
});
