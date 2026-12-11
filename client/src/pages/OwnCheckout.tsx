import { readClientSignals } from "@/lib/tracking";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loadGtm, pushEvent } from "@/lib/gtm";
import { visitAffiliate } from "@/lib/affiliateAttribution";
import { useTrackStore } from "@/hooks/useStoreTracking";
import { flushStoreEvents, trackStore } from "@/lib/storeTracking";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import {
  BRAZIL_STATES,
  discountedPriceCents,
  formatCep,
  formatCpf,
  formatPhone,
  isFullName,
  isValidCep,
  isValidCpf,
  isValidEmail,
  isValidPhone,
  offerTotalCents,
  onlyDigits,
  pickAttribution,
} from "@shared/checkout";
import { formatCents } from "@shared/salesPanel";
import { Loader2, Lock, ShieldCheck, Truck } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRoute } from "wouter";
import { toast } from "sonner";

type Form = {
  name: string;
  email: string;
  phone: string;
  document: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
};

const EMPTY: Form = {
  name: "",
  email: "",
  phone: "",
  document: "",
  cep: "",
  street: "",
  number: "",
  complement: "",
  district: "",
  city: "",
  state: "",
};

function validate(form: Form) {
  const errors: Partial<Record<keyof Form, string>> = {};
  if (!isFullName(form.name)) errors.name = "Escreva nome e sobrenome";
  if (!isValidEmail(form.email)) errors.email = "E-mail inválido";
  if (!isValidPhone(form.phone)) errors.phone = "WhatsApp com DDD";
  if (!isValidCpf(form.document)) errors.document = "CPF inválido";
  if (!isValidCep(form.cep)) errors.cep = "CEP inválido";
  if (form.street.trim().length < 2) errors.street = "Preencha a rua";
  if (!form.number.trim()) errors.number = "Preencha o número";
  if (form.district.trim().length < 2) errors.district = "Preencha o bairro";
  if (form.city.trim().length < 2) errors.city = "Preencha a cidade";
  if (!(BRAZIL_STATES as readonly string[]).includes(form.state)) errors.state = "Escolha o estado";
  return errors;
}

