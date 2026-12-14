import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { currentUser } from "@/lib/session.server";
import { supportTickets } from "@/db/schema";

export const createSupportTicket = createServerFn({ method: "POST" })
  .validator((v) =>
    z
      .object({
        id: z.uuid(),
        subject: z.string().trim().min(3).max(150),
        message: z.string().trim().min(20).max(4000),
      })
      .parse(v),
  )
  .handler(async ({ data }) => {
    const v = await currentUser();
    if (!v) return { error: "Sign in to send an enquiry." };
    const db = await getDb();
    await db
      .insert(supportTickets)
      .values({
        ...data,
        userId: v.id,
        name: v.name,
        email: v.email,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing();
    return { success: true };
  });
