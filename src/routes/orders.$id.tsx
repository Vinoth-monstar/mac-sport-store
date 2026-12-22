import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, RefreshCw, Printer, Truck } from "lucide-react";
import { useAction } from "@/lib/actions";
import {
  cancelUnstartedOrder,
  getOrder,
  requestOrderHelp,
  sendOrderEmail,
} from "@/server/checkout";
import { Alert, Breadcrumb, money } from "@/components/store";
import { PaymentButton } from "@/components/payment-button";
export const Route = createFileRoute("/orders/$id")({
  headers: () => ({ "Cache-Control": "private, no-store" }),
  loader: ({ params }) => getOrder({ data: { orderId: params.id } }),
  errorComponent: () => (
    <main className="container page">
      <h1 className="page-title">Order unavailable.</h1>
      <p className="page-intro">
        Open a guest order in the browser used for checkout, or sign in to the
        account that placed it.
      </p>
      <Link className="btn btn-blue" to="/account">
        Your account
      </Link>
    </main>
  ),
  component: OrderPage,
});
type Snapshot = Awaited<ReturnType<typeof getOrder>>;
function OrderPage() {
  const initial = Route.useLoaderData();
  return <OrderDetails key={initial.order.id} initial={initial} />;
}
function OrderDetails({ initial }: { initial: Snapshot }) {
  const [snapshot, setSnapshot] = useState(initial);
  const [requestType, setRequestType] = useState<"cancellation" | "return">(
    "cancellation",
  );
  const [reason, setReason] = useState("");
  useEffect(() => setSnapshot(initial), [initial]);
  const inspect = useAction(getOrder, {
    refresh: false,
    onSuccess: setSnapshot,
  });
  const refresh = () => inspect.run({ data: { orderId: initial.order.id } });
  const cancel = useAction(cancelUnstartedOrder, { onSuccess: refresh });
  const email = useAction(sendOrderEmail, { onSuccess: refresh });
  const request = useAction(requestOrderHelp, { onSuccess: refresh });
  useEffect(() => {
    const focus = () => refresh();
    window.addEventListener("focus", focus);
    return () => window.removeEventListener("focus", focus);
  }, [initial.order.id]);
  const {
    order: o,
    items,
    notifications,
    events,
    payment,
    availability,
    unstarted,
    settings,
    legacyUrl,
  } = snapshot;
  const paid = !!o.paidAt;
  const awaitingCod =
    o.paymentProvider === "cod" && o.paymentState === "awaiting_collection";
  return (
    <main className="container page receipt">
      <Breadcrumb current="Your order" />
      <header className="order-page-head">
        <div>
          <div className="eyebrow">MAC SPORT / YOUR ORDER</div>
          <h1 className="page-title">#{o.id.slice(0, 8).toUpperCase()}</h1>
          <p className="page-intro">
            {new Intl.DateTimeFormat("en-IN", {
              dateStyle: "long",
              timeZone: "Asia/Kolkata",
            }).format(new Date(o.createdAt))}
          </p>
        </div>
        <span className={`status-pill ${o.status}`}>
          {o.status === "pending"
            ? "Awaiting payment"
            : o.status.replaceAll("_", " ")}
        </span>
      </header>
      <div className="two-col">
        <div>
          <section className="panel">
            <h2>Your gear</h2>
            {items.map((i) => (
              <div className="order-item" key={i.id}>
                <img src={i.image} alt={i.productName} />
                <div>
                  {i.productName}
                  <small>
                    {i.color ? `${i.color} · ` : ""}Size {i.size} · Quantity{" "}
                    {i.quantity}
                  </small>
                </div>
                <span>{money(i.price * i.quantity)}</span>
              </div>
            ))}
          </section>
          <section className="panel mt-6">
            <h2>Order journey</h2>
            <ol className="timeline">
              {events.map((e) => (
                <li key={e.id}>
                  <span className="timeline-dot" />
                  <div>
                    <strong>
                      {e.status === "pending"
                        ? "Order saved"
                        : e.status.replaceAll("_", " ")}
                    </strong>
                    <small>
                      {new Intl.DateTimeFormat("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Kolkata",
                      }).format(new Date(e.createdAt))}
                    </small>
                  </div>
                </li>
              ))}
            </ol>
            {o.trackingNumber && (
              <div className="notice-box">
                <Truck size={20} />
                <p>
                  {o.courier} · {o.trackingNumber}
                </p>
                {o.trackingUrl && (
                  <a
                    href={o.trackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="prose-link"
                  >
                    Track your parcel →
                  </a>
                )}
              </div>
            )}
          </section>
          <section className="panel mt-6">
            <h2>Delivery address</h2>
            <p className="address-block">
              <strong>{o.customerName}</strong>
              <br />
              {o.address}
              <br />
              {o.city}, {o.state} {o.postcode}
              <br />
              India
              <br />
              {o.phone}
              <br />
              {o.email}
            </p>
          </section>
          {(paid || (awaitingCod && o.status === "processing")) && (
            <section className="panel mt-6 no-print">
              <h2>Need help with this order?</h2>
              {o.requestType ? (
                <p className="notice-box">
                  Your {o.requestType} request is with the store. Reason:{" "}
                  {o.requestReason}
                </p>
              ) : !["refunded", "refund_pending", "return_received"].includes(
                  o.status,
                ) ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    request.run({
                      data: { orderId: o.id, type: requestType, reason },
                    });
                  }}
                >
                  <label className="form-field">
                    Request
                    <select
                      value={requestType}
                      onChange={(e) =>
                        setRequestType(e.target.value as typeof requestType)
                      }
                    >
                      <option value="cancellation">Request cancellation</option>
                      {o.status === "delivered" && (
                        <option value="return">Request a return</option>
                      )}
                    </select>
                  </label>
                  <label className="form-field mt-4">
                    Tell us what happened
                    <textarea
                      required
                      minLength={10}
                      maxLength={2000}
                      rows={3}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                  <p className="tax-note mt-3">
                    Requests are reviewed against the{" "}
                    <Link
                      to="/policies/$page"
                      params={{ page: "returns" }}
                      className="prose-link"
                    >
                      store policy
                    </Link>
                    . A request does not automatically cancel or refund an
                    order.
                  </p>
                  <button
                    className="btn btn-outline mt-4"
                    disabled={
                      !request.ready || request.pending || request.uncertain
                    }
                  >
                    {request.pending ? "Submitting…" : "Submit request"}
                  </button>
                  <Alert error={request.error} />
                </form>
              ) : (
                <p className="page-intro">
                  Contact {settings.supportEmail} and include your order number.
                </p>
              )}
            </section>
          )}
        </div>
        <aside>
          <section className="panel">
            <h2>Order summary</h2>
            <div className="summary-line">
              <span>Items</span>
              <span>{money(o.total - o.shipping + o.discount)}</span>
            </div>
            {o.discount > 0 && (
              <div className="summary-line">
                <span>Discount · {o.couponCode}</span>
                <span>−{money(o.discount)}</span>
              </div>
            )}
            <div className="summary-line">
              <span>Delivery</span>
              <span>{o.shipping ? money(o.shipping) : "Free"}</span>
            </div>
            <div className="summary-line total">
              <span>{paid ? "Total paid" : "Total"}</span>
              <span>{money(o.total)}</span>
            </div>
            <p className="tax-note">Inclusive of applicable taxes.</p>
            {paid ? (
              <div className="success-box">
                <CheckCircle2 size={20} />
                Payment verified
              </div>
            ) : awaitingCod ? (
              <p className="notice-box">
                Cash-on-delivery order confirmed. Pay {money(o.total)} when the
                parcel is delivered.
              </p>
            ) : o.status === "cancelled" ? (
              <p className="notice-box">This order was cancelled.</p>
            ) : o.status === "expired" ? (
              <div className="notice-box">
                This checkout is closed. Your reserved stock was released.
                <Link className="prose-link block" to="/checkout">
                  Return to checkout →
                </Link>
              </div>
            ) : (
              <div className="no-print">
                {availability.mode === "test" && availability.configured && (
                  <p className="notice-box">
                    Test checkout · No real payment is collected.
                  </p>
                )}
                {payment === "unknown" || payment === "processing" ? (
                  <p className="notice-box">
                    {payment === "unknown"
                      ? "Payment status could not be confirmed. Refresh this saved order before continuing."
                      : "Your payment is being processed. Please wait for confirmation."}
                  </p>
                ) : null}
                {o.paymentProvider === "razorpay" &&
                  availability.connected &&
                  !["processing", "expired"].includes(payment) && (
                    <PaymentButton
                      orderId={o.id}
                      amount={money(o.total)}
                      onRefresh={refresh}
                    />
                  )}{" "}
                {!availability.connected &&
                  o.paymentProvider === "razorpay" && (
                    <p className="notice-box">
                      Online payments are not available yet. Your saved order is
                      here.
                    </p>
                  )}
                {legacyUrl && (
                  <a
                    href={legacyUrl}
                    className="btn btn-outline wide-button"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Resume original Stripe payment
                  </a>
                )}
                {unstarted && (
                  <button
                    className="prose-link mt-4"
                    disabled={
                      !cancel.ready || cancel.pending || cancel.uncertain
                    }
                    onClick={() => cancel.run({ data: { orderId: o.id } })}
                  >
                    Cancel checkout & edit bag
                  </button>
                )}
                <Alert error={cancel.error} />
              </div>
            )}
            {o.refundState !== "none" && (
              <p className="notice-box">
                {o.paymentProvider === "cod" ? (
                  <>
                    We recorded your cash-on-delivery refund of{" "}
                    {money(o.refundedAmount ?? o.total)}.
                  </>
                ) : (
                  <>
                    Refund: {o.refundState}
                    {o.refundId ? ` · ${o.refundId}` : ""}. Bank credit timing
                    depends on the payment provider.
                  </>
                )}
              </p>
            )}
            <div className="no-print">
              <button
                className="btn btn-outline wide-button"
                disabled={!inspect.ready || inspect.pending}
                onClick={refresh}
              >
                <RefreshCw size={15} />
                {inspect.pending ? "Checking…" : "Refresh order status"}
              </button>
              <Alert error={inspect.error} />
              {paid && (
                <button
                  className="btn btn-outline wide-button"
                  onClick={() => window.print()}
                >
                  <Printer size={16} />
                  Print order receipt
                </button>
              )}
            </div>
          </section>
          {(paid || awaitingCod) && notifications.length > 0 && (
            <section className="panel mt-6 no-print">
              <h2>Email updates</h2>
              {notifications.map((n) => (
                <p key={n.event} className="address-block">
                  {n.event}: {n.state}
                </p>
              ))}
              {notifications.some((n) => n.state === "queued") && (
                <button
                  className="btn btn-outline wide-button"
                  disabled={!email.ready || email.pending || email.uncertain}
                  onClick={() => email.run({ data: { orderId: o.id } })}
                >
                  Send pending confirmation
                </button>
              )}
              <Alert error={email.error} />
            </section>
          )}
          <div className="receipt-business">
            <strong>{settings.businessName}</strong>
            {settings.businessAddress && <p>{settings.businessAddress}</p>}
            {settings.gstin && <p>GSTIN: {settings.gstin}</p>}
            <p>{settings.supportEmail}</p>
            <p>Order reference: {o.id}</p>
          </div>
        </aside>
      </div>
      <nav className="account-nav mt-6 no-print">
        {o.userId && <Link to="/account">All orders</Link>}
        <Link to="/shop">Continue shopping</Link>
      </nav>
    </main>
  );
}
