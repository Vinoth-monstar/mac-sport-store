import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq, gt, gte, like, lt, or, sql } from "drizzle-orm";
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
import { indiaDay, reportBoundaries } from "@/lib/mi-report";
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
        .map(
          ({
            attemptParams: _p,
            attemptKey: _k,
            guestKeyHash: _g,
            guestCartOwner: _c,
            ...o
          }) => o,
        ),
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
    brand: z.string().trim().max(80),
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
          color: z.string().trim().max(80),
          sku: z
            .string()
            .trim()
            .max(150)
            .regex(/^[A-Za-z0-9:_./-]*$/),
          stock: z.number().int().min(0).max(100000),
          expectedStock: z.number().int().min(0).optional(),
        }),
      )
      .min(1)
      .max(60),
  })
  .refine(
    (v) => v.comparePrice === 0 || v.comparePrice >= v.price,
    "Original price must be at least the sale price.",
  )
  .refine(
    (v) =>
      new Set(
        v.variants.map((item) =>
          JSON.stringify([item.size, (item.color || v.color).toLowerCase()]),
        ),
      ).size === v.variants.length,
    "Each size and colour combination must be unique.",
  );
export const saveProduct = createServerFn({ method: "POST" })
  .validator((v) => productForm.parse(v))
  .handler(async ({ data }) => {
    const actor = await requireStaff();
    const db = await getDb();
    const { variants: stock, images, ...fields } = data;
    const existingVariants = await db
      .select()
      .from(variants)
      .where(eq(variants.productId, data.id));
    const byId = new Map(existingVariants.map((item) => [item.id, item]));
    if (
      existingVariants.some(
        (item) => !stock.some((entry) => entry.id === item.id),
      )
    )
      return { error: "Refresh the product before editing its variants." };
    const entries = stock.map((entry) => ({
      ...entry,
      color: entry.color || fields.color,
    }));
    const existingIds = entries.flatMap((entry) =>
      entry.id ? [entry.id] : [],
    );
    if (
      new Set(existingIds).size !== existingIds.length ||
      entries.some((entry) => {
        if (!entry.id) return false;
        const current = byId.get(entry.id);
        return (
          !current ||
          current.size !== entry.size ||
          current.color !== entry.color
        );
      })
    )
      return {
        error:
          "Keep existing sizes and colours. Add a new variant for a different combination.",
      };
    if (
      entries.some(
        (entry) =>
          entry.id &&
          byId.get(entry.id)?.stock !== entry.expectedStock &&
          entry.stock !== entry.expectedStock,
      )
    )
      return { error: "Stock changed while editing. Refresh and try again." };
    const payload = { ...fields, imagesJson: JSON.stringify(images) };
    try {
      await db
        .insert(products)
        .values({
          ...payload,
          active: false,
          createdAt: new Date().toISOString(),
        })
        .onConflictDoUpdate({
          target: products.id,
          set: { ...payload, active: false },
        });
      for (const entry of entries) {
        if (!entry.id) {
          const id = crypto.randomUUID();
          await db.insert(variants).values({
            id,
            legacyKey: id,
            productId: data.id,
            size: entry.size,
            color: entry.color,
            sku: entry.sku || id,
            stock: entry.stock,
          });
          continue;
        }
        const current = byId.get(entry.id)!;
        if (entry.sku && entry.sku !== current.sku) {
          await db
            .update(variants)
            .set({ sku: entry.sku })
            .where(eq(variants.id, current.id));
        }
        if (entry.stock !== entry.expectedStock) {
          if (entry.expectedStock === undefined)
            throw new Error("Missing expected stock");
          await db.insert(stockChanges).values({
            id: crypto.randomUUID(),
            variantId: current.id,
            actorId: actor.id,
            previous: entry.expectedStock,
            current: entry.stock,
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
          "The product could not be published. Refresh and check stock, URL slug, and unique SKUs before trying again.",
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
        codCollected: z.boolean().default(false),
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
    const awaitingCod =
      o?.paymentProvider === "cod" &&
      o.paymentState === "awaiting_collection" &&
      ["processing", "shipped"].includes(o.status);
    if (
      !o ||
      (!o.paidAt && !awaitingCod) ||
      o.isSample ||
      o.refundState !== "none"
    )
      return {
        error:
          "Only verified paid or confirmed cash-on-delivery orders can be fulfilled.",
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
    const markCollected = awaitingCod && data.status === "delivered";
    if (markCollected && !data.codCollected)
      return {
        error: "Confirm that the courier collected the full COD payment.",
      };
    const saved = await db
      .update(orders)
      .set({
        status: data.status,
        courier: data.courier,
        trackingNumber: data.trackingNumber,
        trackingUrl: data.trackingUrl,
        staffNote: data.staffNote,
        ...(markCollected
          ? { paidAt: new Date().toISOString(), paymentState: "paid" }
          : {}),
      })
      .where(
        and(
          eq(orders.id, o.id),
          eq(orders.status, o.status),
          eq(orders.refundState, "none"),
          markCollected
            ? eq(orders.paymentState, "awaiting_collection")
            : undefined,
          data.status === "shipped"
            ? sql`${orders.requestType} != 'cancellation'`
            : undefined,
        ),
      )
      .returning({ id: orders.id });
    if (!saved.length) return { error: "The order changed. Refresh it." };
    const { deliverNotification } = await import("@/lib/order-flow.server");
    await deliverNotification(o.id).catch(() => {});
    return { success: true };
  });
export const cancelCodOrder = createServerFn({ method: "POST" })
  .validator((value) =>
    z
      .object({ orderId: z.uuid(), note: z.string().trim().min(10).max(2000) })
      .parse(value),
  )
  .handler(async ({ data }) => {
    await requireStaff();
    const saved = await (
      await getDb()
    )
      .update(orders)
      .set({ status: "cancelled", requestType: "", staffNote: data.note })
      .where(
        and(
          eq(orders.id, data.orderId),
          eq(orders.isSample, false),
          eq(orders.status, "processing"),
          eq(orders.paymentProvider, "cod"),
          eq(orders.paymentState, "awaiting_collection"),
          eq(orders.requestType, "cancellation"),
        ),
      )
      .returning({ id: orders.id });
    return saved.length
      ? { success: true }
      : {
          error:
            "Only unshipped COD orders with an open cancellation request can be cancelled here.",
        };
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
export const recordCodRefund = createServerFn({ method: "POST" })
  .validator((value) =>
    z
      .object({
        orderId: z.uuid(),
        date: z.iso.date(),
        reference: z.string().trim().min(3).max(100),
        confirmed: z.literal(true),
      })
      .parse(value),
  )
  .handler(async ({ data }) => {
    await requireStaff();
    if (data.date > indiaDay())
      return {
        error: "Enter the date the refund was paid. Future dates are unavailable.",
      };

    const db = await getDb();
    const day = reportBoundaries({ from: data.date, to: data.date });
    const codOrder = and(
      eq(orders.id, data.orderId),
      eq(orders.paymentProvider, "cod"),
      eq(orders.isSample, false),
    );
    const saved = await db
      .update(orders)
      .set({
        status: "refunded",
        requestType: "",
        refundState: "processed",
        refundId: data.reference,
        refundedAmount: sql`${orders.total}`,
        refundedAt: sql`max(${day.start}, ${orders.paidAt})`,
      })
      .where(
        and(
          codOrder,
          eq(orders.status, "return_received"),
          eq(orders.requestType, "return"),
          eq(orders.paymentState, "paid"),
          eq(orders.refundState, "none"),
          gt(orders.total, 0),
          lt(orders.paidAt, day.end),
        ),
      )
      .returning({ id: orders.id });
    if (saved.length) return { success: true };

    const recorded = await db
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          codOrder,
          eq(orders.refundState, "processed"),
          eq(orders.refundId, data.reference),
          gte(orders.refundedAt, day.start),
          lt(orders.refundedAt, day.end),
        ),
      )
      .get();
    return recorded
      ? { success: true }
      : {
          error:
            "Record the refund after receiving the return. The refund date must be on or after COD collection, and each order can be refunded once.",
        };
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
