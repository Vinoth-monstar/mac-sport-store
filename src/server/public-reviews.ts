import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { currentUser } from "@/lib/session.server";
import { orderItems, orders, variants, productReviews } from "@/db/schema";

export const getProductReviews = createServerFn({ method: "GET" })
  .validator((v) => z.object({ productId: z.string().max(100) }).parse(v))
  .handler(async ({ data }) => {
    const db = await getDb();
    const v = await currentUser();
    const rows = await db
      .select({
        id: productReviews.id,
        displayName: productReviews.displayName,
        rating: productReviews.rating,
        title: productReviews.title,
        body: productReviews.body,
        createdAt: productReviews.createdAt,
      })
      .from(productReviews)
      .where(
        and(
          eq(productReviews.productId, data.productId),
          eq(productReviews.state, "approved"),
        ),
      )
      .orderBy(desc(productReviews.createdAt))
      .limit(100);
    const eligible = v
      ? await db
          .select({ id: orders.id })
          .from(orders)
          .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
          .innerJoin(variants, eq(variants.id, orderItems.variantId))
          .where(
            and(
              eq(orders.userId, v.id),
              eq(orders.status, "delivered"),
              eq(variants.productId, data.productId),
            ),
          )
          .get()
      : null;
    return { rows, canReview: !!eligible };
  });
