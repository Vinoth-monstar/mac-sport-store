import {
  deleteCookie,
  getCookie,
  getRequestUrl,
  setCookie,
} from "@tanstack/react-start/server";
import { and, eq } from "drizzle-orm";
import { orders } from "@/db/schema";
import { getDb } from "./db";
import {
  claimGuestCart,
  GUEST_CART_COOKIE,
  guestCartOwner,
  guestCartCookieOptions,
} from "./guest-cart";

/** Call only with an account ID from the server's authenticated session. */
export async function resolveCartOwner(
  userId: string | null,
  createGuest = false,
): Promise<string | null> {
  const token = getCookie(GUEST_CART_COOKIE);
  const guestOwner = guestCartOwner(token);
  const cookieOptions = guestCartCookieOptions(
    getRequestUrl({ xForwardedHost: true }),
  );
  if (userId) {
    if (guestOwner) {
      const db = await getDb();
      const pending = await db
        .select({ id: orders.id })
        .from(orders)
        .where(
          and(
            eq(orders.guestCartOwner, guestOwner),
            eq(orders.status, "pending"),
          ),
        )
        .get();
      // Keep the guest cart until its saved payment completes or expires.
      if (pending) return userId;
      await claimGuestCart(db, guestOwner, userId);
    }
    if (token) deleteCookie(GUEST_CART_COOKIE, cookieOptions);
    return userId;
  }
  if (guestOwner) return guestOwner;
  if (!createGuest) return null;
  const freshToken = crypto.randomUUID();
  setCookie(GUEST_CART_COOKIE, freshToken, {
    ...cookieOptions,
    maxAge: 60 * 60 * 24 * 30,
  });
  return guestCartOwner(freshToken);
}
