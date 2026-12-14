import { createServerFn } from "@tanstack/react-start";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { currentUser } from "@/lib/session.server";
import { resolveCartOwner } from "@/lib/cart-owner.server";
import { cartItems, products, user, variants, wishlist } from "@/db/schema";
export const getCatalog = createServerFn({ method: "GET" }).handler(
  async () => {
    const { expireUnstartedOrders } = await import("@/lib/order-expiry.server");
    await expireUnstartedOrders();
    const db = await getDb();
    const [items, sizes] = await Promise.all([
      db.select().from(products).where(eq(products.active, true)),
      db.select().from(variants),
    ]);
    return items.map((p) => ({
      ...p,
      variants: sizes.filter((v) => v.productId === p.id),
    }));
  },
);
export const getStoreContext = createServerFn({ method: "GET" }).handler(
  async () => {
    const viewer = await currentUser();
    // Establish the browser's cart before independent listing buttons can submit.
    const owner = await resolveCartOwner(viewer?.id ?? null, true);
    const db = await getDb();
    if (!viewer) {
      const count = owner
        ? await db
            .select({
              total: sql<number>`coalesce(sum(${cartItems.quantity}),0)`,
            })
            .from(cartItems)
            .where(eq(cartItems.userId, owner))
            .get()
        : null;
      return {
        viewer: null,
        isStaff: false,
        cartCount: Number(count?.total ?? 0),
        savedIds: [],
      };
    }
    const [account, count, saved] = await Promise.all([
      db
        .select({ role: user.role })
        .from(user)
        .where(eq(user.id, viewer.id))
        .get(),
      db
        .select({ total: sql<number>`coalesce(sum(${cartItems.quantity}),0)` })
        .from(cartItems)
        .where(and(eq(cartItems.userId, viewer.id)))
        .get(),
      db
        .select({ id: wishlist.productId })
        .from(wishlist)
        .where(eq(wishlist.userId, viewer.id)),
    ]);
    return {
      viewer,
      isStaff: account?.role === "admin",
      cartCount: Number(count?.total ?? 0),
      savedIds: saved.map((s) => s.id),
    };
  },
);
