import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  orders,
  orderItems,
  orderNotifications,
  orderEvents,
} from "@/db/schema";
import type { StoreOrder } from "@/db/schema";
import type { CheckoutRecovery } from "@/lib/monstarx/checkout";
import { retrieveCheckoutSession } from "@/lib/monstarx/stripe.server";
import type { CheckoutSessionState } from "@/lib/monstarx/stripe.server";
import { sendEmail } from "@/lib/email";

export async function ownedOrder(orderId: string) {
  const { orderAccessFilter } = await import("./order-access.server");
  const db = await getDb();
  const order = await db
    .select()
    .from(orders)
    .where(await orderAccessFilter(orderId))
    .get();
  if (!order)
    throw new Error("This order is unavailable in this browser or account.");
  return order;
}
export function expectedOrder(order: StoreOrder) {
  return {
    clientReferenceId: order.id,
    amountTotal: order.total,
    currency: "inr",
  };
}
export async function applyProviderState(
  order: StoreOrder,
  state: CheckoutSessionState,
): Promise<CheckoutRecovery> {
  if (
    state.mode !== "payment" ||
    state.clientReferenceId !== order.id ||
    state.amountTotal !== order.total ||
    state.currency !== "inr"
  )
    throw new Error("Payment details need review. Please contact the store.");
  const db = await getDb();
  // The guarded update and database triggers fulfill once, with atomic inventory and cart changes.
  if (
    state.paymentConfirmed &&
    state.paymentStatus === "paid" &&
    state.providerStatus === "complete"
  ) {
    const fulfilled = await db
      .update(orders)
      .set({ status: "paid", paymentState: "paid" })
      .where(
        and(
          eq(orders.id, order.id),
          eq(orders.status, "pending"),
          eq(orders.stockState, "reserved"),
        ),
      )
      .returning({ id: orders.id });
    const saved = fulfilled.length
      ? null
      : await db
          .select({ paidAt: orders.paidAt })
          .from(orders)
          .where(eq(orders.id, order.id))
          .get();
    return fulfilled.length || saved?.paidAt
      ? { state: "complete" }
      : { state: "unknown" };
  }
  if (state.state === "expired" && state.canStartNewAttempt) {
    await db
      .update(orders)
      .set({ status: "expired", paymentState: "expired" })
      .where(and(eq(orders.id, order.id), eq(orders.status, "pending")));
    return { state: "expired", canStartNewAttempt: true };
  }
  if (state.state === "open") {
    await db
      .update(orders)
      .set({ paymentState: "open" })
      .where(and(eq(orders.id, order.id), eq(orders.status, "pending")));
    return { state: "open", url: state.url };
  }
  await db
    .update(orders)
    .set({ paymentState: "processing" })
    .where(and(eq(orders.id, order.id), eq(orders.status, "pending")));
  return { state: "processing" };
}
export async function readPayment(
  order: StoreOrder,
): Promise<CheckoutRecovery> {
  if (order.paidAt) return { state: "complete" };
  if (order.status === "expired")
    return { state: "expired", canStartNewAttempt: true };
  if (!order.stripeSession || !process.env.STRIPE_SECRET_KEY)
    return { state: "unknown" };
  try {
    return await applyProviderState(
      order,
      await retrieveCheckoutSession(order.stripeSession, {
        expected: expectedOrder(order),
        timeoutMs: 10000,
      }),
    );
  } catch {
    return { state: "unknown" };
  }
}
export async function orderSnapshot(orderId: string) {
  const original = await ownedOrder(orderId);
  const { reconcileRazorpay } = await import("./razorpay-flow.server");
  const legacy =
    original.paymentProvider === "stripe" ? await readPayment(original) : null;
  const payment = legacy
    ? legacy.state === "complete"
      ? "paid"
      : legacy.state
    : original.paymentProvider === "razorpay"
      ? await reconcileRazorpay(original)
      : "unstarted";
  const order = await ownedOrder(orderId);
  const db = await getDb();
  const [items, notifications, events] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
    db
      .select({
        event: orderNotifications.event,
        state: orderNotifications.state,
      })
      .from(orderNotifications)
      .where(eq(orderNotifications.orderId, order.id)),
    db
      .select()
      .from(orderEvents)
      .where(eq(orderEvents.orderId, order.id))
      .orderBy(asc(orderEvents.id)),
  ]);
  const { paymentAvailability, readStoreSettings } =
    await import("./store-settings.server");
  // Never expose saved provider parameters, internal notes or API secrets to the customer.
  const {
    attemptParams: _params,
    attemptKey: _key,
    staffNote: _note,
    itemsJson: _json,
    guestKeyHash: _guestKey,
    guestCartOwner: _guestCart,
    ...publicOrder
  } = order;
  return {
    order: {
      ...publicOrder,
      refundId: order.paymentProvider === "cod" ? null : publicOrder.refundId,
    },
    items,
    notifications,
    events,
    payment,
    legacyUrl: legacy?.state === "open" ? legacy.url : null,
    availability: await paymentAvailability(),
    settings: { ...(await readStoreSettings()), gstinDraft: "" },
    unstarted: order.status === "pending" && !order.attemptAt,
  };
}
export async function deliverNotification(orderId: string) {
  const db = await getDb();
  const order = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .get();
  if (
    !order ||
    order.isSample ||
    (!order.paidAt &&
      !(
        order.paymentProvider === "cod" &&
        order.paymentState === "awaiting_collection"
      ))
  )
    return { warning: null };
  const notification = await db
    .select()
    .from(orderNotifications)
    .where(
      and(
        eq(orderNotifications.orderId, orderId),
        eq(orderNotifications.state, "queued"),
      ),
    )
    .orderBy(asc(orderNotifications.createdAt))
    .get();
  if (!notification) return { warning: null };
  // Claim before sending: repeated provider events cannot send the same message twice.
  const claim = await db
    .update(orderNotifications)
    .set({ state: "sending" })
    .where(
      and(
        eq(orderNotifications.id, notification.id),
        eq(orderNotifications.state, "queued"),
      ),
    )
    .returning({ id: orderNotifications.id });
  if (!claim.length) return { warning: null };
  try {
    const result = await sendEmail({
      to: order.email,
      fromName: "MAC Sport",
      subject: ["paid", "confirmed"].includes(notification.event)
        ? "Your MAC Sport order is confirmed"
        : `Your MAC Sport order is ${notification.event}`,
      text: `Hi ${order.customerName},\n\n${notification.event === "paid" ? "Payment received. Your order is confirmed." : notification.event === "confirmed" ? "Your cash-on-delivery order is confirmed." : `Your order is now ${notification.event}.`}\nOrder: ${order.id}\nTotal: INR ${(order.total / 100).toFixed(2)}\n\nDelivery: ${order.address}, ${order.city}, ${order.state} ${order.postcode}\n\n${order.userId ? "Sign in to your MAC Sport account to view your order." : "Open your saved order on the device used for checkout. Contact support with the order reference if you need help."}\nQuestions? info@macsport.in\n\nKeep moving,\nMAC Sport`,
    });
    await db
      .update(orderNotifications)
      .set({ state: result.skipped?.length ? "skipped" : "sent" })
      .where(eq(orderNotifications.id, notification.id));
    return {
      warning: result.skipped?.length
        ? "Order saved. This email address cannot receive messages; view your order here."
        : null,
    };
  } catch {
    await db
      .update(orderNotifications)
      .set({ state: "unconfirmed" })
      .where(eq(orderNotifications.id, notification.id));
    return {
      warning:
        "Your order is saved, but email delivery could not be confirmed. Check your inbox and this order page; no duplicate email was sent.",
    };
  }
}
