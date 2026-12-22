import { createServerFn } from "@tanstack/react-start";
import { and, asc, eq, exists, gte, lt, or, sql } from "drizzle-orm";
import {
  orderEvents,
  orderItems,
  orders,
  products,
  stockChanges,
  variants,
} from "@/db/schema";
import { getDb } from "@/lib/db";
import {
  buildReport,
  comparisonPeriods,
  reportBoundaries,
  reportInput,
} from "@/lib/mi-report";
import { requireStaff } from "@/lib/staff.server";

export const getMiReport = createServerFn({ method: "GET" })
  .validator((value) => reportInput.parse(value))
  .handler(async ({ data }) => {
    await requireStaff();
    const db = await getDb();
    const { previous } = comparisonPeriods(data.to);
    const range = reportBoundaries(data);
    const start = reportBoundaries({
      from: data.from < previous.from ? data.from : previous.from,
      to: data.to,
    }).start;
    const returnRequest = and(
      eq(orderEvents.status, "return_requested"),
      gte(orderEvents.createdAt, range.start),
      lt(orderEvents.createdAt, range.end),
    );
    const adjustments = db
      .select({
        variantId: stockChanges.variantId,
        net: sql<number>`sum(${stockChanges.current} - ${stockChanges.previous})`.as(
          "net_adjustment",
        ),
      })
      .from(stockChanges)
      .where(
        and(
          gte(stockChanges.createdAt, range.start),
          lt(stockChanges.createdAt, range.end),
        ),
      )
      .groupBy(stockChanges.variantId)
      .as("adjustments");
    const [lines, inventory, events] = await Promise.all([
      db
        .select({
          orderId: orders.id,
          variantId: orderItems.variantId,
          brand: orderItems.brand,
          category: orderItems.category,
          product: orderItems.productName,
          size: orderItems.size,
          color: orderItems.color,
          status: orders.status,
          method: orders.paymentMethod,
          price: orderItems.price,
          quantity: orderItems.quantity,
          placedAt: orders.createdAt,
          paidAt: orders.paidAt,
          refundedAt: orders.refundedAt,
          refundAmount: orders.refundedAmount,
          total: orders.total,
          discount: orders.discount,
        })
        .from(orders)
        .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
        .where(
          and(
            eq(orders.isSample, false),
            or(
              and(
                gte(orders.createdAt, start),
                lt(orders.createdAt, range.end),
              ),
              and(gte(orders.paidAt, start), lt(orders.paidAt, range.end)),
              and(
                gte(orders.refundedAt, start),
                lt(orders.refundedAt, range.end),
              ),
              exists(
                db
                  .select({ orderId: orderEvents.orderId })
                  .from(orderEvents)
                  .where(
                    and(returnRequest, eq(orderEvents.orderId, orders.id)),
                  ),
              ),
            ),
          ),
        )
        .orderBy(asc(orders.id), asc(orderItems.id))
        .limit(50001),
      db
        .select({
          variantId: variants.id,
          sku: variants.sku,
          product: products.name,
          brand: products.brand,
          category: products.category,
          size: variants.size,
          color: variants.color,
          stock: variants.stock,
          adjustments: sql<number>`coalesce(${adjustments.net},0)`,
        })
        .from(variants)
        .innerJoin(products, eq(products.id, variants.productId))
        .leftJoin(adjustments, eq(adjustments.variantId, variants.id))
        .orderBy(asc(products.name), asc(variants.size))
        .limit(50001),
      db
        .select({ orderId: orderEvents.orderId, at: orderEvents.createdAt })
        .from(orderEvents)
        .where(returnRequest)
        .limit(50001),
    ]);
    if (lines.length > 50000 || events.length > 50000)
      throw new Error(
        "This period has too many transactions. Choose a shorter date range.",
      );
    if (inventory.length > 50000)
      throw new Error(
        "This catalogue exceeds the current report size. Contact the store administrator.",
      );
    return buildReport(data, lines, inventory, events);
  });
