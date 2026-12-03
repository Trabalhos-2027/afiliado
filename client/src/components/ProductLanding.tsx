import { ProductSaleMeta } from "@/components/ProductSaleMeta";
import { UserAvatar } from "@/components/UserAvatar";
import type { StoreHost } from "@/components/ShopFrame";
import { storeTitle } from "@/components/ShopFrame";
import { Input } from "@/components/ui/input";
import { readableTextColor } from "@shared/brands";
import { ChevronDown, Loader2, Lock, ShieldCheck, Store } from "lucide-react";
import { useState, type ReactNode } from "react";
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

const faqs = [
  {
    q: "O pagamento é seguro?",
    a: "Sim. O botão Comprar abre o pagamento na InfinitePay, com o preço desta página.",
  },
  {
    q: "Posso usar um cupom?",
    a: "Se você recebeu um código, digite no campo Cupom antes de comprar. A venda fica ligada a esse código.",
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
  const accent = product.accentColor && /^#[0-9a-fA-F]{6}$/.test(product.accentColor) ? product.accentColor : "#2c1810";
  const ink = readableTextColor(accent);
  const price = product.priceCents ?? 0;
  const off = product.priceCents ? discountPercent(price, product.compareAtCents) : null;
  const image = product.imageUrls[0];
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const size = product.netWeightGrams ? `${product.netWeightGrams} g` : product.volumeMl ? `${product.volumeMl} ml` : null;

  function buy() {
    document.getElementById("comprar")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      {off && product.compareAtCents ? (
        <div className="px-4 py-2 text-center text-sm font-semibold" style={{ backgroundColor: accent, color: ink }}>
          De {formatBrl(product.compareAtCents)} por {formatBrl(price)} · {off}% de desconto
        </div>
      ) : null}

      <header className="px-5 pb-10 pt-8 text-center" style={{ backgroundColor: accent, color: ink }}>
        {product.logoUrl ? (
          <span className="mx-auto mb-6 inline-flex rounded-2xl bg-white px-4 py-2">
            <img src={product.logoUrl} alt={product.brandName} className="h-12 w-auto object-contain" />
          </span>
        ) : (
          <p className="mb-6 text-sm font-semibold uppercase tracking-[0.2em]">{product.brandName}</p>
        )}
        <h1 className="mx-auto max-w-xl text-3xl font-bold leading-tight sm:text-4xl">{product.name}</h1>
        {size ? <p className="mt-3 text-sm opacity-80">{size}</p> : null}
        <button
          type="button"
          onClick={buy}
          className="mx-auto mt-8 flex h-14 w-full max-w-md items-center justify-center rounded-full bg-white text-base font-bold uppercase tracking-wide text-neutral-950 shadow-lg"
        >
          Quero este produto
        </button>
      </header>

      {image ? (
        <div className="px-4 py-8" style={{ backgroundColor: softTint(accent, 0.12) }}>
          <img src={image} alt={product.name} className="mx-auto aspect-square w-full max-w-md object-contain" />
        </div>
      ) : null}

      {product.description ? (
        <section className="mx-auto max-w-xl px-5 py-10">
          <h2 className="text-center text-2xl font-bold">Sobre este produto</h2>
          <p className="mt-4 whitespace-pre-line text-center leading-7 text-neutral-700">{product.description}</p>
        </section>
      ) : null}

      {product.usageGuidelines ? (
        <section className="bg-neutral-50 px-5 py-10">
          <div className="mx-auto max-w-xl">
            <h2 className="text-center text-2xl font-bold">Como usar</h2>
            <p className="mt-4 whitespace-pre-line text-center leading-7 text-neutral-700">{product.usageGuidelines}</p>
          </div>
        </section>
      ) : null}

      {product.approvedInfo ? (
        <section className="mx-auto max-w-xl px-5 py-10">
          <h2 className="text-center text-2xl font-bold">O que este produto informa</h2>
          <p className="mt-4 whitespace-pre-line text-center leading-7 text-neutral-700">{product.approvedInfo}</p>
        </section>
      ) : null}

      <section id="comprar" className="px-4 py-10" style={{ backgroundColor: softTint(accent, 0.1) }}>
        <div className="mx-auto max-w-md rounded-3xl bg-white p-6 shadow-sm">
          <p className="text-center text-sm text-neutral-500">{product.brandName}</p>
          <h2 className="mt-1 text-center text-2xl font-bold">{product.name}</h2>
          <div className="mt-2 flex justify-center">
            <ProductSaleMeta soldCount={product.soldCount} />
          </div>
          {product.priceCents ? (
            <p className="mt-4 text-center text-3xl font-bold">
              {formatBrl(price)}
              {product.compareAtCents && product.compareAtCents > price ? (
                <span className="ml-2 text-base font-normal text-neutral-400 line-through">
                  {formatBrl(product.compareAtCents)}
                </span>
              ) : null}
            </p>
          ) : (
            <p className="mt-4 text-center text-sm text-neutral-500">Este produto ainda não está à venda.</p>
          )}
          <Input
            value={coupon}
            placeholder="Cupom"
            className="mt-5 h-12"
            onChange={event => onCoupon(event.target.value.toUpperCase())}
          />
          <button
            type="button"
            disabled={!product.priceCents || pending}
            onClick={onBuy}
            className="mt-3 flex h-14 w-full items-center justify-center rounded-full text-base font-bold uppercase tracking-wide disabled:opacity-60"
            style={{ backgroundColor: accent, color: ink }}
          >
            {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : "Comprar"}
          </button>
          <p className="mt-3 text-center text-xs text-neutral-500">
            O pagamento abre na InfinitePay. Depois você volta para esta página.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-3xl gap-6 px-5 py-10 sm:grid-cols-3">
        <Trust icon={<Lock className="h-5 w-5" />} title="Pagamento no site" text="O checkout abre na InfinitePay." />
        <Trust icon={<ShieldCheck className="h-5 w-5" />} title="Preço desta página" text="O valor cobrado é o preço mostrado aqui." />
        <Trust icon={<Store className="h-5 w-5" />} title="Loja da Conexões" text="CNPJ 45.659.882/0001-50." />
      </section>

      <section className="mx-auto max-w-xl px-5 pb-12">
        <h2 className="text-center text-2xl font-bold">Dúvidas frequentes</h2>
        <div className="mt-5 divide-y divide-neutral-200 border-y border-neutral-200">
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
      </section>

      <footer className="border-t border-neutral-200 px-5 py-8 text-center text-xs text-neutral-500">
        {host ? (
          <Link href={backHref} className="mb-4 inline-flex items-center gap-2 text-sm text-neutral-800">
            <UserAvatar src={host.profileImageUrl} name={host.name || host.username || "Loja"} size={32} />
            {storeTitle(host)}
          </Link>
        ) : (
          <Link href={backHref} className="mb-4 block text-sm underline">
            Voltar para a loja
          </Link>
        )}
        <p>Conexões Consultoria e Treinamentos Ltda · CNPJ 45.659.882/0001-50</p>
      </footer>
    </div>
  );
}

function Trust({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100">{icon}</div>
      <p className="mt-2 font-semibold">{title}</p>
      <p className="mt-1 text-sm text-neutral-500">{text}</p>
    </div>
  );
}
