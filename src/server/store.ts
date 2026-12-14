import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session.server";
import { coupons, products, supportTickets, wishlist } from "@/db/schema";
import { readStoreSettings } from "@/lib/store-settings.server";
import { couponDiscount } from "@/lib/commerce";
export const getPublicStore = createServerFn({ method: "GET" }).handler(
  async () => ({ ...(await readStoreSettings()), gstinDraft: "" }),
);
export const getWishlist = createServerFn({ method: "GET" }).handler(
  async () => {
    const viewer = await requireUser();
    return (await getDb())
      .select({ product: products })
      .from(wishlist)
      .innerJoin(products, eq(wishlist.productId, products.id))
      .where(and(eq(wishlist.userId, viewer.id), eq(products.active, true)));
  },
);
export const toggleWishlist = createServerFn({ method: "POST" })
  .validator((v) =>
    z.object({ productId: z.string().max(100), saved: z.boolean() }).parse(v),
  )
  .handler(async ({ data }) => {
    const viewer = await requireUser();
    const db = await getDb();
    const id = `${viewer.id}:${data.productId}`;
    if (!data.saved) {
      await db
        .delete(wishlist)
        .where(and(eq(wishlist.id, id), eq(wishlist.userId, viewer.id)));
      return { success: true };
    }
    const p = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.id, data.productId), eq(products.active, true)))
      .get();
    if (!p) return { error: "This product is unavailable." };
    await db
      .insert(wishlist)
      .values({ id, userId: viewer.id, productId: data.productId })
      .onConflictDoNothing();
    return { success: true };
  });
export async function findCoupon(code: string, subtotal: number) {
  if (!code) return { code: "", discount: 0 };
  const c = await (
    await getDb()
  )
    .select()
    .from(coupons)
    .where(eq(coupons.code, code.trim().toUpperCase()))
    .get();
  if (
    !c ||
    !c.active ||
    (c.endsAt && c.endsAt <= new Date().toISOString()) ||
    (c.maxUses > 0 && c.used >= c.maxUses) ||
    subtotal < c.minimum
  )
    throw new Error(
      "This coupon is unavailable or the minimum order value has not been met.",
    );
  return { code: c.code, discount: couponDiscount(subtotal, c) };
}
export const checkCoupon = createServerFn({ method: "POST" })
  .validator((v) =>
    z
      .object({
        code: z.string().trim().max(30),
        subtotal: z.number().int().min(0),
      })
      .parse(v),
  )
  .handler(async ({ data }) => {
    await requireUser();
    try {
      return await findCoupon(data.code, data.subtotal);
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Coupon unavailable." };
    }
  });
export const getSupport = createServerFn({ method: "GET" }).handler(
  async () => {
    const v = await requireUser();
    return (await getDb())
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, v.id))
      .orderBy(desc(supportTickets.createdAt))
      .limit(30);
  },
);
export const createSupportTicket = createServerFn({ method: "POST" })
  .validator((v) =>
    z
      .object({
        id: z.uuid(),
        subject: z.string().trim().min(3).max(150),
        message: z.string().trim().min(20).max(4000),
      })
      .parse(v),
  )
  .handler(async ({ data }) => {
    const v = await requireUser();
    const db = await getDb();
    await db
      .insert(supportTickets)
      .values({
        ...data,
        userId: v.id,
        name: v.name,
        email: v.email,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing();
    return { success: true };
  });
