import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "./db";
import { orders, type StoreOrder } from "@/db/schema";
import {
  assertCaptured,
  assertProviderOrder,
  razorpayRequest,
  type RazorpayOrder,
  type RazorpayPayment,
} from "./razorpay.server";
export async function applyCapturedPayment(
  order: StoreOrder,
  payment: RazorpayPayment,
) {
  if (!assertCaptured(payment, order)) return false;
  const db = await getDb();
  const method = payment.method ?? "";
  const changed = await db
    .update(orders)
    .set({
      status: "paid",
      paymentState: "paid",
      razorpayPaymentId: payment.id,
      paymentMethod: /^[a-z][a-z_]{1,29}$/.test(method) ? method : "",
    })
    .where(
      and(
        eq(orders.id, order.id),
        eq(orders.status, "pending"),
        eq(orders.stockState, "reserved"),
      ),
    )
    .returning({ id: orders.id });
  // Guarded transition plus SQL triggers make duplicate callbacks/webhooks harmless.
  if (changed.length) {
    const { deliverNotification } = await import("./order-flow.server");
    await deliverNotification(order.id).catch(() => {});
  }
  if (changed.length || order.paidAt) return true;
  const current = await db
    .select({ paidAt: orders.paidAt })
    .from(orders)
    .where(eq(orders.id, order.id))
    .get();
  return !!current?.paidAt;
}
export async function reconcileRazorpay(
  order: StoreOrder,
): Promise<
  "unstarted" | "open" | "processing" | "paid" | "unknown" | "expired"
> {
  if (order.paidAt) return "paid";
  if (order.status === "expired") return "expired";
  if (!order.attemptAt) return "unstarted";
  const db = await getDb();
  try {
    if (!order.razorpayOrderId) {
      const results = await razorpayRequest<{ items: RazorpayOrder[] }>(
        `/orders?receipt=${encodeURIComponent(order.id)}&count=100`,
      );
      const matches = results.items.filter((o) => o.receipt === order.id);
      if (matches.length !== 1) return "unknown";
      assertProviderOrder(matches[0]!, order);
      await db
        .update(orders)
        .set({ razorpayOrderId: matches[0]!.id, paymentState: "open" })
        .where(and(eq(orders.id, order.id), isNull(orders.razorpayOrderId)));
      order = { ...order, razorpayOrderId: matches[0]!.id };
    }
    const provider = await razorpayRequest<RazorpayOrder>(
      `/orders/${order.razorpayOrderId}`,
    );
    assertProviderOrder(provider, order);
    if (provider.status === "paid" || provider.status === "attempted") {
      const payments = await razorpayRequest<{ items: RazorpayPayment[] }>(
        `/orders/${provider.id}/payments`,
      );
      for (const p of payments.items)
        if (await applyCapturedPayment(order, p)) return "paid";
      if (payments.items.some((p) => p.status === "authorized"))
        return "processing";
    }
    return "open";
  } catch {
    return "unknown";
  }
}
