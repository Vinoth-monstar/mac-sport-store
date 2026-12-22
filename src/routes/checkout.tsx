import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";
import { useAction } from "@/lib/actions";
import { checkoutInput } from "@/lib/store-input";
import type { Delivery } from "@/lib/store-input";
import { validateInput } from "@/lib/monstarx/validation";
import { deliveryCharge, eligibleForCod } from "@/lib/commerce";
import {
  getCheckout,
  inspectPreparedOrder,
  prepareOrder,
} from "@/server/checkout";
import { checkCoupon } from "@/server/store";
import { DeliveryFields } from "@/components/forms";
import { Alert, Breadcrumb, Empty, money } from "@/components/store";
export const Route = createFileRoute("/checkout")({
  headers: () => ({ "Cache-Control": "private, no-store" }),
  loader: () => getCheckout(),
  component: Checkout,
});
function Checkout() {
  const {
    email,
    guest,
    items,
    profile,
    pendingId,
    draftId,
    connected,
    mode,
    settings,
  } = Route.useLoaderData();
  const navigate = useNavigate();
  const [delivery, setDelivery] = useState<Delivery>(profile);
  const [guestEmail, setGuestEmail] = useState("");
  const [method, setMethod] = useState<"razorpay" | "cod" | "">("");
  const [agreed, setAgreed] = useState(false);
  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState({ code: "", discount: 0 });
  const [found, setFound] = useState<string | null>(null);
  const save = useAction(prepareOrder, {
    validate: (args) => validateInput(checkoutInput, args?.data),
    onSuccess: (r) => {
      if ("orderId" in r && r.orderId)
        void navigate({ to: "/orders/$id", params: { id: r.orderId } });
    },
  });
  const inspect = useAction(inspectPreparedOrder, {
    refresh: false,
    onSuccess: (r) => setFound(r?.id ?? ""),
  });
  const coupon = useAction(checkCoupon, {
    refresh: false,
    onSuccess: (r) => {
      if ("discount" in r) setDiscount({ code: r.code, discount: r.discount });
    },
  });
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const shipping = deliveryCharge(subtotal - discount.discount, settings);
  const total = subtotal - discount.discount + shipping;
  const cod = eligibleForCod(settings, delivery.postcode, total);
  const paymentMethod = method || (connected ? "razorpay" : cod ? "cod" : "");
  const canPlace =
    paymentMethod === "razorpay" ? connected : paymentMethod === "cod" && cod;
  return (
    <main className="container page">
      <Breadcrumb current="Checkout" />
      <div className="checkout-steps">
        <span>01 Bag</span>
        <strong>02 Delivery</strong>
        <span>03 Payment</span>
      </div>
      <div className="eyebrow">
        <LockKeyhole size={14} /> SECURE CHECKOUT
      </div>
      <h1 className="page-title">Your next move starts here.</h1>
      <p className="page-intro">
        Enter your delivery details and choose an available payment option.
      </p>
      {pendingId ? (
        <section className="panel">
          <h2>Your saved checkout is ready.</h2>
          <p className="page-intro">
            Check the existing order before creating another payment.
          </p>
          <Link
            className="btn btn-blue"
            to="/orders/$id"
            params={{ id: pendingId }}
          >
            View saved order <ArrowRight size={16} />
          </Link>
        </section>
      ) : !items.length ? (
        <Empty
          title="Your bag is empty."
          text="Choose your essentials before checking out."
        />
      ) : (
        <div className="two-col">
          <section className="panel">
            <h2>Delivery details</h2>
            <p className="page-intro">
              {guest
                ? "Check out as a guest or sign in for access to your account."
                : `Order updates will go to ${email}.`}
              {guest && (
                <>
                  {" "}
                  <Link
                    to="/login"
                    search={{ next: "checkout" }}
                    className="prose-link"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!canPlace || !paymentMethod) return;
                save.run({
                  data: {
                    ...delivery,
                    email: guest ? guestEmail.trim() : "",
                    paymentMethod,
                    orderId: draftId,
                    agreed,
                    couponCode: discount.code,
                  },
                });
              }}
            >
              <fieldset
                disabled={!save.ready || save.pending || save.uncertain}
              >
                {guest && (
                  <label className="form-field mb-4">
                    Email for order confirmation
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      maxLength={254}
                      value={guestEmail}
                      onChange={(event) => setGuestEmail(event.target.value)}
                    />
                  </label>
                )}
                <DeliveryFields
                  value={delivery}
                  onChange={setDelivery}
                  errors={save.fieldErrors}
                />
                <fieldset className="mt-4">
                  <legend>Payment method</legend>
                  <label className="checkbox-label">
                    <input
                      type="radio"
                      name="payment"
                      disabled={!connected}
                      checked={paymentMethod === "razorpay"}
                      onChange={() => setMethod("razorpay")}
                    />{" "}
                    Pay online with Razorpay
                  </label>
                  {settings.codEnabled && (
                    <label className="checkbox-label">
                      <input
                        type="radio"
                        name="payment"
                        disabled={!cod}
                        checked={paymentMethod === "cod"}
                        onChange={() => setMethod("cod")}
                      />{" "}
                      Cash on delivery{" "}
                      {cod ? "" : "(check PIN code and order total)"}
                    </label>
                  )}
                </fieldset>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                  />
                  <span>
                    I accept the{" "}
                    <Link
                      to="/policies/$page"
                      params={{ page: "terms" }}
                      className="prose-link"
                    >
                      purchase terms
                    </Link>
                    ,{" "}
                    <Link
                      to="/policies/$page"
                      params={{ page: "shipping" }}
                      className="prose-link"
                    >
                      shipping
                    </Link>{" "}
                    and{" "}
                    <Link
                      to="/policies/$page"
                      params={{ page: "returns" }}
                      className="prose-link"
                    >
                      return policy
                    </Link>
                    .
                  </span>
                </label>
                {save.fieldErrors.agreed && (
                  <p className="field-error">{save.fieldErrors.agreed}</p>
                )}
                <button
                  className="btn btn-blue wide-button"
                  disabled={!canPlace}
                  type="submit"
                >
                  {save.pending
                    ? "Saving your order…"
                    : canPlace
                      ? paymentMethod === "cod"
                        ? "Place cash-on-delivery order"
                        : "Review order & payment"
                      : "No payment option available"}
                  <ArrowRight size={17} />
                </button>
              </fieldset>
              <Alert error={save.error} />
            </form>
            {save.uncertain && (
              <div className="notice-box">
                <p>Your order may already be saved.</p>
                <button
                  className="btn btn-outline"
                  disabled={inspect.pending}
                  onClick={() => inspect.run({ data: { orderId: draftId } })}
                >
                  Find saved order
                </button>
                <Alert error={inspect.error} />
                {found ? (
                  <Link
                    to="/orders/$id"
                    params={{ id: found }}
                    className="prose-link block"
                  >
                    Open your order →
                  </Link>
                ) : found === "" ? (
                  <p>
                    No saved order found. Keep this page open and check again
                    before retrying.
                  </p>
                ) : null}
              </div>
            )}
          </section>
          <aside className="panel">
            <h2>Your order</h2>
            {items.map((i) => (
              <div className="order-item" key={i.variantId}>
                <img src={i.image} alt={i.name} />
                <div>
                  {i.name}
                  <small>
                    {i.color ? `${i.color} · ` : ""}
                    {i.size} · Qty {i.quantity}
                  </small>
                </div>
                <span>{money(i.price * i.quantity)}</span>
              </div>
            ))}
            <form
              className="coupon-form"
              onSubmit={(e) => {
                e.preventDefault();
                coupon.run({ data: { code } });
              }}
            >
              <input
                aria-label="Coupon code"
                value={code}
                maxLength={30}
                placeholder="Have a coupon?"
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              <button disabled={!coupon.ready || coupon.pending} type="submit">
                {coupon.pending ? "Checking…" : "Apply"}
              </button>
            </form>
            <Alert error={coupon.error} />
            {discount.discount > 0 && (
              <div className="success-box">
                {discount.code} applied{" "}
                <button
                  type="button"
                  className="prose-link"
                  onClick={() => {
                    setDiscount({ code: "", discount: 0 });
                    setCode("");
                  }}
                >
                  Remove
                </button>
              </div>
            )}
            <div className="summary-line">
              <span>Subtotal</span>
              <span>{money(subtotal)}</span>
            </div>
            {discount.discount > 0 && (
              <div className="summary-line">
                <span>Discount</span>
                <span>−{money(discount.discount)}</span>
              </div>
            )}
            <div className="summary-line">
              <span>Delivery</span>
              <span>{shipping ? money(shipping) : "Free"}</span>
            </div>
            <div className="summary-line total">
              <span>Total</span>
              <span>{money(subtotal - discount.discount + shipping)}</span>
            </div>
            <p className="tax-note">Applicable taxes included.</p>
            {!connected && (
              <p className="notice-box">
                Online payments are being set up. Eligible cash-on-delivery
                options appear under Payment method.
              </p>
            )}
            {connected && mode === "test" && (
              <p className="notice-box">
                Test checkout. No real money will be collected.
              </p>
            )}
            <div className="summary-line">
              <ShieldCheck size={18} />
              <span>UPI · Cards · Netbanking</span>
            </div>
            <Link to="/cart" className="prose-link">
              Edit your bag
            </Link>
          </aside>
        </div>
      )}
    </main>
  );
}
