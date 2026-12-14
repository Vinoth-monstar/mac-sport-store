import { createServerFn } from "@tanstack/react-start";
import { readStoreSettings } from "@/lib/store-settings.server";

// Public storefront settings. Authenticated account operations live in store.ts.
export const getPublicStore = createServerFn({ method: "GET" }).handler(
  async () => ({ ...(await readStoreSettings()), gstinDraft: "" }),
);
