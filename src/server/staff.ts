import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, or, like, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireStaff } from "@/lib/staff.server";
import {
  coupons,
  orders,
  products,
  variants,
  stockChanges,
  storeSettings,
  supportTickets,
} from "@/db/schema";
import { safeHttps, safeTracking, storeSettingsInput } from "@/lib/commerce";
import {
  paymentAvailability,
  readStoreSettings,
} from "@/lib/store-settings.server";
import { categories, sizes } from "@/lib/store-input";
export const getStaffDashboard = createServerFn({ method: "GET" }).handler(
  async () => {
    await requireStaff();
    const db = await getDb();
    const [catalog, stock, summary, discounts, tickets, settings, payment] =
      await Promise.all([
        db.select().from(products),
        db.select().from(variants),
        db
          .select({
            orders: sql<number>`count(*)`,
            revenue: sql<number>`coalesce(sum(case when paid_at is not null and refund_state!='processed' then total else 0 end),0)`,
            pending: sql<number>`sum(case when status='pending' then 1 else 0 end)`,
            requests: sql<number>`sum(case when request_type!='' then 1 else 0 end)`,
          })
          .from(orders)
          .where(eq(orders.isSample, false))
          .get(),
        db.select().from(coupons),
        db
          .select()
          .from(supportTickets)
          .orderBy(desc(supportTickets.createdAt))
          .limit(100),
        readStoreSettings(),
        paymentAvailability(),
      ]);
    return {
      catalog: catalog.map((p) => ({
        ...p,
        variants: stock.filter((v) => v.productId === p.id),
      })),
      summary,
      discounts,
      tickets,
      settings,
      payment,
    };
  },
);
export const getStaffOrders = createServerFn({ method: "GET" })
  .validator((v) =>
    z
      .object({
        q: z.string().max(150).default(""),
        status: z.string().max(30).default(""),
        page: z.number().int().min(0).max(10000).default(0),
      })
      .parse(v),
  )
  .handler(async ({ data }) => {
    await requireStaff();
    const db = await getDb();
    const q = `%${data.q.replace(/[\\%_]/g, "")}%`;
    const where = and(
      eq(orders.isSample, false),
      data.status ? eq(orders.status, data.status) : undefined,
      data.q
        ? or(
            like(orders.id, q),
            like(orders.email, q),
            like(orders.customerName, q),
          )
        : undefined,
    );
    const rows = await db
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(51)
      .offset(data.page * 50);
    return {
      rows: rows
        .slice(0, 50)
        .map(({ attemptParams: _p, attemptKey: _k, ...o }) => o),
      hasMore: rows.length > 50,
    };
  });
const productForm = z
  .object({
    id: z.string().min(1).max(80),
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(120),
    name: z.string().trim().min(3).max(120),
    category: z.enum(categories),
    audience: z.enum(["Men", "Women", "Unisex", "Kids"]),
    description: z.string().trim().min(20).max(5000),
    price: z.number().int().min(100).max(100000000),
    comparePrice: z.number().int().min(0).max(100000000),
    image: safeHttps,
    images: z.array(safeHttps).max(8),
    color: z.string().trim().min(1).max(80),
    badge: z.string().max(40),
    active: z.boolean(),
    fabric: z.string().max(300),
    fit: z.string().max(300),
    care: z.string().max(1000),
    sizeGuide: z.string().max(4000),
    variants: z
      .array(
        z.object({
          id: z.string().max(150),
          size: z.enum(sizes),
          stock: z.number().int().min(0).max(100000),
          expectedStock: z.number().int().min(0).optional(),
        }),
      )
      .min(1)
      .max(6),
  })
  .refine(
    (v) => v.comparePrice === 0 || v.comparePrice >= v.price,
    "Original price must be at least the sale price.",
  )
  .refine(
    (v) => new Set(v.variants.map((s) => s.size)).size === v.variants.length,
    "Each size must be unique.",
  );
export const saveProduct = createServerFn({ method: "POST" })
  .validator((v) => productForm.parse(v))
  .handler(async ({ data }) => {
    const actor = await requireStaff();
    const db = await getDb();
    const { variants: stock, images, ...fields } = data;
    const existing = await db
      .select()
      .from(products)
      .where(eq(products.id, data.id))
      .get();
    const payload = { ...fields, imagesJson: JSON.stringify(images) };
    if (!existing) {
      await db.insert(products).values({
        ...payload,
        active: false,
        createdAt: new Date().toISOString(),
      });
    } else {
      await db
        .update(products)
        .set({ ...payload, active: false })
        .where(eq(products.id, data.id));
    }
    try {
      for (const s of stock) {
        const current = await db
          .select()
          .from(variants)
          .where(
            and(eq(variants.productId, data.id), eq(variants.size, s.size)),
          )
          .get();
        if (!current) {
          await db.insert(variants).values({
            id: `${data.id}:${s.size}`,
            productId: data.id,
            size: s.size,
            stock: s.stock,
          });
        } else if (s.stock !== s.expectedStock) {
          if (s.expectedStock === undefined)
            throw new Error("Refresh the product before editing its stock.");
          await db.insert(stockChanges).values({
            id: crypto.randomUUID(),
            variantId: current.id,
            actorId: actor.id,
            previous: s.expectedStock,
            current: s.stock,
            createdAt: new Date().toISOString(),
          });
        }
      }
      await db
        .update(products)
        .set({ active: data.active })
        .where(eq(products.id, data.id));
      return { success: true };
    } catch {
      return {
        error:
          "Product details were saved as inactive. Stock changed during editing. Refresh, check every size and publish again.",
      };
    }
  });