function Field({
  id,
  label,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p id={`${id}-erro`} className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export default function OwnCheckout() {
  const [, params] = useRoute("/comprar/:brandSlug/:productSlug");
  const brandSlug = params?.brandSlug ?? "";
  const productSlug = params?.productSlug ?? "";
  const search = useMemo(() => new URLSearchParams(window.location.search), []);
  // afiliada do link ou, sem ela na URL, a guardada nos últimos 30 dias
  const affiliate = useMemo(() => visitAffiliate(search), [search]);
  const affiliateUsername = affiliate?.a ?? undefined;
  const linkId = affiliate?.l ?? undefined;
  const utm = useMemo(() => pickAttribution(search), [search]);
  const draftKey = `cc-checkout-${brandSlug}-${productSlug}`;

  const page = trpc.salesCheckout.page.useQuery({ brandSlug, productSlug }, { enabled: Boolean(brandSlug && productSlug) });
  const utils = trpc.useUtils();
  const draft = trpc.salesCheckout.draft.useMutation({
    onSuccess: result => {
      if (result?.publicId) {
        publicId.current = result.publicId;
        try {
          sessionStorage.setItem(draftKey, result.publicId);
        } catch {
          /* sem storage */
        }
      }
    },
  });
  const start = trpc.salesCheckout.start.useMutation({
    onSuccess: result => {
      try {
        sessionStorage.removeItem(draftKey);
      } catch {
        /* sem storage */
      }
      window.location.href = result.url;
    },
    onError: error => toast.error(error.message),
  });

  const publicId = useRef<string | undefined>(undefined);
  const [offerSlug, setOfferSlug] = useState(search.get("oferta") ?? "");
  const [form, setForm] = useState<Form>(EMPTY);
  const [touched, setTouched] = useState(false);
  const [consent, setConsent] = useState(false);
  const [couponInput, setCouponInput] = useState(search.get("cupom") ?? "");
  const [coupon, setCoupon] = useState<{ code: string; discountPercent: number } | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);

  useEffect(() => {
    try {
      publicId.current = sessionStorage.getItem(draftKey) ?? undefined;
    } catch {
      publicId.current = undefined;
    }
  }, [draftKey]);

  // cupom que veio da página do produto (?cupom=) já entra aplicado
  const couponFromLink = useRef(search.get("cupom")?.trim() ?? "");
  useEffect(() => {
    if (couponFromLink.current.length < 4) return;
    couponFromLink.current = "";
    void applyCoupon();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só uma vez, ao abrir
  }, []);

  const data = page.data && page.data.ready ? page.data : null;
  const offers = data?.offers ?? [];
  const offer = offers.find(item => item.slug === offerSlug) ?? offers[0];

  useEffect(() => {
    if (data?.gtmId) loadGtm(data.gtmId);
  }, [data?.gtmId]);
  useTrackStore("checkout_view", data?.product?.id, Boolean(data?.product));

  const errors = validate(form);
  const discount = coupon?.discountPercent ?? 0;
  const subtotal = offer ? discountedPriceCents(offer.priceCents, discount) : 0;
  const total = offer ? offerTotalCents(offer, discount) : 0;

  function set<K extends keyof Form>(key: K, value: string) {
    setForm(current => ({ ...current, [key]: value }));
    trackStore("checkout_typing", data?.product?.id);
  }

  function target() {
    return {
      brandSlug,
      productSlug,
      offerSlug: offer?.slug ?? "",
      affiliateUsername,
      linkId,
      couponCode: coupon?.code,
      utm,
    };
  }

  /** Grava o rascunho quando já há e-mail ou WhatsApp (vira carrinho abandonado se não pagar). */
  function saveDraft(next: Form = form) {
    if (!offer || start.isPending) return;
    if (!isValidEmail(next.email) && !isValidPhone(next.phone)) return;
    draft.mutate({
      ...target(),
      publicId: publicId.current,
      name: next.name,
      email: next.email,
      phone: next.phone,
      cep: next.cep,
      street: next.street,
      number: next.number,
      complement: next.complement,
      district: next.district,
      city: next.city,
      state: next.state,
      marketingConsent: consent,
    });
  }

  async function lookupCep(raw: string) {
    const cep = onlyDigits(raw);
    if (cep.length !== 8) return;
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const json = (await res.json()) as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
      if (json.erro) {
        toast.error("Não encontramos esse CEP. Confira os números.");
        return;
      }
      setForm(current => ({
        ...current,
        street: json.logradouro || current.street,
        district: json.bairro || current.district,
        city: json.localidade || current.city,
        state: json.uf || current.state,
      }));
    } catch {
      /* sem internet ou ViaCEP fora: a pessoa preenche à mão */
    } finally {
      setCepLoading(false);
    }
  }

  async function applyCoupon() {
    const code = couponInput.trim();
    if (code.length < 4) return;
    setCheckingCoupon(true);
    try {
      const found = await utils.salesCheckout.coupon.fetch({ code });
      if (!found) {
        setCoupon(null);
        toast.error("Cupom não encontrado.");
        return;
      }
      setCoupon(found);
      toast.success(`Cupom ${found.code}: ${found.discountPercent}% de desconto`);
    } catch {
      toast.error("Não foi possível conferir o cupom.");
    } finally {
      setCheckingCoupon(false);
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!offer) return;
    if (Object.keys(errors).length) {
      toast.error("Confira os campos marcados.");
      return;
    }
    pushEvent("add_payment_info", {
      ecommerce: {
        currency: "BRL",
        value: total / 100,
        coupon: coupon?.code,
        items: [{ item_id: offer.slug, item_name: offer.label, item_brand: data?.product?.brandName, price: subtotal / 100, quantity: 1 }],
      },
    });
    trackStore("checkout_submit", data?.product?.id);
    flushStoreEvents();
    start.mutate({
      ...target(),
      publicId: publicId.current,
      ...form,
      complement: form.complement || undefined,
      marketingConsent: consent,
      signals: readClientSignals(),
    });
  }

  if (page.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (page.isError || !page.data) {
    return (
      <main className="mx-auto max-w-lg p-8 text-center">
        <h1 className="text-xl font-semibold">Não foi possível abrir o checkout</h1>
        <p className="mt-2 text-sm text-muted-foreground">Tente de novo em instantes.</p>
      </main>
    );
  }

  if (!page.data.ready) {
    return (
      <main className="mx-auto max-w-lg p-8 text-center">
        <h1 className="text-xl font-semibold">Checkout em preparação</h1>
        <p className="mt-2 text-sm text-muted-foreground">{page.data.message}</p>
      </main>
    );
  }

  const product = page.data.product;
  if (!product || !offer) {
    return (
      <main className="mx-auto max-w-lg p-8 text-center">
        <h1 className="text-xl font-semibold">Oferta indisponível</h1>
        <p className="mt-2 text-sm text-muted-foreground">Este produto não está à venda neste momento.</p>
      </main>
    );
  }

  const show = (key: keyof Form) => (touched ? errors[key] : undefined);
  const accent = product.accentColor || undefined;

  return (
    <main className="min-h-screen bg-muted/40 pb-16">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3">
          {product.logoUrl ? (
            <img src={product.logoUrl} alt={product.brandName} className="h-8 w-auto" />
          ) : (
            <span className="font-semibold">{product.brandName}</span>
          )}
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="h-3.5 w-3.5" /> Compra segura
          </span>
        </div>
      </header>

      <form onSubmit={submit} className="mx-auto max-w-xl space-y-4 px-4 pt-4" noValidate>
        <section className="flex items-center gap-3 rounded-2xl bg-background p-4 shadow-sm">
          {product.imageUrl && (
            <img src={product.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
          )}
          <div>
            <p className="text-xs text-muted-foreground">{product.brandName}</p>
            <h1 className="font-semibold leading-tight">{product.name}</h1>
          </div>
        </section>

        <section className="space-y-2 rounded-2xl bg-background p-4 shadow-sm" aria-labelledby="ofertas">
          <h2 id="ofertas" className="font-semibold">
            Escolha sua oferta
          </h2>
          <div className="space-y-2" role="radiogroup" aria-labelledby="ofertas">
            {offers.map(item => {
              const selected = item.slug === offer.slug;
              return (
                <label
                  key={item.slug}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition-colors",
                    selected ? "border-foreground bg-muted/60" : "border-border hover:bg-muted/40"
                  )}
                >
                  <span className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="oferta"
                      value={item.slug}
                      checked={selected}
                      onChange={() => setOfferSlug(item.slug)}
                    />
                    <span>
                      <span className="block text-sm font-medium">{item.label}</span>
                      <span className="block text-xs text-muted-foreground">
                        {item.shippingCents ? `Frete ${formatCents(item.shippingCents)}` : "Frete grátis"}
                      </span>
                    </span>
                  </span>
                  <span className="text-right">
                    {item.compareAtCents && (
                      <span className="block text-xs text-muted-foreground line-through">
                        {formatCents(item.compareAtCents)}
                      </span>
                    )}
                    <span className="block font-semibold">{formatCents(item.priceCents)}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        <section className="space-y-3 rounded-2xl bg-background p-4 shadow-sm">
          <h2 className="font-semibold">Seus dados</h2>
          <Field id="nome" label="Nome completo" error={show("name")}>
            <Input
              id="nome"
              autoComplete="name"
              value={form.name}
              onChange={event => set("name", event.target.value)}
              onBlur={() => saveDraft()}
            />
          </Field>
          <Field id="email" label="E-mail" error={show("email")}>
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={form.email}
              onChange={event => set("email", event.target.value)}
              onBlur={() => saveDraft()}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="whatsapp" label="WhatsApp" error={show("phone")}>
              <Input
                id="whatsapp"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="(11) 98765-4321"
                value={form.phone}
                onChange={event => set("phone", formatPhone(event.target.value))}
                onBlur={() => saveDraft()}
              />
            </Field>
            <Field id="cpf" label="CPF" error={show("document")}>
              <Input
                id="cpf"
                inputMode="numeric"
                placeholder="000.000.000-00"
                value={form.document}
                onChange={event => set("document", formatCpf(event.target.value))}
              />
            </Field>
          </div>
        </section>

        <section className="space-y-3 rounded-2xl bg-background p-4 shadow-sm">
          <h2 className="flex items-center gap-2 font-semibold">
            <Truck className="h-4 w-4" /> Entrega
          </h2>
          <Field id="cep" label="CEP" error={show("cep")} className="max-w-[12rem]">
            <div className="relative">
              <Input
                id="cep"
                inputMode="numeric"
                autoComplete="postal-code"
                placeholder="00000-000"
                value={form.cep}
                onChange={event => {
                  const value = formatCep(event.target.value);
                  set("cep", value);
                  if (onlyDigits(value).length === 8) void lookupCep(value);
                }}
                onBlur={() => saveDraft()}
              />
              {cepLoading && <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin" />}
            </div>
          </Field>
          <Field id="rua" label="Rua" error={show("street")}>
            <Input
              id="rua"
              autoComplete="address-line1"
              value={form.street}
              onChange={event => set("street", event.target.value)}
              onBlur={() => saveDraft()}
            />
          </Field>
          <div className="grid grid-cols-[7rem_1fr] gap-3">
            <Field id="numero" label="Número" error={show("number")}>
              <Input
                id="numero"
                value={form.number}
                onChange={event => set("number", event.target.value)}
                onBlur={() => saveDraft()}
              />
            </Field>
            <Field id="complemento" label="Complemento (opcional)">
              <Input
                id="complemento"
                autoComplete="address-line2"
                value={form.complement}
                onChange={event => set("complement", event.target.value)}
                onBlur={() => saveDraft()}
              />
            </Field>
          </div>
          <Field id="bairro" label="Bairro" error={show("district")}>
            <Input
              id="bairro"
              value={form.district}
              onChange={event => set("district", event.target.value)}
              onBlur={() => saveDraft()}
            />
          </Field>
          <div className="grid grid-cols-[1fr_6rem] gap-3">
            <Field id="cidade" label="Cidade" error={show("city")}>
              <Input
                id="cidade"
                autoComplete="address-level2"
                value={form.city}
                onChange={event => set("city", event.target.value)}
                onBlur={() => saveDraft()}
              />
            </Field>
            <Field id="uf" label="Estado" error={show("state")}>
              <select
                id="uf"
                className="h-10 w-full rounded-md border border-border bg-background px-2 text-sm"
                value={form.state}
                onChange={event => set("state", event.target.value)}
                onBlur={() => saveDraft()}
              >
                <option value="">UF</option>
                {BRAZIL_STATES.map(uf => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        <section className="space-y-3 rounded-2xl bg-background p-4 shadow-sm">
          <div className="flex items-end gap-2">
            <Field id="cupom" label="Cupom de desconto" className="flex-1">
              <Input
                id="cupom"
                value={couponInput}
                onChange={event => setCouponInput(event.target.value.toUpperCase())}
              />
            </Field>
            <Button type="button" variant="outline" disabled={couponInput.trim().length < 4 || checkingCoupon} onClick={applyCoupon}>
              {checkingCoupon ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aplicar"}
            </Button>
          </div>

          <dl className="space-y-1 text-sm">
            <div className="flex justify-between">
              <dt>{offer.label}</dt>
              <dd>{formatCents(offer.priceCents)}</dd>
            </div>
            {coupon && (
              <div className="flex justify-between text-green-700">
                <dt>Cupom {coupon.code}</dt>
                <dd>− {formatCents(offer.priceCents - subtotal)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt>Frete</dt>
              <dd>{offer.shippingCents ? formatCents(offer.shippingCents) : "Grátis"}</dd>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
              <dt>Total</dt>
              <dd>{formatCents(total)}</dd>
            </div>
          </dl>

          <label className="flex items-start gap-2 text-xs text-muted-foreground">
            <input type="checkbox" className="mt-0.5" checked={consent} onChange={event => setConsent(event.target.checked)} />
            <span>Quero receber novidades e ofertas por e-mail e WhatsApp. Dá para cancelar quando quiser.</span>
          </label>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            style={accent ? { backgroundColor: accent } : undefined}
            disabled={start.isPending}
          >
            {start.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : `Finalizar compra · ${formatCents(total)}`}
          </Button>
          <p className="flex items-center justify-center gap-1 text-center text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5" /> Pagamento pela InfinitePay, com Pix ou cartão.
          </p>
        </section>
      </form>
    </main>
  );
}
