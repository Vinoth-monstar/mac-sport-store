import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { products, variants } from "@/db/schema";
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
