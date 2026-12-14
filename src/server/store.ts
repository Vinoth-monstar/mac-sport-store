import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session.server";
import { coupons, products, supportTickets, wishlist } from "@/db/schema";
import { couponDiscount } from "@/lib/commerce";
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
