import { and, eq, isNull, lt } from "drizzle-orm";
import { getDb } from "./db";
import { orders } from "@/db/schema";

export async function expireUnstartedOrders() {
  const db = await getDb();
  await db
    .update(orders)
    .set({ status: "expired", paymentState: "cancelled_before_payment" })
    .where(
      and(
        eq(orders.status, "pending"),
        eq(orders.paymentProvider, "razorpay"),
        eq(orders.paymentState, "unstarted"),
        isNull(orders.attemptAt),
        isNull(orders.razorpayOrderId),
        lt(orders.createdAt, new Date(Date.now() - 30 * 60000).toISOString()),
      ),
    );
}
