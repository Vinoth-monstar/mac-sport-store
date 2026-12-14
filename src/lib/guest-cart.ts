import { sql } from "drizzle-orm";
import type { AppDb } from "./db";

import { guestCartOwner } from "./guest-cart-identity";
export { GUEST_CART_COOKIE, guestCartOwner, guestCartCookieOptions } from "./guest-cart-identity";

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
