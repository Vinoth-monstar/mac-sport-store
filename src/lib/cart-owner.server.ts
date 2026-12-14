import {
  deleteCookie,
  getCookie,
  getRequestUrl,
  setCookie,
} from "@tanstack/react-start/server";
import { getDb } from "./db";
import {
  claimGuestCart,
  GUEST_CART_COOKIE,
  guestCartOwner,
} from "./guest-cart";

/** Call only with an account ID from the server's authenticated session. */
export async function resolveCartOwner(
  userId: string | null,
  createGuest = false,
): Promise<string | null> {
  const token = getCookie(GUEST_CART_COOKIE);
  const guestOwner = guestCartOwner(token);
  const secure = getRequestUrl().protocol === "https:";
  const cookieOptions = {
    path: "/",
    httpOnly: true,
    // HTTPS partitioning supports shopping inside MonstarX's embedded preview.
    sameSite: secure ? ("none" as const) : ("lax" as const),
    secure,
    partitioned: secure,
  };
  if (userId) {
    if (guestOwner) await claimGuestCart(await getDb(), guestOwner, userId);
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
