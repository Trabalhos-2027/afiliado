import type { VercelRequest, VercelResponse } from "@vercel/node";
import { confirmAffiliateOrder } from "../../server/affiliateProgramDb";
import { checkInfinitePayPayment } from "../../server/_core/infinitepay";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false });
    return;
  }
  const body = (req.body ?? {}) as {
    order_nsu?: string;
    transaction_nsu?: string;
    invoice_slug?: string;
    slug?: string;
    capture_method?: string;
  };
  const orderNsu = body.order_nsu;
  const transactionNsu = body.transaction_nsu;
  const slug = body.invoice_slug || body.slug;
  if (!orderNsu || !transactionNsu || !slug) {
    res.status(400).json({ ok: false });
    return;
  }
  try {
    const check = await checkInfinitePayPayment({ orderNsu, transactionNsu, slug });
    await confirmAffiliateOrder({
      orderNsu,
      transactionNsu,
      invoiceSlug: slug,
      captureMethod: check.captureMethod ?? body.capture_method ?? null,
      paid: check.paid,
    });
    res.status(200).json({ ok: true });
  } catch (error) {
    console.warn("[InfinitePay webhook]", error);
    res.status(400).json({ ok: false });
  }
}
