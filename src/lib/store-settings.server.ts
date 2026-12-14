import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { storeSettings } from "@/db/schema";
import { defaultSettings, storeSettingsInput } from "./commerce";
export async function readStoreSettings() {
  const row = await (
    await getDb()
  )
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.key, "store"))
    .get();
  return storeSettingsInput.parse({
    ...defaultSettings,
    ...(row ? JSON.parse(row.value) : {}),
  });
}
export function razorpayConfiguration() {
  const mode = process.env.RAZORPAY_MODE;
  const key = process.env.RAZORPAY_KEY_ID ?? "";
  const valid =
    (mode === "test" || mode === "live") &&
    key.startsWith(`rzp_${mode}_`) &&
    !!process.env.RAZORPAY_KEY_SECRET;
  return {
    configured: !!valid,
    mode: mode === "live" ? ("live" as const) : ("test" as const),
    webhookConfigured: !!process.env.RAZORPAY_WEBHOOK_SECRET,
  };
}
export async function paymentAvailability() {
  const settings = await readStoreSettings();
  const configuration = razorpayConfiguration();
  const connected =
    configuration.configured &&
    settings.paymentsEnabled &&
    (configuration.mode === "test" ||
      (settings.policiesApproved && configuration.webhookConfigured));
  return { ...configuration, connected };
}
