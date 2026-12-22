import { createServerFn } from "@tanstack/react-start";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { currentUser } from "@/lib/session.server";
import { resolveCartOwner } from "@/lib/cart-owner.server";
import { cartItems, products, variants } from "@/db/schema";
import { cartChangeInput, cartInput } from "@/lib/store-input";
import { validateInput } from "@/lib/monstarx/validation";

export const getCart = createServerFn({ method: "GET" }).handler(async () => {
  const viewer = await currentUser();
  const owner = await resolveCartOwner(viewer?.id ?? null);
  if (!owner) return [];
  const db = await getDb();
  return db
    .select({
      id: cartItems.id,
      quantity: cartItems.quantity,
      variantId: variants.id,
      size: variants.size,
      stock: variants.stock,
      name: products.name,
      image: products.image,
      price: products.price,
      slug: products.slug,
      color: variants.color,
      active: products.active,
    })
    .from(cartItems)
    .innerJoin(variants, eq(cartItems.variantId, variants.id))
    .innerJoin(products, eq(variants.productId, products.id))
    .where(eq(cartItems.userId, owner));
});

export const addToCart = createServerFn({ method: "POST" })
  .validator((v: { variantId: string; quantity: number }) => v)
  .handler(async ({ data }) => {
    const checked = validateInput(cartInput, data);
    if (!checked.ok) return { error: checked.error };
    const db = await getDb();
    const { variantId, quantity } = checked.data;
    const variant = await db
      .select({ stock: variants.stock, active: products.active })
      .from(variants)
      .innerJoin(products, eq(variants.productId, products.id))
      .where(eq(variants.id, variantId))
      .get();
    if (!variant?.active)
      return { error: "This product is no longer available." };
    if (quantity > Math.min(10, variant.stock))
      return {
        error: `Only ${Math.min(10, variant.stock)} available in this size.`,
      };
    const viewer = await currentUser();
    const owner = await resolveCartOwner(viewer?.id ?? null, true);
    if (!owner)
      return { error: "We couldn’t open your cart. Please try again." };
    const old = await db
      .select()
      .from(cartItems)
      .where(
        and(eq(cartItems.userId, owner), eq(cartItems.variantId, variantId)),
      )
      .get();
    if ((old?.quantity ?? 0) + quantity > Math.min(10, variant.stock))
      return {
        error: `Only ${Math.min(10, variant.stock)} available per size, including items already in your bag.`,
      };
    const saved = await db
      .insert(cartItems)
      .values({
        id: `${owner}:${variantId}`,
        userId: owner,
        variantId,
        quantity,
      })
      .onConflictDoUpdate({
        target: [cartItems.userId, cartItems.variantId],
        set: { quantity: sql`${cartItems.quantity}+${quantity}` },
        setWhere: sql`${cartItems.quantity}+${quantity} <= min(10,(select stock from variants where id=${variantId}))`,
      })
      .returning({ id: cartItems.id });
    if (!saved.length)
      return {
        error:
          "Stock just changed. Check your shopping bag before trying again.",
      };
    return { success: true };
  });

export const changeCart = createServerFn({ method: "POST" })
  .validator((v: unknown) => v)
  .handler(async ({ data }) => {
    const checked = validateInput(cartChangeInput, data);
    if (!checked.ok) return { error: checked.error };
    const viewer = await currentUser();
    const owner = await resolveCartOwner(viewer?.id ?? null);
    if (!owner)
      return { error: "Your cart is empty. Add a product to get started." };
    const db = await getDb();
    const where = and(
      eq(cartItems.id, checked.data.id),
      eq(cartItems.userId, owner),
    );
    if (checked.data.quantity === 0) {
      await db.delete(cartItems).where(where);
      return { success: true };
    }
    const saved = await db
      .update(cartItems)
      .set({ quantity: checked.data.quantity })
      .where(
        and(
          where,
          sql`${checked.data.quantity}<=(select stock from variants where id=${cartItems.variantId})`,
          sql`exists(select 1 from variants v join products p on p.id=v.product_id where v.id=${cartItems.variantId} and p.active=1)`,
        ),
      )
      .returning({ id: cartItems.id });
    if (!saved.length)
      return {
        error:
          "Not enough stock is available. Choose a smaller quantity or remove this item.",
      };
    return { success: true };
  });
