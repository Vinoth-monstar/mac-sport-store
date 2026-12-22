import { createServerFn } from "@tanstack/react-start";
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { currentUser } from "@/lib/session.server";
import {
  guestOrderKey,
  identityFilter,
  orderAccessFilter,
} from "@/lib/order-access.server";
import { resolveCartOwner } from "@/lib/cart-owner.server";
import {
  cartItems,
  orders,
  products,
  profiles,
  variants,
  orderEvents,
} from "@/db/schema";
import { checkoutInput } from "@/lib/store-input";
import { deliveryCharge, eligibleForCod, orderIdInput } from "@/lib/commerce";
import {
  paymentAvailability,
  readStoreSettings,
} from "@/lib/store-settings.server";
import { expireUnstartedOrders } from "@/lib/order-expiry.server";
import { findCoupon } from "./store";

async function checkoutRows(userId: string) {
  return (await getDb())
    .select({
      variantId: variants.id,
      name: products.name,
      size: variants.size,
      color: variants.color,
      image: products.image,
      price: products.price,
      stock: variants.stock,
      active: products.active,
      quantity: cartItems.quantity,
    })
    .from(cartItems)
    .innerJoin(variants, eq(cartItems.variantId, variants.id))
    .innerJoin(products, eq(variants.productId, products.id))
    .where(eq(cartItems.userId, userId));
}
export const getCheckout = createServerFn({ method: "GET" }).handler(
  async () => {
    await expireUnstartedOrders();
    const viewer = await currentUser();
    const [owner, guestKey, availability, settings] = await Promise.all([
      resolveCartOwner(viewer?.id ?? null),
      viewer ? null : guestOrderKey(true),
      paymentAvailability(),
      readStoreSettings(),
    ]);
    const db = await getDb();
    const [items, profile, pending] = await Promise.all([
      owner ? checkoutRows(owner) : [],
      viewer
        ? db.select().from(profiles).where(eq(profiles.userId, viewer.id)).get()
        : null,
      db
        .select({ id: orders.id })
        .from(orders)
        .where(
          and(
            identityFilter(viewer?.id ?? null, guestKey),
            eq(orders.status, "pending"),
            eq(orders.isSample, false),
          ),
        )
        .get(),
    ]);
    return {
      email: viewer?.email ?? "",
      guest: !viewer,
      items,
      profile: profile ?? {
        name: viewer?.name ?? "",
        phone: "",
        address: "",
        city: "",
        state: "",
        postcode: "",
      },
      pendingId: pending?.id ?? null,
      draftId: crypto.randomUUID(),
      ...availability,
      settings: { ...settings, gstinDraft: "" },
    };
  },
);
export const prepareOrder = createServerFn({ method: "POST" })
  .validator((v) =>
    checkoutInput
      .extend({ couponCode: z.string().trim().max(30).default("") })
      .parse(v),
  )
  .handler(async ({ data }) => {
    await expireUnstartedOrders();
    const viewer = await currentUser();
    const owner = await resolveCartOwner(viewer?.id ?? null);
    const guestKey = viewer ? null : await guestOrderKey();
    const email = viewer?.email ?? data.email;
    if (!owner || (!viewer && !guestKey))
      return { error: "Reload checkout to continue with your shopping bag." };
    if (!email)
      return { error: "Enter an email address for your order confirmation." };
    const db = await getDb();
    const identity = identityFilter(viewer?.id ?? null, guestKey);
    const findSaved = () =>
      db
        .select({ id: orders.id })
        .from(orders)
        .where(
          and(
            identity,
            eq(orders.isSample, false),
            sql`(${orders.id}=${data.orderId} or ${orders.status}='pending')`,
          ),
        )
        .get();
    const existing = await findSaved();
    if (existing) return { orderId: existing.id };
    if (
      data.paymentMethod === "razorpay" &&
      !(await paymentAvailability()).connected
    )
      return {
        error:
          "Online payments are not available yet. Your shopping bag is saved.",
      };
    const items = await checkoutRows(owner);
    if (!items.length) return { error: "Your bag is empty." };
    if (
      items.some(
        (i) =>
          !i.active ||
          i.stock < i.quantity ||
          i.quantity < 1 ||
          i.quantity > 10,
      )
    )
      return {
        error: "Stock changed. Update your shopping bag before continuing.",
      };
    const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
    let coupon;
    try {
      coupon = await findCoupon(data.couponCode, subtotal);
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Coupon unavailable." };
    }
    const settings = await readStoreSettings();
    const shipping = deliveryCharge(subtotal - coupon.discount, settings);
    const total = subtotal - coupon.discount + shipping;
    if (
      data.paymentMethod === "cod" &&
      !eligibleForCod(settings, data.postcode, total)
    )
      return {
        error:
          "Cash on delivery is unavailable for this PIN code or order total.",
      };
    if (total < 100)
      return {
        error:
          "The minimum payable total is ₹1. Remove the coupon or add an item.",
      };
    try {
      await db.insert(orders).values({
        id: data.orderId,
        userId: viewer?.id ?? null,
        guestKeyHash: guestKey,
        guestCartOwner: viewer ? null : owner,
        customerName: data.name,
        email,
        phone: data.phone,
        address: data.address,
        city: data.city,
        state: data.state,
        postcode: data.postcode,
        total,
        shipping,
        discount: coupon.discount,
        couponCode: coupon.code,
        status: "pending",
        stockState: "reserved",
        paymentState: "unstarted",
        paymentProvider: data.paymentMethod,
        paymentMethod: data.paymentMethod === "cod" ? "cod" : "",
        itemsJson: JSON.stringify(
          items.map(({ stock: _s, active: _a, ...item }) => item),
        ),
        createdAt: new Date().toISOString(),
        isSample: false,
      });
      if (data.paymentMethod === "cod") {
        const { deliverNotification } = await import("@/lib/order-flow.server");
        await deliverNotification(data.orderId).catch(() => {});
      }
      return { orderId: data.orderId };
    } catch {
      const saved = await findSaved();
      return saved
        ? { orderId: saved.id }
        : {
            error:
              "Stock, prices or the coupon changed. Check your bag and try again. No payment was started.",
          };
    }
  });
