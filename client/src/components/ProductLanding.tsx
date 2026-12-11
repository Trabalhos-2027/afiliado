import { FreightCalculator } from "@/components/FreightCalculator";
import { UserAvatar } from "@/components/UserAvatar";
import type { StoreHost } from "@/components/ShopFrame";
import { storeTitle } from "@/components/ShopFrame";
import { readableTextColor } from "@shared/brands";
import { ChevronDown, CreditCard, Loader2, ShieldCheck, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "wouter";

function formatBrl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function softTint(hex: string, alpha: number) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function discountPercent(priceCents: number, compareAtCents: number | null) {
  if (!compareAtCents || compareAtCents <= priceCents) return null;
  return Math.round((1 - priceCents / compareAtCents) * 100);
}

function linesOf(text: string | null | undefined) {
  return (text ?? "")
    .split(/\n+/)
    .map(line => line.trim())
    .filter(Boolean);
}

function usefulLine(line: string) {
  const cleaned = line
    .replace(/^O anúncio (descreve|indica|cita|informa|diz que)\s*/i, "")
    .replace(/^Indicação do anúncio:\s*/i, "")
    .replace(/^Detalhes do anúncio:\s*/i, "")
    .trim();
  if (!cleaned) return "";
  if (/não descreve|não foi publicado|não informa/i.test(cleaned)) return "";
  if (/^(a foto mostra|o texto corrido|peso líquido informado|validade)/i.test(cleaned)) return "";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

const faqs = [
  {
    q: "O pagamento é seguro?",
    a: "O botão Comprar abre o pagamento com o preço desta página.",
  },
  {
    q: "Posso usar um cupom?",
    a: "Se você recebeu um código, digite no campo antes de comprar. A venda fica ligada a esse código.",
  },
  {
    q: "Quem vende este produto?",
    a: "Conexões Consultoria e Treinamentos Ltda, CNPJ 45.659.882/0001-50.",
  },
];

export function ProductLanding({
  product,
  host,
  backHref,
  coupon,
  onCoupon,
  pending,
  onBuy,
  shippingCents,
}: {
  product: {
    name: string;
    brandName: string;
    description: string | null;
    usageGuidelines: string | null;
    approvedInfo: string | null;
    imageUrls: string[];
    priceCents: number | null;
    compareAtCents: number | null;
    accentColor: string | null;
    logoUrl: string | null;
    soldCount: number;
    netWeightGrams: number | null;
    volumeMl: number | null;
  };
  host: StoreHost | null;
  backHref: string;
  coupon: string;
  onCoupon: (value: string) => void;
  pending: boolean;
  onBuy: () => void;
  shippingCents?: number | null;
}) {
  const accent = product.accentColor && /^#[0-9a-fA-F]{6}$/.test(product.accentColor) ? product.accentColor : "#1c1917";
  const ink = readableTextColor(accent);
  const price = product.priceCents ?? 0;
  const off = product.priceCents ? discountPercent(price, product.compareAtCents) : null;
  const image = product.imageUrls[0];
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const size = product.netWeightGrams ? `${product.netWeightGrams} g` : product.volumeMl ? `${product.volumeMl} ml` : null;
  const story = useMemo(() => {
    return linesOf(product.description)
      .map(usefulLine)
      .filter(Boolean)
      .flatMap(part => part.split(/(?<=\.)\s+/).map(sentence => sentence.trim()).filter(Boolean));
  }, [product.description]);
  const nameKey = product.name.toLowerCase().slice(0, 16);
  const lead = story.find(sentence => {
    const text = sentence.toLowerCase();
    return sentence.length > 48 && !text.startsWith(nameKey);
  });
  const body = story.filter(sentence => sentence !== lead);
  const steps = useMemo(() => linesOf(product.usageGuidelines).map(usefulLine).filter(Boolean), [product.usageGuidelines]);
  const facts = useMemo(() => linesOf(product.approvedInfo).map(usefulLine).filter(Boolean), [product.approvedInfo]);

  return (
    <div className="min-h-screen bg-white text-neutral-950">
      <div className="mx-auto grid max-w-5xl items-center gap-8 px-5 pb-28 pt-8 md:grid-cols-2 md:gap-14 md:pb-16 md:pt-14">
        <div className="relative aspect-square overflow-hidden rounded-[2rem]" style={{ backgroundColor: softTint(accent, 0.14) }}>
          {image ? <img src={image} alt={product.name} className="h-full w-full object-contain p-8" /> : null}
          {off ? (
            <span className="absolute left-5 top-5 rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: accent, color: ink }}>
              −{off}%
            </span>
          ) : null}
        </div>
        <div>
          <div className="flex items-center gap-3">
            {product.logoUrl ? <img src={product.logoUrl} alt="" className="h-9 w-auto object-contain" /> : null}
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{product.brandName}</p>
          </div>
          <h1 className="mt-4 text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl">{product.name}</h1>
          {size ? <p className="mt-2 text-sm text-neutral-500">{size}</p> : null}
          {lead ? <p className="mt-5 text-lg leading-8 text-neutral-700">{lead}</p> : null}
          <div className="mt-6 flex items-end gap-3">
            {product.priceCents ? <p className="text-4xl font-semibold tracking-tight">{formatBrl(price)}</p> : <p className="text-sm text-neutral-500">Este produto ainda não está à venda.</p>}
            {product.compareAtCents && product.compareAtCents > price ? (
              <p className="mb-1 text-lg text-neutral-400 line-through">{formatBrl(product.compareAtCents)}</p>
            ) : null}
          </div>
          {product.priceCents ? (
            <p className="mt-1 text-sm font-medium text-emerald-600">
              em até 12x de {formatBrl(Math.round(price / 12))} no cartão
            </p>
          ) : null}
          <div className="mt-2 flex items-center gap-2 text-xs text-neutral-500">
            <span className="flex items-center" aria-label="Sem avaliações">
              {[0, 1, 2, 3, 4].map(i => (
                <Star key={i} className="h-3.5 w-3.5 text-neutral-300" aria-hidden />
              ))}
            </span>
            <span>Sem avaliações</span>
            <span aria-hidden>·</span>
            <span>{product.soldCount} vendido(s)</span>
          </div>
          <button
            type="button"
            disabled={!product.priceCents || pending}
            onClick={onBuy}
            className="mt-6 flex h-14 w-full items-center justify-center rounded-full text-base font-semibold disabled:opacity-60"
            style={{ backgroundColor: accent, color: ink }}
          >
            {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Comprar agora"}
          </button>
          <input
            value={coupon}
            placeholder="Cupom, se você tiver"
            aria-label="Cupom"
            className="mt-3 h-12 w-full rounded-full border border-neutral-200 px-4 text-sm outline-none focus:border-neutral-900"
            onChange={event => onCoupon(event.target.value.toUpperCase())}
          />
          <div className="mt-5 space-y-2 text-sm text-neutral-600">
            <p className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-neutral-500" aria-hidden /> Pix ou cartão em até 12x
            </p>
            <p className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden /> Compra segura — pagamento protegido
            </p>
          </div>
          {shippingCents !== undefined ? <FreightCalculator shippingCents={shippingCents} /> : null}
        </div>
      </div>

      {body.length > 0 || facts.length > 0 || steps.length > 0 ? (
        <div className="border-t border-neutral-100">
          <div className="mx-auto max-w-2xl space-y-10 px-5 py-12">
            {body.length > 0 ? (
              <section className="space-y-4 text-base leading-8 text-neutral-700">
                {body.map(sentence => (
                  <p key={sentence}>{sentence}</p>
                ))}
              </section>
            ) : null}
            {facts.length > 0 ? (
              <section>
                <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-neutral-400">No rótulo</h2>
                <ul className="mt-3 space-y-2 text-neutral-800">
                  {facts.map(fact => (
                    <li key={fact}>{fact}</li>
                  ))}
                </ul>
              </section>
            ) : null}
            {steps.length > 0 ? (
              <section>
                <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-neutral-400">Como usar</h2>
                <ol className="mt-3 space-y-3">
                  {steps.map((step, index) => (
                    <li key={step} className="flex gap-3 leading-7">
                      <span className="font-semibold" style={{ color: accent }}>{index + 1}</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="border-t border-neutral-100">
        <div className="mx-auto max-w-2xl px-5 py-10">
          {faqs.map((item, index) => (
            <div key={item.q} className="border-b border-neutral-100">
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 py-4 text-left text-sm font-medium"
                onClick={() => setOpenFaq(openFaq === index ? null : index)}
              >
                {item.q}
                <ChevronDown className={`h-4 w-4 shrink-0 transition ${openFaq === index ? "rotate-180" : ""}`} />
              </button>
              {openFaq === index ? <p className="pb-4 text-sm leading-6 text-neutral-600">{item.a}</p> : null}
            </div>
          ))}
          <footer className="mt-8 flex flex-col items-start gap-3 text-xs text-neutral-500">
            {host ? (
              <Link href={backHref} className="inline-flex items-center gap-2 text-sm text-neutral-800">
                <UserAvatar src={host.profileImageUrl} name={host.name || host.username || "Loja"} size={32} />
                {storeTitle(host)}
              </Link>
            ) : (
              <Link href={backHref} className="text-sm underline">
                Voltar para a loja
              </Link>
            )}
            <p>Conexões Consultoria e Treinamentos Ltda · CNPJ 45.659.882/0001-50</p>
          </footer>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-black/5 bg-white/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs text-neutral-500">{product.name}</p>
            {product.priceCents ? <p className="text-lg font-semibold">{formatBrl(price)}</p> : null}
          </div>
          <button
            type="button"
            disabled={!product.priceCents || pending}
            onClick={onBuy}
            className="ml-auto h-11 shrink-0 rounded-full px-5 text-sm font-semibold disabled:opacity-60"
            style={{ backgroundColor: accent, color: ink }}
          >
            {pending ? "..." : "Comprar agora"}
          </button>
        </div>
      </div>
    </div>
  );
}
