import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/razorpay/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
        if (!secret)
          return new Response("Webhook is not configured", { status: 503 });
        if (Number(request.headers.get("content-length") ?? 0) > 1048576)
          return new Response("Payload too large", { status: 413 });
        const raw = await request.text();
        if (raw.length > 1048576)
          return new Response("Payload too large", { status: 413 });
        const { verifyHmac, razorpayRequest, assertProviderOrder } =
          await import("@/lib/razorpay.server");
        if (
          !(await verifyHmac(
            raw,
            request.headers.get("x-razorpay-signature") ?? "",
            secret,
          ))
        )
          return new Response("Invalid signature", { status: 400 });
        let event: {
          event?: string;
          payload?: {
            payment?: {
              entity?: import("@/lib/razorpay.server").RazorpayPayment;
            };
            refund?: {
              entity?: {
                id: string;
                payment_id: string;
                amount: number;
                status: string;
                receipt?: string;
              };
            };
          };
        };
        try {
          event = JSON.parse(raw);
        } catch {
          return new Response("Invalid event", { status: 400 });
        }
        if (
          !["payment.captured", "order.paid", "refund.processed"].includes(
            event.event ?? "",
          )
        )
          return Response.json({ received: true });
        const { getDb } = await import("@/lib/db");
        const { orders, paymentEvents } = await import("@/db/schema");
        const { and, eq, isNull } = await import("drizzle-orm");
        const db = await getDb();
        const eventId = request.headers.get("x-razorpay-event-id");
        if (
          eventId &&
          (await db
            .select()
            .from(paymentEvents)
            .where(eq(paymentEvents.id, eventId))
            .get())
        )
          return Response.json({ received: true });
        try {
          let localId = "";
          if (event.event === "refund.processed") {
            const refund = event.payload?.refund?.entity;
            if (!refund || refund.status !== "processed")
              return new Response("Invalid refund", { status: 400 });
            const order = await db
              .select()
              .from(orders)
              .where(eq(orders.razorpayPaymentId, refund.payment_id))
              .get();
            if (
              !order ||
              order.total !== refund.amount ||
              (order.refundId !== refund.id &&
                !(
                  order.refundId === null &&
                  ["creating", "unknown"].includes(order.refundState) &&
                  refund.receipt === order.id
                ))
            )
              return new Response("Refund not recognized", { status: 400 });
            await db
              .update(orders)
              .set({
                refundId: refund.id,
                refundState: "processed",
                status: "refunded",
              })
              .where(eq(orders.id, order.id));
            localId = order.id;
          } else {
            const payment = event.payload?.payment?.entity;
            if (!payment || !/^order_[a-zA-Z0-9]+$/.test(payment.order_id))
              return new Response("Invalid payment", { status: 400 });
            let order = await db
              .select()
              .from(orders)
              .where(
                and(
                  eq(orders.razorpayOrderId, payment.order_id),
                  eq(orders.paymentProvider, "razorpay"),
                ),
              )
              .get();
            if (!order) {
              const provider = await razorpayRequest<
                import("@/lib/razorpay.server").RazorpayOrder
              >(`/orders/${payment.order_id}`);
              order = await db
                .select()
                .from(orders)
                .where(
                  and(
                    eq(orders.id, provider.receipt),
                    eq(orders.paymentProvider, "razorpay"),
                  ),
                )
                .get();
              if (!order || !order.attemptAt)
                return new Response("Order not recognized", { status: 400 });
              assertProviderOrder(provider, order);
              await db
                .update(orders)
                .set({ razorpayOrderId: provider.id })
                .where(
                  and(eq(orders.id, order.id), isNull(orders.razorpayOrderId)),
                );
              order = { ...order, razorpayOrderId: provider.id };
            }
            const { applyCapturedPayment } =
              await import("@/lib/razorpay-flow.server");
            if (!(await applyCapturedPayment(order, payment)))
              return new Response("Payment is not captured", { status: 409 });
            localId = order.id;
          }
          if (eventId)
            await db
              .insert(paymentEvents)
              .values({
                id: eventId,
                kind: event.event!,
                orderId: localId,
                createdAt: new Date().toISOString(),
              })
              .onConflictDoNothing();
          return Response.json({ received: true });
        } catch {
          return Response.json(
            { error: "Reconciliation temporarily unavailable" },
            { status: 503 },
          );
        }
      },
    },
  },
});