export const inspectPreparedOrder = createServerFn({ method: "GET" })
  .validator((value) => orderIdInput.parse(value))
  .handler(async ({ data }) => {
    const db = await getDb();
    return (
      (await db
        .select({ id: orders.id })
        .from(orders)
        .where(await orderAccessFilter(data.orderId))
        .get()) ?? null
    );
  });
export const startRazorpay = createServerFn({ method: "POST" })
  .validator((v) => orderIdInput.extend({ agreed: z.literal(true) }).parse(v))
  .handler(async ({ data }) => {
    const { ownedOrder } = await import("@/lib/order-flow.server");
    let order = await ownedOrder(data.orderId);
    if (order.paymentProvider !== "razorpay" || order.status !== "pending")
      throw new Error("This order cannot start a payment.");
    if (!(await paymentAvailability()).connected)
      throw new Error("Online payments are not available yet.");
    const { razorpayRequest, assertProviderOrder, RazorpayError } =
      await import("@/lib/razorpay.server");
    const { reconcileRazorpay } = await import("@/lib/razorpay-flow.server");
    const db = await getDb();
    if (order.razorpayOrderId || order.attemptAt) {
      await reconcileRazorpay(order);
      order = await ownedOrder(data.orderId);
    }
    if (!order.razorpayOrderId) {
      if (order.attemptAt)
        throw new Error(
          "The original payment request needs review. Refresh this order or contact the store. Do not create another payment.",
        );
      const claim = await db
        .update(orders)
        .set({ paymentState: "creating", attemptAt: new Date().toISOString() })
        .where(
          and(
            eq(orders.id, order.id),
            eq(orders.status, "pending"),
            isNull(orders.attemptAt),
            isNull(orders.razorpayOrderId),
          ),
        )
        .returning({ id: orders.id });
      if (!claim.length)
        throw new Error(
          "Payment is being prepared. Refresh the order before continuing.",
        );
      try {
        const provider = await razorpayRequest<
          import("@/lib/razorpay.server").RazorpayOrder
        >("/orders", {
          amount: order.total,
          currency: "INR",
          receipt: order.id,
          notes: { store_order_id: order.id },
          partial_payment: false,
        });
        assertProviderOrder(provider, order);
        await db
          .update(orders)
          .set({ razorpayOrderId: provider.id, paymentState: "open" })
          .where(and(eq(orders.id, order.id), isNull(orders.razorpayOrderId)));
      } catch (error) {
        const rejected = error instanceof RazorpayError && !error.uncertain;
        await db
          .update(orders)
          .set({
            paymentState: rejected ? "unstarted" : "unknown",
            ...(rejected ? { attemptAt: null } : {}),
          })
          .where(and(eq(orders.id, order.id), isNull(orders.razorpayOrderId)));
        throw new Error(
          rejected
            ? "The payment provider declined this request. Check your order before retrying."
            : "Payment preparation could not be confirmed. Refresh this saved order before continuing.",
        );
      }
      order = await ownedOrder(data.orderId);
    }
    await reconcileRazorpay(order);
    order = await ownedOrder(data.orderId);
    if (order.paidAt) return { paid: true as const };
    return {
      paid: false as const,
      key: process.env.RAZORPAY_KEY_ID!,
      providerOrderId: order.razorpayOrderId!,
      amount: order.total,
      currency: "INR",
      name: "MAC Sport",
      prefill: {
        name: order.customerName,
        email: order.email,
        contact: order.phone,
      },
      mode: (await paymentAvailability()).mode,
    };
  });
