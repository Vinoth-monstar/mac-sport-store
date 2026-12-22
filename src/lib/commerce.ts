import { z } from "zod";

export const storeSettingsInput = z
  .object({
    businessName: z.string().trim().min(2).max(120),
    supportEmail: z.email(),
    supportPhone: z.string().trim().max(25),
    businessAddress: z.string().trim().max(500),
    gstinDraft: z.string().max(30).default(""),
    gstin: z
      .string()
      .trim()
      .max(15)
      .refine(
        (v) => !v || /^[0-9]{2}[A-Z0-9]{13}$/.test(v),
        "Enter a valid GSTIN or leave it blank.",
      ),
    shippingFlat: z.number().int().min(0).max(100000),
    freeShippingAt: z.number().int().min(0).max(10000000),
    deliveryEstimate: z.string().trim().max(150),
    returnDays: z.number().int().min(0).max(90),
    paymentsEnabled: z.boolean(),
    codEnabled: z.boolean().default(false),
    codPostcodes: z
      .array(z.string().regex(/^[1-9]\d{5}$/))
      .max(500)
      .default([]),
    codMaxTotal: z.number().int().min(0).max(100000000).default(0),
    policiesApproved: z.boolean(),
    shippingPolicy: z.string().trim().max(12000),
    returnsPolicy: z.string().trim().max(12000),
    termsPolicy: z.string().trim().max(12000),
    privacyPolicy: z.string().trim().max(12000),
  })
  .refine(
    (v) =>
      !v.policiesApproved ||
      (!!v.businessAddress &&
        [
          v.shippingPolicy,
          v.returnsPolicy,
          v.termsPolicy,
          v.privacyPolicy,
        ].every((s) => s.length >= 50)),
    {
      message:
        "Add the business address and all four approved policies before approving them.",
      path: ["policiesApproved"],
    },
  )
  .refine(
    (v) => !v.codEnabled || (v.policiesApproved && v.codPostcodes.length > 0),
    {
      message:
        "Approve store policies and add eligible PIN codes before enabling cash on delivery.",
      path: ["codEnabled"],
    },
  );
export type StoreSettings = z.infer<typeof storeSettingsInput>;
export const defaultSettings: StoreSettings = {
  businessName: "MAC Sport",
  supportEmail: "info@macsport.in",
  supportPhone: "+917449111811",
  businessAddress:
    "9A, Sarangapani South Street, opposite Seematti Car Parking, Valayapettai Agraharam, Kumbakonam, Tamil Nadu 612001",
  gstinDraft: "122323232323",
  gstin: "",
  shippingFlat: 6900,
  freeShippingAt: 99900,
  deliveryEstimate: "",
  returnDays: 7,
  paymentsEnabled: false,
  codEnabled: false,
  codPostcodes: [],
  codMaxTotal: 0,
  policiesApproved: false,
  shippingPolicy: "",
  returnsPolicy: "",
  termsPolicy: "",
  privacyPolicy: "",
};
export function deliveryCharge(
  subtotal: number,
  settings: Pick<StoreSettings, "shippingFlat" | "freeShippingAt">,
) {
  return subtotal >= settings.freeShippingAt ? 0 : settings.shippingFlat;
}
export function couponDiscount(
  subtotal: number,
  coupon: { kind: string; value: number },
) {
  return Math.min(
    subtotal,
    coupon.kind === "percent"
      ? Math.floor((subtotal * coupon.value) / 100)
      : coupon.value,
  );
}
export function imageList(primary: string, json: string) {
  try {
    const items: unknown = JSON.parse(json);
    return [
      ...new Set([
        primary,
        ...(Array.isArray(items)
          ? items.filter(
              (s): s is string =>
                typeof s === "string" && /^https:\/\//.test(s),
            )
          : []),
      ]),
    ].filter(Boolean);
  } catch {
    return [primary].filter(Boolean);
  }
}
export const safeHttps = z
  .string()
  .url()
  .max(2000)
  .refine((v) => v.startsWith("https://"), "Use an HTTPS link.");
export const safeTracking = z.union([z.literal(""), safeHttps]);
export const orderIdInput = z.object({ orderId: z.string().min(1).max(100) });

export function eligibleForCod(
  settings: Pick<
    StoreSettings,
    "codEnabled" | "policiesApproved" | "codPostcodes" | "codMaxTotal"
  >,
  postcode: string,
  total: number,
) {
  return (
    settings.codEnabled &&
    settings.policiesApproved &&
    settings.codPostcodes.includes(postcode) &&
    (settings.codMaxTotal === 0 || total <= settings.codMaxTotal)
  );
}
