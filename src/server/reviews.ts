import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { currentUser, requireUser } from "@/lib/session.server";
import { requireStaff } from "@/lib/staff.server";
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
export const submitReview = createServerFn({ method: "POST" })
  .validator((v) =>
    z
      .object({
        productId: z.string().max(100),
        rating: z.number().int().min(1).max(5),
        title: z.string().trim().min(3).max(100),
        body: z.string().trim().min(20).max(2000),
      })
      .parse(v),
  )
  .handler(async ({ data }) => {
    const viewer = await requireUser();
    const db = await getDb();
    const purchase = await db
      .select({ id: orders.id, paidAt: orders.paidAt })
      .from(orders)
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .innerJoin(variants, eq(variants.id, orderItems.variantId))
      .where(
        and(
          eq(orders.userId, viewer.id),
          eq(orders.status, "delivered"),
          eq(variants.productId, data.productId),
        ),
      )
      .get();
    if (!purchase?.paidAt)
      return {
        error:
          "Reviews are available after a verified order has been delivered.",
      };
    const name = viewer.name.trim().split(/\s+/);
    const payload = {
      ...data,
      displayName: `${name[0]}${name.length > 1 ? " " + name[name.length - 1]![0] + "." : ""}`,
      state: "pending",
      createdAt: new Date().toISOString(),
    };
    await db
      .insert(productReviews)
      .values({
        id: `${viewer.id}:${data.productId}`,
        userId: viewer.id,
        ...payload,
      })
      .onConflictDoUpdate({ target: productReviews.id, set: payload });
    return { success: true };
  });
export const getStaffReviews = createServerFn({ method: "GET" }).handler(
  async () => {
    await requireStaff();
    return (await getDb())
      .select()
      .from(productReviews)
      .orderBy(desc(productReviews.createdAt))
      .limit(100);
  },
);
export const moderateReview = createServerFn({ method: "POST" })
  .validator((v) =>
    z
      .object({
        id: z.string().max(220),
        state: z.enum(["approved", "hidden"]),
      })
      .parse(v),
  )
  .handler(async ({ data }) => {
    await requireStaff();
    await (
      await getDb()
    )
      .update(productReviews)
      .set({ state: data.state })
      .where(eq(productReviews.id, data.id));
    return { success: true };
  });