export const setProductActive = createServerFn({ method: "POST" })
  .validator((v) =>
    z.object({ id: z.string().max(100), active: z.boolean() }).parse(v),
  )
  .handler(async ({ data }) => {
    await requireStaff();
    await (
      await getDb()
    )
      .update(products)
      .set({ active: data.active })
      .where(eq(products.id, data.id));
    return { success: true };
  });
export const saveSettings = createServerFn({ method: "POST" })
  .validator((v) => storeSettingsInput.parse(v))
  .handler(async ({ data }) => {
    await requireStaff();
    await (
      await getDb()
    )
      .insert(storeSettings)
      .values({ key: "store", value: JSON.stringify(data) })
      .onConflictDoUpdate({
        target: storeSettings.key,
        set: { value: JSON.stringify(data) },
      });
    return { success: true };
  });
export const saveCoupon = createServerFn({ method: "POST" })
  .validator((v) =>
    z
      .object({
        code: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z0-9_-]{3,30}$/),
        kind: z.enum(["percent", "fixed"]),
        value: z.number().int().min(1).max(1000000),
        minimum: z.number().int().min(0),
        maxUses: z.number().int().min(0),
        active: z.boolean(),
        endsAt: z.union([z.literal(""), z.iso.datetime()]),
      })
      .refine(
        (v) => v.kind !== "percent" || v.value <= 100,
        "Percent discounts cannot exceed 100.",
      )
      .parse(v),
  )
  .handler(async ({ data }) => {
    await requireStaff();
    await (
      await getDb()
    )
      .insert(coupons)
      .values(data)
      .onConflictDoUpdate({ target: coupons.code, set: data });
    return { success: true };
  });
const transitions: Record<string, string[]> = {
  paid: ["processing"],
  processing: ["shipped"],
  shipped: ["delivered"],
  delivered: ["return_received"],
  return_received: [],
};
export const updateFulfillment = createServerFn({ method: "POST" })
  .validator((v) =>
    z
      .object({
        orderId: z.string().max(100),
        status: z.enum([
          "processing",
          "shipped",
          "delivered",
          "return_received",
        ]),
        courier: z.string().trim().max(100),
        trackingNumber: z.string().trim().max(100),
        trackingUrl: safeTracking,
        staffNote: z.string().max(2000),
      })
      .parse(v),
  )
  .handler(async ({ data }) => {
    await requireStaff();
    const db = await getDb();
    const o = await db
      .select()
      .from(orders)
      .where(eq(orders.id, data.orderId))
      .get();
    if (!o?.paidAt || o.isSample || o.refundState !== "none")
      return {
        error:
          "Only verified paid orders without an active refund can be fulfilled.",
      };
    if (o.requestType === "cancellation" && data.status === "shipped")
      return { error: "Resolve the cancellation request before shipping." };
    if (
      data.status !== o.status &&
      !transitions[o.status]?.includes(data.status)
    )
      return {
        error: "This order status changed or the transition is unavailable.",
      };
    if (data.status === "return_received" && o.requestType !== "return")
      return {
        error: "A return request must exist before receiving a return.",
      };
    if (data.status === "shipped" && (!data.courier || !data.trackingNumber))
      return { error: "Add the courier and tracking number before shipping." };
    const saved = await db
      .update(orders)
      .set({
        status: data.status,
        courier: data.courier,
        trackingNumber: data.trackingNumber,
        trackingUrl: data.trackingUrl,
        staffNote: data.staffNote,
      })
      .where(
        and(
          eq(orders.id, o.id),
          eq(orders.status, o.status),
          eq(orders.refundState, "none"),
        ),
      )
      .returning({ id: orders.id });
    if (!saved.length) return { error: "The order changed. Refresh it." };
    const { deliverNotification } = await import("@/lib/order-flow.server");
    await deliverNotification(o.id).catch(() => {});
    return { success: true };
  });
export const resolveOrderRequest = createServerFn({ method: "POST" })
  .validator((v) =>
    z
      .object({
        orderId: z.string().max(100),
        note: z.string().trim().min(10).max(2000),
      })
      .parse(v),
  )
  .handler(async ({ data }) => {
    await requireStaff();
    await (
      await getDb()
    )
      .update(orders)
      .set({ requestType: "", staffNote: data.note })
      .where(eq(orders.id, data.orderId));
    return { success: true };
  });
