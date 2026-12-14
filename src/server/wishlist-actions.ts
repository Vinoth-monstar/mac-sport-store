import { createServerFn } from "@tanstack/react-start";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { currentUser } from "@/lib/session.server";
import { products, wishlist } from "@/db/schema";

export const toggleWishlist = createServerFn({ method: "POST" })
  .validator((v) =>
    z.object({ productId: z.string().max(100), saved: z.boolean() }).parse(v),
  )
  .handler(async ({ data }) => {
    const viewer = await currentUser();
    if (!viewer) return { error: "Sign in to save products to your wishlist." };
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
