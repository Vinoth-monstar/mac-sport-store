import { sql } from "drizzle-orm";
import type { AppDb } from "./db";

export const GUEST_CART_COOKIE = "mac_sport_guest_cart";
export function guestCartCookieOptions(
  url: Pick<URL, "hostname" | "protocol">,
) {
  const loopback = ["localhost", "127.0.0.1", "[::1]", "::1"].includes(
    url.hostname.toLowerCase(),
  );
  // MonstarX's HTTPS preview terminates TLS before the app's HTTP dev server.
  // Only loopback HTTP development should receive a non-secure cart cookie.
  const secure = url.protocol === "https:" || !loopback;
  return {
    path: "/",
    httpOnly: true,
    sameSite: secure ? ("none" as const) : ("lax" as const),
    secure,
    partitioned: secure,
  };
}
const tokenPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function guestCartOwner(token: string | undefined): string | null {
  return token && tokenPattern.test(token)
    ? `guest:${token.toLowerCase()}`
    : null;
}

export async function claimGuestCart(
  db: Pick<AppDb, "run">,
  guestOwner: string,
  userId: string,
) {
  if (
    guestCartOwner(guestOwner.slice(6)) !== guestOwner ||
    !userId ||
    userId.startsWith("guest:")
  ) {
    throw new Error("Invalid cart ownership.");
  }
  // Atomically move the guest rows and combine matching sizes. Consuming the
  // source in the same write makes a retry after a lost response harmless.
  // Checkout rechecks current stock/prices; retain the 10-per-size limit.
  await db.run(sql`
    UPDATE OR REPLACE cart_items AS guest
    SET quantity = min(10, guest.quantity + coalesce((
      SELECT saved.quantity FROM cart_items AS saved
      WHERE saved.user_id = ${userId} AND saved.variant_id = guest.variant_id
    ), 0)),
    id = ${userId} || ':' || guest.variant_id,
    user_id = ${userId}
    WHERE guest.user_id = ${guestOwner}
  `);
}
