import { loadGtm, pushEventOnce } from "@/lib/gtm";
import { applyTracking, trackPurchase } from "@/lib/tracking";
import { trpc } from "@/lib/trpc";
import { formatCents } from "@shared/salesPanel";
import { CheckCircle2, Clock, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Volta da InfinitePay no checkout próprio (/compra/retorno?order_nsu=...&transaction_nsu=...&slug=...).
 * Confirma o pagamento pelo mesmo caminho de /oferta/retorno e, com a compra paga,
 * manda o evento "purchase" para o GTM do produto (Meta, TikTok e GA4 configurados lá).
 */
export default function OwnCheckoutReturn() {
  const params = new URLSearchParams(window.location.search);
  const orderNsu = params.get("order_nsu") ?? "";
  const transactionNsu = params.get("transaction_nsu") ?? "";
  const slug = params.get("slug") ?? "";
  const confirm = trpc.affiliateProgram.confirmReturn.useMutation();
  const tracking = trpc.tracking.settings.useQuery(undefined, { retry: false });
  const [started, setStarted] = useState(false);
  const canConfirm = Boolean(orderNsu && transactionNsu && slug);
  const receipt = trpc.salesCheckout.receipt.useQuery(
    { orderNsu },
    { enabled: Boolean(orderNsu) && (!canConfirm || confirm.isSuccess || confirm.isError), retry: 1 }
  );

  useEffect(() => {
    if (started || !canConfirm) return;
    setStarted(true);
    confirm.mutate({ orderNsu, transactionNsu, slug });
  }, [started, canConfirm, orderNsu, transactionNsu, slug, confirm]);

  const data = receipt.data;
  const paid = confirm.data?.paid || data?.status === "paid";

  useEffect(() => {
    if (!data) return;
    loadGtm(data.gtmId);
    if (!paid) return;
    const value = data.amountCents / 100;
    pushEventOnce(`${data.orderNsu}_purchase`, "purchase", {
      event_id: `venda_${data.orderNsu}`,
      user_data: data.userData,
      payment_type: data.captureMethod ?? undefined,
      ecommerce: {
        transaction_id: data.orderNsu,
        currency: "BRL",
        value,
        coupon: data.couponCode ?? undefined,
        items: [
          {
            item_id: data.offerLabel ?? String(data.productId),
            item_name: `${data.productName}${data.offerLabel ? ` - ${data.offerLabel}` : ""}`,
            item_brand: data.brandName,
            price: value,
            quantity: 1,
          },
        ],
      },
    });
    // Conversão nos pixels configurados direto no admin (fora do GTM).
    if (tracking.data) {
      applyTracking(tracking.data);
      try {
        const flag = `cc_px_${data.orderNsu}`;
        if (!localStorage.getItem(flag)) {
          localStorage.setItem(flag, "1");
          trackPurchase(tracking.data, { value, currency: "BRL", transactionId: data.orderNsu });
        }
      } catch {
        trackPurchase(tracking.data, { value, currency: "BRL", transactionId: data.orderNsu });
      }
    }
  }, [data, paid, tracking.data]);

  const loading = (canConfirm && confirm.isPending) || receipt.isLoading;
  const name = data?.firstName;

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-3 p-8 text-center">
      {loading ? (
        <Loader2 className="h-8 w-8 animate-spin" />
      ) : paid ? (
        <CheckCircle2 className="h-10 w-10 text-green-600" />
      ) : (
        <Clock className="h-10 w-10 text-amber-600" />
      )}
      <h1 className="text-2xl font-semibold">
        {loading
          ? "Conferindo o pagamento"
          : paid
            ? name
              ? `Pedido confirmado, ${name}!`
              : "Pedido confirmado!"
            : "Pedido recebido"}
      </h1>
      {!loading && (
        <p className="text-sm text-muted-foreground">
          {paid
            ? "O pagamento foi aprovado e o seu pedido vai para separação."
            : "Assim que a InfinitePay confirmar o pagamento, o pedido vai para separação. No Pix, isso costuma levar poucos minutos."}
        </p>
      )}
      {data && (
        <p className="text-sm">
          {data.productName}
          {data.offerLabel ? ` · ${data.offerLabel}` : ""} · {formatCents(data.amountCents)}
        </p>
      )}
      {orderNsu && <p className="text-xs text-muted-foreground">Pedido {orderNsu}</p>}
    </main>
  );
}
