import { createServerFn } from "@tanstack/react-start";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session.server";
import { orders, profiles } from "@/db/schema";
import { deliveryInput } from "@/lib/store-input";
import type { Delivery } from "@/lib/store-input";
import { validateInput } from "@/lib/monstarx/validation";
export const getAccount = createServerFn({ method: "GET" }).handler(
  async () => {
    const viewer = await requireUser();
    const db = await getDb();
    const [profile, history] = await Promise.all([
      db.select().from(profiles).where(eq(profiles.userId, viewer.id)).get(),
      db
        .select({
          id: orders.id,
          status: orders.status,
          total: orders.total,
          createdAt: orders.createdAt,
        })
        .from(orders)
        .where(and(eq(orders.userId, viewer.id), eq(orders.isSample, false)))
        .orderBy(desc(orders.createdAt)),
    ]);
    return {
      viewer,
      profile: profile ?? {
        name: viewer.name,
        phone: "",
        address: "",
        city: "",
        state: "",
        postcode: "",
      },
      history,
    };
  },
);
export const saveProfile = createServerFn({ method: "POST" })
  .validator((input: Delivery) => input)
  .handler(async ({ data }) => {
    const c = validateInput(deliveryInput, data);
    if (!c.ok) return { error: c.error };
    const viewer = await requireUser();
    const db = await getDb();
    await db
      .insert(profiles)
      .values({ userId: viewer.id, ...c.data })
      .onConflictDoUpdate({ target: profiles.userId, set: c.data });
    return { success: true };
  });
