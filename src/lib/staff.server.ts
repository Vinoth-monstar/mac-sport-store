import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { requireUser } from "./session.server";
import { user } from "@/db/schema";
export async function requireStaff() {
  const viewer = await requireUser();
  const account = await (
    await getDb()
  )
    .select({ role: user.role, banned: user.banned })
    .from(user)
    .where(eq(user.id, viewer.id))
    .get();
  if (!account || account.banned || account.role !== "admin")
    throw new Error("Store administrator access is required.");
  return viewer;
}