export const verifyRazorpay = createServerFn({ method: "POST" })
  .validator((v) =>
    orderIdInput
      .extend({
        razorpay_order_id: z.string().regex(/^order_[a-zA-Z0-9]+$/),
        razorpay_payment_id: z.string().regex(/^pay_[a-zA-Z0-9]+$/),
        razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/i),
      })
      .parse(v),
  )
  .handler(async ({ data }) => {
    const { ownedOrder } = await import("@/lib/order-flow.server");
    const order = await ownedOrder(data.orderId);
    const { verifyHmac, razorpayRequest } =
      await import("@/lib/razorpay.server");
    if (
      order.paymentProvider !== "razorpay" ||
      !order.razorpayOrderId ||
      data.razorpay_order_id !== order.razorpayOrderId ||
      !process.env.RAZORPAY_KEY_SECRET ||
      !(await verifyHmac(
        `${order.razorpayOrderId}|${data.razorpay_payment_id}`,
        data.razorpay_signature,
        process.env.RAZORPAY_KEY_SECRET,
      ))
    )
      throw new Error(
        "Payment verification failed. Refresh your order or contact support.",
      );
    const payment = await razorpayRequest<
      import("@/lib/razorpay.server").RazorpayPayment
    >(`/payments/${data.razorpay_payment_id}`);
    const { applyCapturedPayment } = await import("@/lib/razorpay-flow.server");
    await applyCapturedPayment(order, payment);
    return { success: true };
  });
export const getOrder = createServerFn({ method: "GET" })
  .validator((v) => orderIdInput.parse(v))
  .handler(async ({ data }) => {
    const { orderSnapshot } = await import("@/lib/order-flow.server");
    return orderSnapshot(data.orderId);
  });
export const sendOrderEmail = createServerFn({ method: "POST" })
  .validator((v) => orderIdInput.parse(v))
  .handler(async ({ data }) => {
    const { ownedOrder, deliverNotification } =
      await import("@/lib/order-flow.server");
    await ownedOrder(data.orderId);
    return deliverNotification(data.orderId);
  });
export const cancelUnstartedOrder = createServerFn({ method: "POST" })
  .validator((v) => orderIdInput.parse(v))
  .handler(async ({ data }) => {
    const db = await getDb();
    const access = await orderAccessFilter(data.orderId);
    const changed = await db
      .update(orders)
      .set({ status: "expired", paymentState: "cancelled_before_payment" })
      .where(
        and(
          access,
          eq(orders.status, "pending"),
          isNull(orders.attemptAt),
          isNull(orders.stripeSession),
          isNull(orders.razorpayOrderId),
        ),
      )
      .returning({ id: orders.id });
    return changed.length
      ? { success: true }
      : {
          error:
            "Payment may have started. Request assistance for this saved order.",
        };
  });
export const requestOrderHelp = createServerFn({ method: "POST" })
  .validator((v) =>
    orderIdInput
      .extend({
        type: z.enum(["cancellation", "return"]),
        reason: z.string().trim().min(10).max(2000),
      })
      .parse(v),
  )
  .handler(async ({ data }) => {
    const { ownedOrder } = await import("@/lib/order-flow.server");
    const order = await ownedOrder(data.orderId);
    if (
      (!order.paidAt &&
        !(
          order.paymentProvider === "cod" &&
          order.status === "processing" &&
          data.type === "cancellation"
        )) ||
      ["refunded", "cancelled"].includes(order.status)
    )
      return { error: "Contact support for help with this order." };
    if (data.type === "return") {
      if (order.status !== "delivered")
        return { error: "Returns can be requested after delivery." };
      const setting = await readStoreSettings();
      const delivered = await (
        await getDb()
      )
        .select()
        .from(orderEvents)
        .where(
          and(
            eq(orderEvents.orderId, order.id),
            eq(orderEvents.status, "delivered"),
          ),
        )
        .get();
      if (
        !delivered ||
        setting.returnDays === 0 ||
        Date.now() - new Date(delivered.createdAt).getTime() >
          setting.returnDays * 86400000
      )
        return {
          error:
            "The online return window has closed. Contact support for assistance.",
        };
    }
    if (
      data.type === "cancellation" &&
      ["shipped", "delivered", "return_received"].includes(order.status)
    )
      return {
        error:
          "This order has already shipped. Contact support about a return.",
      };
    const db = await getDb();
    const changed = await db
      .update(orders)
      .set({ requestType: data.type, requestReason: data.reason })
      .where(
        and(
          eq(orders.id, order.id),
          eq(orders.status, order.status),
          eq(orders.requestType, ""),
        ),
      )
      .returning({ id: orders.id });
    return changed.length
      ? { success: true }
      : {
          error: "A request is already open or this order changed. Refresh it.",
        };
  });
