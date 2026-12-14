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

