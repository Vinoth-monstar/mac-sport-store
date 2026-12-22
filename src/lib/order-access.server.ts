import {
  getCookie,
  getRequestUrl,
  setCookie,
} from "@tanstack/react-start/server";
import { and, eq, or, sql } from "drizzle-orm";
import { orders } from "@/db/schema";
import { guestCartCookieOptions, guestCartOwner } from "./guest-cart-identity";
import { currentUser } from "./session.server";

const orderCookie = "mac_sport_guest_orders";

export async function guestOrderKey(create = false) {
  let token = getCookie(orderCookie);
  if (!guestCartOwner(token)) {
    if (!create) return null;
    token = crypto.randomUUID();
    setCookie(orderCookie, token, {
      ...guestCartCookieOptions(getRequestUrl({ xForwardedHost: true })),
      maxAge: 60 * 60 * 24 * 180,
    });
  }
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function identityFilter(userId: string | null, guestKey: string | null) {
  return (
    or(
      userId ? eq(orders.userId, userId) : undefined,
      guestKey ? eq(orders.guestKeyHash, guestKey) : undefined,
    ) ?? sql`0`
  );
}

export async function orderAccessFilter(id: string) {
  const [viewer, key] = await Promise.all([currentUser(), guestOrderKey()]);
  return and(
    eq(orders.id, id),
    eq(orders.isSample, false),
    identityFilter(viewer?.id ?? null, key),
  )!;
}