export const resolveTicket = createServerFn({ method: "POST" })
  .validator((v) =>
    z.object({ id: z.uuid(), state: z.enum(["open", "closed"]) }).parse(v),
  )
  .handler(async ({ data }) => {
    await requireStaff();
    await (
      await getDb()
    )
      .update(supportTickets)
      .set({ state: data.state })
      .where(eq(supportTickets.id, data.id));
    return { success: true };
  });
export const refundOrder = createServerFn({ method: "POST" })
  .validator((v) =>
    z.object({ orderId: z.uuid(), confirmed: z.literal(true) }).parse(v),
  )
  .handler(async ({ data }) => {
    await requireStaff();
    const db = await getDb();
    const o = await db
      .select()
      .from(orders)
      .where(eq(orders.id, data.orderId))
      .get();
    if (
      !o?.paidAt ||
      !o.razorpayPaymentId ||
      o.paymentProvider !== "razorpay" ||
      !["paid", "processing", "return_received"].includes(o.status) ||
      !["cancellation", "return"].includes(o.requestType)
    )
      return {
        error:
          "Approve a cancellation before shipping, or receive a return, before refunding.",
      };
    const { razorpayRequest, RazorpayError } =
      await import("@/lib/razorpay.server");
    const { razorpayConfiguration } =
      await import("@/lib/store-settings.server");
    if (!razorpayConfiguration().configured)
      return {
        error:
          "Configure Razorpay before requesting a refund. No refund was started.",
      };
    if (o.refundState === "creating" || o.refundState === "unknown")
      return {
        error:
          "The original refund needs review in Razorpay. Do not issue another refund.",
      };
    const claimed = await db
      .update(orders)
      .set({ refundState: "creating" })
      .where(
        and(
          eq(orders.id, o.id),
          eq(orders.refundState, "none"),
          eq(orders.status, o.status),
        ),
      )
      .returning({ id: orders.id });
    if (!claimed.length)
      return { error: "A refund already exists or the order changed." };
    try {
      const refund = await razorpayRequest<{
        id: string;
        payment_id: string;
        amount: number;
        status: string;
      }>(`/payments/${o.razorpayPaymentId}/refund`, {
        amount: o.total,
        receipt: o.id,
        notes: { store_order_id: o.id },
      });
      if (
        refund.payment_id !== o.razorpayPaymentId ||
        refund.amount !== o.total ||
        !/^rfnd_[a-zA-Z0-9]+$/.test(refund.id)
      )
        throw new Error("Refund requires review");
      await db
        .update(orders)
        .set({
          refundId: refund.id,
          refundState: refund.status === "processed" ? "processed" : "pending",
          status: refund.status === "processed" ? "refunded" : "refund_pending",
        })
        .where(and(eq(orders.id, o.id), eq(orders.refundState, "creating")));
      return { success: true };
    } catch (error) {
      const rejected = error instanceof RazorpayError && !error.uncertain;
      await db
        .update(orders)
        .set({ refundState: rejected ? "none" : "unknown" })
        .where(and(eq(orders.id, o.id), eq(orders.refundState, "creating")));
      return {
        error: rejected
          ? "The provider rejected the refund request. Review the payment in Razorpay before trying again."
          : "Refund outcome is unconfirmed. Review this payment in Razorpay before taking further action.",
      };
    }
  });
export const reconcileRefund = createServerFn({ method: "POST" })
  .validator((v) => z.object({ orderId: z.uuid() }).parse(v))
  .handler(async ({ data }) => {
    await requireStaff();
    const db = await getDb();
    const o = await db
      .select()
      .from(orders)
      .where(eq(orders.id, data.orderId))
      .get();
    if (!o?.razorpayPaymentId || o.refundState === "none")
      return { error: "There is no refund to check." };
    const { razorpayRequest } = await import("@/lib/razorpay.server");
    const list = await razorpayRequest<{
      items: Array<{
        id: string;
        payment_id: string;
        amount: number;
        receipt: string;
        status: string;
      }>;
    }>(`/payments/${o.razorpayPaymentId}/refunds`);
    const matches = list.items.filter(
      (r) =>
        (r.receipt === o.id || r.id === o.refundId) &&
        r.payment_id === o.razorpayPaymentId &&
        r.amount === o.total,
    );
    if (matches.length !== 1)
      return {
        error:
          "The original refund could not be identified. Review this payment in Razorpay. No new refund was issued.",
      };
    const r = matches[0]!;
    await db
      .update(orders)
      .set({
        refundId: r.id,
        refundState:
          r.status === "processed"
            ? "processed"
            : r.status === "failed"
              ? "failed"
              : "pending",
        status: r.status === "processed" ? "refunded" : "refund_pending",
      })
      .where(and(eq(orders.id, o.id), eq(orders.refundState, o.refundState)));
    return { success: true };
  });
