import { getCookie, getRequestUrl, setCookie } from '@tanstack/react-start/server';
import { GUEST_CART_COOKIE, guestCartOwner, guestCartCookieOptions } from './guest-cart-identity';

/** Public cart identity only. Never claims an account cart or requires sign-in. */
export function readGuestCartOwner(create = false): string | null {
  const owner = guestCartOwner(getCookie(GUEST_CART_COOKIE));
  if (owner || !create) return owner;
  const token = crypto.randomUUID();
  setCookie(GUEST_CART_COOKIE, token, {
    ...guestCartCookieOptions(getRequestUrl({ xForwardedHost: true })),
    maxAge: 60 * 60 * 24 * 30,
  });
  return guestCartOwner(token);
}
