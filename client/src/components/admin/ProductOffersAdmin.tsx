import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { autoOffer, checkoutPath, offerCommissionCents, slugify } from "@shared/checkout";
import { formatCents, parseMoneyToCents } from "@shared/salesPanel";
import { Copy, Loader2, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

type Offer = {
  id: number;
  brandProductId: number;
  slug: string;
  label: string;
  quantity: number;
  priceCents: number;
  compareAtCents: number | null;
  commissionCents: number | null;
  shippingCents: number;
  active: boolean;
  sortOrder: number;
};

const money = (cents: number | null | undefined) =>
  cents == null ? "" : (cents / 100).toFixed(2).replace(".", ",");

function copy(text: string) {
  void navigator.clipboard?.writeText(text).then(
    () => toast.success("Link copiado"),
    () => toast.error("Não foi possível copiar")
  );
}

function OfferRow({
  offer,
  brandProductId,
  checkoutUrl,
  nextOrder,
  programCommissionCents,
}: {
  offer?: Offer;
  brandProductId: number;
  checkoutUrl?: string;
  nextOrder: number;
  /** Comissão de 1 unidade cadastrada no Programa. */
  programCommissionCents: number | null;
}) {
  const utils = trpc.useUtils();
  const [label, setLabel] = useState(offer?.label ?? "");
  const [slug, setSlug] = useState(offer?.slug ?? "");
  const [quantity, setQuantity] = useState(String(offer?.quantity ?? 1));
  const [price, setPrice] = useState(money(offer?.priceCents));
  const [compare, setCompare] = useState(money(offer?.compareAtCents));
  const [commission, setCommission] = useState(money(offer?.commissionCents));
  const [shipping, setShipping] = useState(money(offer?.shippingCents ?? 0));
  const [active, setActive] = useState(offer?.active ?? true);
  const [order, setOrder] = useState(String(offer?.sortOrder ?? nextOrder));

  const save = trpc.salesCheckout.admin.saveOffer.useMutation({
    onSuccess: () => {
      toast.success(offer ? "Oferta salva" : "Oferta criada");
      void utils.salesCheckout.admin.list.invalidate();
      if (!offer) {
        setLabel("");
        setSlug("");
        setQuantity("1");
        setPrice("");
        setCompare("");
        setCommission("");
        setShipping("0,00");
      }
    },
    onError: error => toast.error(error.message),
  });
  const remove = trpc.salesCheckout.admin.deleteOffer.useMutation({
    onSuccess: () => {
      toast.success("Oferta removida");
      void utils.salesCheckout.admin.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });

  function submit() {
    const priceCents = parseMoneyToCents(price);
    // vazio = segue a comissão do Programa × quantidade
    const commissionCents = commission.trim() ? parseMoneyToCents(commission) : null;
    const shippingCents = parseMoneyToCents(shipping || "0");
    const compareAtCents = compare.trim() ? parseMoneyToCents(compare) : null;
    if (!priceCents || priceCents < 100) return toast.error("Preço inválido");
    if (commission.trim() && commissionCents == null) return toast.error("Comissão inválida");
    if (shippingCents == null) return toast.error("Frete inválido");
    if (compare.trim() && compareAtCents == null) return toast.error("Preço antigo inválido");
    save.mutate({
      id: offer?.id,
      brandProductId,
      label: label.trim(),
      slug: slugify(slug || label),
      quantity: Math.max(1, Number(quantity) || 1),
      priceCents,
      compareAtCents,
      commissionCents,
      shippingCents,
      active,
      sortOrder: Math.max(0, Number(order) || 0),
    });
  }

  return (
    <li className="space-y-2 rounded-xl border border-border p-3">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_4rem]">
        <label>
          <span className="mb-1 block text-xs text-muted-foreground">Nome da oferta</span>
          <Input value={label} placeholder="Kit 2 unidades" onChange={event => setLabel(event.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted-foreground">Código no link</span>
          <Input value={slug} placeholder={slugify(label) || "kit-2"} onChange={event => setSlug(event.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted-foreground">Qtd.</span>
          <Input value={quantity} inputMode="numeric" onChange={event => setQuantity(event.target.value)} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <label>
          <span className="mb-1 block text-xs text-muted-foreground">Preço (R$)</span>
          <Input value={price} inputMode="decimal" onChange={event => setPrice(event.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted-foreground">De (R$)</span>
          <Input value={compare} inputMode="decimal" placeholder="opcional" onChange={event => setCompare(event.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted-foreground">Comissão (R$)</span>
          <Input
            value={commission}
            inputMode="decimal"
            placeholder={`Programa: ${money(
              offerCommissionCents(
                { commissionCents: null, quantity: Math.max(1, Number(quantity) || 1), priceCents: parseMoneyToCents(price) ?? 0 },
                programCommissionCents
              )
            ) || "0,00"}`}
            title="Vazio = comissão do Programa × quantidade"
            onChange={event => setCommission(event.target.value)}
          />
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted-foreground">Frete (R$)</span>
          <Input value={shipping} inputMode="decimal" placeholder="0 = grátis" onChange={event => setShipping(event.target.value)} />
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted-foreground">Ordem</span>
          <Input value={order} inputMode="numeric" onChange={event => setOrder(event.target.value)} />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)} />
          Ativa no checkout
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {checkoutUrl && (
            <Button type="button" size="sm" variant="ghost" onClick={() => copy(checkoutUrl)}>
              <Copy className="mr-1 h-3.5 w-3.5" /> Link do checkout
            </Button>
          )}
          {offer && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={remove.isPending}
              onClick={() => {
                if (window.confirm(`Remover a oferta "${offer.label}"?`)) remove.mutate({ id: offer.id });
              }}
              aria-label="Remover oferta"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button type="button" size="sm" disabled={label.trim().length < 2 || !price || save.isPending} onClick={submit}>
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : offer ? "Salvar" : "Adicionar oferta"}
          </Button>
        </div>
      </div>
    </li>
  );
}

function PageSettings({
  brandProductId,
  landingUrl,
  gtmId,
}: {
  brandProductId: number;
  landingUrl: string | null;
  gtmId: string | null;
}) {
  const utils = trpc.useUtils();
  const [landing, setLanding] = useState(landingUrl ?? "");
  const [gtm, setGtm] = useState(gtmId ?? "");
  const save = trpc.salesCheckout.admin.savePage.useMutation({
    onSuccess: () => {
      toast.success("Página salva");
      void utils.salesCheckout.admin.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  return (
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_10rem_auto] sm:items-end">
      <div>
        <Label>Landing page (https://...)</Label>
        <Input value={landing} placeholder="https://xicleevc.com" onChange={event => setLanding(event.target.value)} />
      </div>
      <div>
        <Label>Tag Manager</Label>
        <Input value={gtm} placeholder="GTM-XXXXXXX" onChange={event => setGtm(event.target.value.toUpperCase())} />
      </div>
      <Button
        type="button"
        variant="outline"
        disabled={save.isPending}
        onClick={() => save.mutate({ brandProductId, landingUrl: landing.trim(), gtmId: gtm.trim() })}
      >
        Salvar página
      </Button>
    </div>
  );
}

/**
 * Admin → ofertas do checkout próprio. Cada produto pode ter várias ofertas (1 unidade, kit 2...),
 * cada uma com preço, frete e comissão da afiliada (vazia = Programa × quantidade). A landing page e o GTM ficam por produto.
 */
export function ProductOffersAdmin() {
  const sales = trpc.affiliateProgram.admin.sales.useQuery();
  const list = trpc.salesCheckout.admin.list.useQuery();
  const [productId, setProductId] = useState<number | null>(null);

  const products = useMemo(
    () =>
      [...(sales.data?.products ?? [])].sort(
        (a, b) => a.brandName.localeCompare(b.brandName, "pt-BR") || a.name.localeCompare(b.name, "pt-BR")
      ),
    [sales.data]
  );
  const offers = (list.data?.offers ?? []) as Offer[];
  const pages = list.data?.pages ?? [];
  const configured = products.filter(
    product => offers.some(offer => offer.brandProductId === product.id) || pages.some(page => page.brandProductId === product.id)
  );
  const product = products.find(item => item.id === productId) ?? null;
  const productOffers = product ? offers.filter(offer => offer.brandProductId === product.id) : [];
  const page = product ? pages.find(item => item.brandProductId === product.id) : undefined;
  const automatic = product && !productOffers.some(offer => offer.active) ? autoOffer(product) : null;
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  return (
    <Card className="space-y-4 p-5">
      <div className="space-y-1">
        <h2 className="font-semibold">Ofertas do checkout próprio</h2>
        <p className="text-sm text-muted-foreground">
          Todo produto com preço no Programa já tem checkout: 1 unidade, frete grátis e comissão do Programa. Cadastre
          ofertas aqui só para kits ou preços diferentes. A landing page do produto recebe quem clica no link da afiliada
          (/oferta/marca/produto?a=usuário), e o botão Comprar da landing abre o checkout.
        </p>
      </div>

      {list.data && !list.data.ready && <p className="text-sm text-amber-700">{list.data.message}</p>}

      {configured.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {configured.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => setProductId(item.id)}
              className={`rounded-full border px-3 py-1 text-xs ${item.id === productId ? "border-foreground bg-muted" : "border-border"}`}
            >
              {item.brandName} · {item.name} ({offers.filter(offer => offer.brandProductId === item.id).length})
            </button>
          ))}
        </div>
      )}

      <div>
        <Label htmlFor="produto-oferta">Produto</Label>
        <select
          id="produto-oferta"
          className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
          value={productId ?? ""}
          onChange={event => setProductId(event.target.value ? Number(event.target.value) : null)}
        >
          <option value="">Escolha um produto</option>
          {products.map(item => (
            <option key={item.id} value={item.id}>
              {item.brandName} · {item.name}
              {item.priceCents ? ` · ${formatCents(item.priceCents)}` : ""}
            </option>
          ))}
        </select>
      </div>

      {product && list.data?.ready && (
        <div className="space-y-4" key={product.id}>
          <PageSettings
            key={`page-${product.id}-${page?.landingUrl ?? ""}-${page?.gtmId ?? ""}`}
            brandProductId={product.id}
            landingUrl={page?.landingUrl ?? null}
            gtmId={page?.gtmId ?? null}
          />
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>Link da afiliada:</span>
            <code className="rounded bg-muted px-1.5 py-0.5">
              {origin}/oferta/{product.brandSlug}/{product.slug}?a=usuario
            </code>
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border p-3 text-sm">
            {automatic ? (
              <span>
                Checkout automático: {automatic.label} · {formatCents(automatic.priceCents)} · frete grátis · comissão do
                Programa
              </span>
            ) : productOffers.some(offer => offer.active) ? (
              <span>Checkout com as ofertas abaixo.</span>
            ) : (
              <span className="text-amber-700">Sem preço no Programa: cadastre o preço para o checkout nascer.</span>
            )}
            {(automatic || productOffers.some(offer => offer.active)) && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => copy(`${origin}${checkoutPath(product.brandSlug, product.slug)}`)}
              >
                <Copy className="mr-1 h-3.5 w-3.5" /> Link do checkout
              </Button>
            )}
          </div>
          <ul className="space-y-3">
            {productOffers.map(offer => (
              <OfferRow
                key={`${offer.id}-${offer.slug}-${offer.priceCents}-${offer.commissionCents}-${offer.shippingCents}-${offer.active}-${offer.sortOrder}`}
                offer={offer}
                brandProductId={product.id}
                nextOrder={offer.sortOrder}
                programCommissionCents={product.commissionCents ?? null}
                checkoutUrl={`${origin}${checkoutPath(product.brandSlug, product.slug, offer.slug)}`}
              />
            ))}
            <OfferRow
              key={`new-${product.id}-${productOffers.length}`}
              brandProductId={product.id}
              nextOrder={productOffers.length}
              programCommissionCents={product.commissionCents ?? null}
            />
          </ul>
        </div>
      )}
    </Card>
  );
}
