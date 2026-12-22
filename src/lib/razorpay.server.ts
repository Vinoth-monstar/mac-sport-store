// App-owned Razorpay adapter. The MonstarX managed Stripe helper stays intact for old orders.
import { razorpayConfiguration } from "./store-settings.server";
export type RazorpayOrder = {
  id: string;
  entity: "order";
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string;
  status: string;
  notes?: Record<string, string>;
};
export type RazorpayPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  captured: boolean;
  amount_refunded: number;
  method?: string;
};
export class RazorpayError extends Error {
  constructor(
    readonly uncertain: boolean,
    message: string,
  ) {
    super(message);
  }
}
export async function razorpayRequest<T>(
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  if (typeof window !== "undefined" || !razorpayConfiguration().configured)
    throw new RazorpayError(false, "Payments are not available yet.");
  if (
    !/^\/(orders|payments)(\/[a-zA-Z0-9_]+)*(\?[a-zA-Z0-9_%=&.-]+)?$/.test(path)
  )
    throw new RazorpayError(false, "Invalid payment request.");
  try {
    const response = await fetch(`https://api.razorpay.com/v1${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        authorization: `Basic ${btoa(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`)}`,
        "content-type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(12000),
      redirect: "error",
    });
    if (!response.ok)
      throw new RazorpayError(
        !!body &&
          (response.status >= 500 || [408, 409, 429].includes(response.status)),
        "The payment provider could not complete this request. Check your saved order.",
      );
    const raw = await response.text();
    if (raw.length > 1024 * 1024)
      throw new RazorpayError(
        !!body,
        "Payment response could not be confirmed.",
      );
    return JSON.parse(raw) as T;
  } catch (error) {
    if (error instanceof RazorpayError) throw error;
    throw new RazorpayError(
      !!body,
      "Payment could not be confirmed. Check the existing order before trying again.",
    );
  }
}
export async function verifyHmac(
  message: string,
  signature: string,
  secret: string,
) {
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const bytes = Uint8Array.from(signature.match(/.{2}/g)!, (v) =>
    Number.parseInt(v, 16),
  );
  return crypto.subtle.verify(
    "HMAC",
    key,
    bytes,
    new TextEncoder().encode(message),
  );
}
export function assertProviderOrder(
  provider: RazorpayOrder,
  local: { id: string; total: number },
) {
  if (
    !provider ||
    provider.entity !== "order" ||
    !/^order_[a-zA-Z0-9]+$/.test(provider.id) ||
    provider.receipt !== local.id ||
    provider.amount !== local.total ||
    provider.currency !== "INR" ||
    provider.notes?.store_order_id !== local.id ||
    !["created", "attempted", "paid"].includes(provider.status)
  )
    throw new Error(
      "Payment details do not match this order. Contact the store.",
    );
}
export function assertCaptured(
  payment: RazorpayPayment,
  local: { total: number; razorpayOrderId: string | null },
) {
  if (
    !/^pay_[a-zA-Z0-9]+$/.test(payment.id) ||
    payment.order_id !== local.razorpayOrderId ||
    payment.amount !== local.total ||
    payment.currency !== "INR"
  )
    throw new Error("Payment details do not match this order.");
  return (
    payment.status === "captured" &&
    payment.captured === true &&
    payment.amount_refunded === 0
  );
}
