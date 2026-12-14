import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireStaff } from "@/lib/staff.server";
import { orderItems, orders, variants, productReviews } from "@/db/schema";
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
