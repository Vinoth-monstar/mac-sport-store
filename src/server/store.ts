import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { currentUser, requireUser } from "@/lib/session.server";
import {
  cartItems,
  coupons,
  products,
  supportTickets,
  variants,
  wishlist,
} from "@/db/schema";
import { resolveCartOwner } from "@/lib/cart-owner.server";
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
      })
      .parse(v),
  )
  .handler(async ({ data }) => {
    const viewer = await currentUser();
    const owner = await resolveCartOwner(viewer?.id ?? null);
    if (!owner) return { error: "Add an item before applying a coupon." };
    const rows = await (
      await getDb()
    )
      .select({ price: products.price, quantity: cartItems.quantity })
      .from(cartItems)
      .innerJoin(variants, eq(cartItems.variantId, variants.id))
      .innerJoin(products, eq(products.id, variants.productId))
      .where(and(eq(cartItems.userId, owner), eq(products.active, true)));
    if (!rows.length) return { error: "Add an item before applying a coupon." };
    try {
      return await findCoupon(
        data.code,
        rows.reduce((total, item) => total + item.price * item.quantity, 0),
      );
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
