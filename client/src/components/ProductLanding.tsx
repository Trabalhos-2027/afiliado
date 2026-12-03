import { ProductSaleMeta } from "@/components/ProductSaleMeta";
import { UserAvatar } from "@/components/UserAvatar";
import type { StoreHost } from "@/components/ShopFrame";
import { storeTitle } from "@/components/ShopFrame";
import { readableTextColor } from "@shared/brands";
import { ChevronDown, Loader2 } from "lucide-react";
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
  const hook = story[0] ?? product.name;
  const points = story.slice(1, 4);
  const steps = useMemo(() => linesOf(product.usageGuidelines).map(usefulLine).filter(Boolean), [product.usageGuidelines]);
  const facts = useMemo(() => linesOf(product.approvedInfo).map(usefulLine).filter(Boolean), [product.approvedInfo]);

  return (
    <div className="min-h-screen bg-[#f4f1ee] text-neutral-950">
      <div className="mx-auto max-w-6xl px-4 pb-28 pt-4 md:pb-10 md:pt-8">
        {off ? (
          <p
            className="mx-auto mb-4 w-fit rounded-full px-4 py-1 text-xs font-semibold uppercase tracking-[0.14em]"
            style={{ backgroundColor: accent, color: ink }}
          >
            {off}% off nesta página
          </p>
        ) : null}

        <section className="grid items-center gap-6 overflow-hidden rounded-[2rem] bg-white shadow-[0_20px_60px_rgba(28,25,23,0.08)] md:grid-cols-[1.05fr_0.95fr]">
          <div className="relative min-h-[320px] md:min-h-[560px]" style={{ backgroundColor: softTint(accent, 0.16) }}>
            {image ? (
              <img src={image} alt={product.name} className="absolute inset-0 h-full w-full object-contain p-8 md:p-12" />
            ) : null}
          </div>
          <div className="flex flex-col px-6 py-8 md:px-10 md:py-12">
            <div className="flex items-center gap-3">
              {product.logoUrl ? (
                <img src={product.logoUrl} alt="" className="h-8 w-auto object-contain" />
              ) : (
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{product.brandName}</span>
              )}
              {size ? <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-600">{size}</span> : null}
            </div>
            <p className="mt-6 text-sm font-medium uppercase tracking-[0.16em]" style={{ color: accent }}>
              {product.brandName}
            </p>
            <h1 className="mt-2 text-4xl font-semibold leading-[1.05] tracking-tight md:text-5xl">{hook}</h1>
            {hook !== product.name ? <p className="mt-3 text-lg text-neutral-500">{product.name}</p> : null}
            <div className="mt-6 flex items-end gap-3">
              {product.priceCents ? (
                <p className="text-4xl font-semibold tracking-tight">{formatBrl(price)}</p>
              ) : (
                <p className="text-sm text-neutral-500">Este produto ainda não está à venda.</p>
              )}
              {product.compareAtCents && product.compareAtCents > price ? (
                <p className="mb-1 text-lg text-neutral-400 line-through">{formatBrl(product.compareAtCents)}</p>
              ) : null}
            </div>
            <ProductSaleMeta soldCount={product.soldCount} />
            <button
              type="button"
              disabled={!product.priceCents || pending}
              onClick={onBuy}
              className="mt-6 flex h-14 items-center justify-center rounded-full text-base font-semibold disabled:opacity-60"
              style={{ backgroundColor: accent, color: ink }}
            >
              {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Quero este produto"}
            </button>
            <label className="mt-4 block">
              <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-neutral-400">Cupom</span>
              <input
                value={coupon}
                placeholder="Se você tiver um código"
                className="h-12 w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 text-sm outline-none focus:border-neutral-900"
                onChange={event => onCoupon(event.target.value.toUpperCase())}
              />
            </label>
          </div>
        </section>

        {points.length > 0 ? (
          <section className="mt-8 grid gap-3 md:grid-cols-3">
            {points.map(point => (
              <article key={point} className="rounded-[1.5rem] bg-white p-6">
                <span className="mb-4 block h-1.5 w-10 rounded-full" style={{ backgroundColor: accent }} />
                <p className="text-lg font-medium leading-7">{point}</p>
              </article>
            ))}
          </section>
        ) : null}

        {facts.length > 0 ? (
          <section className="mt-8 rounded-[2rem] px-6 py-10 text-center md:px-12" style={{ backgroundColor: accent, color: ink }}>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] opacity-70">No produto</p>
            <h2 className="mx-auto mt-3 max-w-3xl text-3xl font-semibold leading-tight md:text-4xl">{facts[0]}</h2>
            {facts.slice(1).map(fact => (
              <p key={fact} className="mx-auto mt-3 max-w-2xl text-base leading-7 opacity-80">
                {fact}
              </p>
            ))}
          </section>
        ) : null}

        {steps.length > 0 ? (
          <section className="mt-8 rounded-[2rem] bg-white p-6 md:p-10">
            <h2 className="text-3xl font-semibold tracking-tight">Como entra na rotina</h2>
            <ol className="mt-6 grid gap-4 md:grid-cols-3">
              {steps.map((step, index) => (
                <li key={step} className="rounded-3xl p-5" style={{ backgroundColor: softTint(accent, 0.1) }}>
                  <span className="text-sm font-semibold" style={{ color: accent }}>
                    0{index + 1}
                  </span>
                  <p className="mt-3 leading-7">{step}</p>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <section id="comprar" className="mt-8 grid gap-4 rounded-[2rem] bg-white p-6 md:grid-cols-[1.2fr_0.8fr] md:p-10">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">Dúvidas antes de levar</h2>
            <div className="mt-4 divide-y divide-neutral-200">
              {faqs.map((item, index) => (
                <div key={item.q}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 py-4 text-left font-medium"
                    onClick={() => setOpenFaq(openFaq === index ? null : index)}
                  >
                    {item.q}
                    <ChevronDown className={`h-4 w-4 shrink-0 transition ${openFaq === index ? "rotate-180" : ""}`} />
                  </button>
                  {openFaq === index ? <p className="pb-4 text-sm leading-6 text-neutral-600">{item.a}</p> : null}
                </div>
              ))}
            </div>
          </div>
          <aside className="flex flex-col justify-between rounded-[1.5rem] p-6" style={{ backgroundColor: softTint(accent, 0.12) }}>
            <div>
              <p className="text-sm text-neutral-500">{product.name}</p>
              {product.priceCents ? <p className="mt-2 text-3xl font-semibold">{formatBrl(price)}</p> : null}
            </div>
            <button
              type="button"
              disabled={!product.priceCents || pending}
              onClick={onBuy}
              className="mt-6 flex h-12 items-center justify-center rounded-full text-sm font-semibold disabled:opacity-60"
              style={{ backgroundColor: accent, color: ink }}
            >
              {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Comprar agora"}
            </button>
          </aside>
        </section>

        <footer className="mt-8 flex flex-col items-center gap-3 text-center text-xs text-neutral-500">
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
            {pending ? "..." : "Comprar"}
          </button>
        </div>
      </div>
    </div>
  );
}
