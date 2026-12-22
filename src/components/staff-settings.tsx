import { useState } from "react";
import { useAction } from "@/lib/actions";
import { saveSettings } from "@/server/staff";
import type { StoreSettings } from "@/lib/commerce";
import { Alert } from "./store";
import { MoneyInput } from "./staff-product";
export function StaffSettings({ initial }: { initial: StoreSettings }) {
  const [form, setForm] = useState(initial);
  const [pins, setPins] = useState(initial.codPostcodes.join(", "));
  const [saved, setSaved] = useState(false);
  const save = useAction(saveSettings, { onSuccess: () => setSaved(true) });
  function set(key: keyof StoreSettings, value: string | number | boolean) {
    setSaved(false);
    setForm((f) => ({ ...f, [key]: value }));
  }
  return (
    <section className="panel">
      <h2>Store details & checkout</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.run({
            data: {
              ...form,
              codPostcodes: [
                ...new Set(
                  pins
                    .trim()
                    .split(/[\s,]+/)
                    .filter(Boolean),
                ),
              ],
            },
          });
        }}
      >
        <fieldset disabled={!save.ready || save.pending || save.uncertain}>
          <div className="form-grid">
            {[
              ["businessName", "Business / trading name"],
              ["supportEmail", "Support email"],
              ["supportPhone", "Support phone"],
              ["gstin", "Confirmed GSTIN (15 characters)"],
            ].map(([k, label]) => (
              <label className="form-field" key={k}>
                {label}
                <input
                  type={k === "supportEmail" ? "email" : "text"}
                  value={String(form[k as keyof StoreSettings])}
                  onChange={(e) =>
                    set(k as keyof StoreSettings, e.target.value)
                  }
                />
              </label>
            ))}
          </div>
          <label className="form-field mt-4">
            Business address
            <textarea
              rows={3}
              value={form.businessAddress}
              onChange={(e) => set("businessAddress", e.target.value)}
            />
          </label>
          {form.gstinDraft && (
            <p className="notice-box">
              Draft GSTIN: {form.gstinDraft}. This value is not printed on
              customer receipts. Replace it with the registered GSTIN in the
              confirmed field above.
            </p>
          )}
          <div className="form-grid mt-4">
            <MoneyInput
              label="Standard delivery charge"
              value={form.shippingFlat}
              onChange={(v) => set("shippingFlat", v)}
            />
            <MoneyInput
              label="Free delivery from"
              value={form.freeShippingAt}
              onChange={(v) => set("freeShippingAt", v)}
            />
            <label className="form-field">
              Delivery estimate
              <input
                maxLength={150}
                placeholder="Add the confirmed delivery estimate"
                value={form.deliveryEstimate}
                onChange={(e) => set("deliveryEstimate", e.target.value)}
              />
            </label>
            <label className="form-field">
              Return request window (days)
              <input
                type="number"
                min="0"
                max="90"
                value={form.returnDays}
                onChange={(e) => set("returnDays", Number(e.target.value))}
              />
            </label>
          </div>
          <h3 className="mt-8">Cash on delivery</h3>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={form.codEnabled}
              onChange={(e) => set("codEnabled", e.target.checked)}
            />{" "}
            Enable cash on delivery for the approved PIN codes.
          </label>
          <label className="form-field">
            Eligible PIN codes
            <textarea
              rows={3}
              maxLength={5000}
              value={pins}
              onChange={(e) => {
                setSaved(false);
                setPins(e.target.value);
              }}
              placeholder="600001, 612001"
            />
          </label>
          <MoneyInput
            label="Maximum COD order total (0 for no cap)"
            value={form.codMaxTotal}
            onChange={(value) => set("codMaxTotal", value)}
          />
          <h3 className="mt-8">Customer policies</h3>
          <p className="page-intro">
            Use the client-approved terms. Text is displayed exactly as entered
            on the relevant policy page.
          </p>
          {[
            ["shippingPolicy", "Shipping & delivery"],
            ["returnsPolicy", "Returns, cancellations & refunds"],
            ["privacyPolicy", "Privacy"],
            ["termsPolicy", "Purchase terms"],
          ].map(([key, label]) => (
            <label className="form-field mt-4" key={key}>
              {label}
              <textarea
                rows={7}
                maxLength={12000}
                value={String(form[key as keyof StoreSettings])}
                onChange={(e) =>
                  set(key as keyof StoreSettings, e.target.value)
                }
              />
            </label>
          ))}
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={form.policiesApproved}
              onChange={(e) => set("policiesApproved", e.target.checked)}
            />
            The business details and all four policies have been confirmed by
            the client.
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={form.paymentsEnabled}
              onChange={(e) => set("paymentsEnabled", e.target.checked)}
            />
            Enable checkout when Razorpay configuration is ready.
          </label>
          <p className="notice-box">
            Add RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
            and RAZORPAY_MODE in MonstarX Backend → Secrets. Test and live keys
            are separate. Live checkout also requires confirmed policies and a
            webhook secret.
          </p>
          <button className="btn btn-blue">
            {save.pending ? "Saving…" : "Save store settings"}
          </button>
        </fieldset>
        <Alert
          error={save.error}
          success={saved ? "Store settings saved." : null}
        />
      </form>
    </section>
  );
}
