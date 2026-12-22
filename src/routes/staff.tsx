import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { getStaffReviews, moderateReview } from "@/server/reviews";
import { useEffect, useState } from "react";
import { getSessionUser } from "@/lib/session";
import { useAction } from "@/lib/actions";
import { indiaDay } from "@/lib/mi-report";
import {
  cancelCodOrder,
  getStaffDashboard,
  getStaffOrders,
  recordCodRefund,
  reconcileRefund,
  refundOrder,
  resolveOrderRequest,
  resolveTicket,
  saveCoupon,
  setProductActive,
  updateFulfillment,
} from "@/server/staff";
import { Alert, money } from "@/components/store";
import { MoneyInput, ProductEditor } from "@/components/staff-product";
import { CatalogueImport } from "@/components/catalog-import";
import { StaffSettings } from "@/components/staff-settings";
import "../reporting.css";
export const Route = createFileRoute("/staff")({
  beforeLoad: async () => {
    if (!(await getSessionUser())) throw redirect({ to: "/login" });
  },
  loader: async () => ({
    ...(await getStaffDashboard()),
    reviews: await getStaffReviews(),
    orderList: await getStaffOrders({ data: { q: "", status: "", page: 0 } }),
  }),
  errorComponent: () => (
    <main className="container page">
      <h1 className="page-title">Administrator access required.</h1>
      <p className="page-intro">
        An existing store administrator can grant access through MonstarX
        Backend → Accounts. Customer accounts cannot grant themselves staff
        access.
      </p>
      <Link to="/login" className="btn btn-blue">
        Sign in with your staff account
      </Link>
    </main>
  ),
  component: Staff,
});
type Dashboard = Awaited<ReturnType<typeof getStaffDashboard>>;
type OrderRow = Awaited<ReturnType<typeof getStaffOrders>>["rows"][number];
function Staff() {
  const d = Route.useLoaderData();
  const [tab, setTab] = useState("orders");
  const [editing, setEditing] = useState<
    Dashboard["catalog"][number] | null | undefined
  >(undefined);
  const [importing, setImporting] = useState(false);
  const [q, setQ] = useState("");
  const archive = useAction(setProductActive);
  return (
    <main className="container page staff-page">
      <div className="eyebrow">MAC SPORT / STORE WORKSPACE</div>
      <div className="staff-section-head">
        <h1 className="page-title">Keep the store moving.</h1>
        <Link to="/staff/reports" className="btn btn-outline">
          Sales and inventory reports
        </Link>
      </div>
      <div className="metrics-grid">
        {[
          ["Sales received", money(Number(d.summary?.revenue ?? 0))],
          ["Customer orders", d.summary?.orders ?? 0],
          ["Awaiting payment", d.summary?.pending ?? 0],
          ["Open order requests", d.summary?.requests ?? 0],
        ].map(([k, v]) => (
          <div className="metric" key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <nav className="staff-tabs" aria-label="Store sections">
        {[
          "orders",
          "products",
          "coupons",
          "reviews",
          "support",
          "settings",
        ].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
      {tab === "orders" && <Orders initial={d.orderList} />}{" "}
      {tab === "products" && (
        <>
          <div className="staff-section-head">
            <input
              className="staff-search"
              aria-label="Search staff products"
              placeholder="Search products…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <div className="report-actions">
              <button
                className="btn btn-outline"
                onClick={() => {
                  setEditing(undefined);
                  setImporting(true);
                }}
              >
                Import CSV
              </button>
              <button
                className="btn btn-blue"
                onClick={() => {
                  setImporting(false);
                  setEditing(null);
                }}
              >
                Add a product
              </button>
            </div>
          </div>
          {importing ? (
            <CatalogueImport onClose={() => setImporting(false)} />
          ) : editing !== undefined ? (
            <ProductEditor
              key={editing?.id ?? "new"}
              product={editing}
              onClose={() => setEditing(undefined)}
            />
          ) : (
            <div className="staff-grid">
              {d.catalog
                .filter((p) =>
                  `${p.name} ${p.brand} ${p.category}`
                    .toLowerCase()
                    .includes(q.toLowerCase()),
                )
                .map((p) => (
                  <article className="panel staff-card" key={p.id}>
                    <img src={p.image} alt={p.name} />
                    <h2>{p.name}</h2>
                    <div className="summary-line">
                      <span>
                        {p.category} · {p.audience}
                      </span>
                      <strong>{money(p.price)}</strong>
                    </div>
                    <p className="address-block">
                      {p.variants
                        .map((v) => `${v.size} ${v.color}: ${v.stock}`)
                        .join(" · ")}
                    </p>
                    <span className="status-pill">
                      {p.active ? "Published" : "Inactive"}
                    </span>
                    <div className="staff-card-actions">
                      <button
                        className="btn btn-outline"
                        onClick={() => setEditing(p)}
                      >
                        Edit product
                      </button>
                      <button
                        className="prose-link"
                        disabled={
                          !archive.ready || archive.pending || archive.uncertain
                        }
                        onClick={() =>
                          archive.run({ data: { id: p.id, active: !p.active } })
                        }
                      >
                        {p.active ? "Unpublish" : "Publish"}
                      </button>
                    </div>
                  </article>
                ))}
            </div>
          )}
          <Alert error={archive.error} />
        </>
      )}
      {tab === "coupons" && <Coupons coupons={d.discounts} />}{" "}
      {tab === "reviews" && <StaffReviews reviews={d.reviews} />}{" "}
      {tab === "support" && <Support tickets={d.tickets} />}{" "}
      {tab === "settings" && <StaffSettings initial={d.settings} />}
    </main>
  );
}
function Orders({
  initial,
}: {
  initial: Awaited<ReturnType<typeof getStaffOrders>>;
}) {
  const [list, setList] = useState(initial);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  useEffect(() => {
    setList(initial);
    setPage(0);
  }, [initial]);
  const search = useAction(getStaffOrders, {
    refresh: false,
    onSuccess: setList,
  });
  function go(p: number) {
    setPage(p);
    search.run({ data: { q, status, page: p } });
  }
  return (
    <section>
      <form
        className="staff-section-head"
        onSubmit={(e) => {
          e.preventDefault();
          go(0);
        }}
      >
        <input
          className="staff-search"
          aria-label="Search orders"
          placeholder="Order number, customer or email…"
          maxLength={150}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          aria-label="Filter order status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {[
            "",
            "pending",
            "paid",
            "processing",
            "shipped",
            "delivered",
            "return_received",
            "refund_pending",
            "refunded",
            "expired",
          ].map((s) => (
            <option key={s} value={s}>
              {s ? s.replaceAll("_", " ") : "All orders"}
            </option>
          ))}
        </select>
        <button
          className="btn btn-navy"
          disabled={!search.ready || search.pending}
        >
          Search orders
        </button>
      </form>
      <Alert error={search.error} />
      {!list.rows.length ? (
        <p className="notice-box">No orders match this view.</p>
      ) : (
        list.rows.map((o) => (
          <StaffOrder
            key={`${o.id}:${o.status}:${o.requestType}:${o.refundState}`}
            order={o}
          />
        ))
      )}
      <div className="pagination">
        <button
          className="btn btn-outline"
          disabled={!page || search.pending}
          onClick={() => go(page - 1)}
        >
          Previous
        </button>
        <span>Page {page + 1}</span>
        <button
          className="btn btn-outline"
          disabled={!list.hasMore || search.pending}
          onClick={() => go(page + 1)}
        >
          Next
        </button>
      </div>
    </section>
  );
}
function StaffOrder({ order: o }: { order: OrderRow }) {
  const [form, setForm] = useState({
    orderId: o.id,
    status: [
      "paid",
      "pending",
      "expired",
      "refunded",
      "refund_pending",
    ].includes(o.status)
      ? "processing"
      : o.status,
    courier: o.courier,
    trackingNumber: o.trackingNumber,
    trackingUrl: o.trackingUrl,
    staffNote: o.staffNote,
    codCollected: false,
  });
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const update = useAction(updateFulfillment);
  const resolve = useAction(resolveOrderRequest);
  const cancelCod = useAction(cancelCodOrder);
  const awaitingCod =
    o.paymentProvider === "cod" && o.paymentState === "awaiting_collection";
  const refund = useAction(refundOrder);
  const checkRefund = useAction(reconcileRefund);
  let items: Array<{ name: string; size: string; quantity: number }> = [];
  try {
    items = JSON.parse(o.itemsJson);
  } catch {}
  return (
    <details className="staff-order">
      <summary>
        <span>
          <strong>#{o.id.slice(0, 8).toUpperCase()}</strong>
          <small>
            {o.customerName} · {o.email}
          </small>
        </span>
        <span className={`status-pill ${o.status}`}>
          {o.status.replaceAll("_", " ")}
        </span>
        <strong>{money(o.total)}</strong>
        {o.requestType && (
          <span className="request-flag">{o.requestType} request</span>
        )}
      </summary>
      <div className="staff-order-body">
        {o.paymentProvider === "razorpay" && o.refundState !== "none" && (
          <>
            <button
              className="btn btn-outline mb-4"
              disabled={!checkRefund.ready || checkRefund.pending}
              onClick={() => checkRefund.run({ data: { orderId: o.id } })}
            >
              Check original refund
            </button>
            <Alert error={checkRefund.error} />
          </>
        )}
        <div className="form-grid">
          <div>
            <h3>Customer & delivery</h3>
            <p className="address-block">
              {o.customerName}
              <br />
              {o.address}
              <br />
              {o.city}, {o.state} {o.postcode}
              <br />
              {o.phone}
              <br />
              {o.email}
            </p>
            <p className="address-block mt-4">
              {items.map((i, n) => (
                <span key={n} className="block">
                  {i.name} · {i.size} × {i.quantity}
                </span>
              ))}
            </p>
          </div>
          <div>
            <h3>Payment reference</h3>
            <p className="address-block">
              {o.paymentProvider} · {o.paymentState}
              <br />
              Order: {o.razorpayOrderId ?? o.stripeSession ?? "Not started"}
              <br />
              Payment: {o.razorpayPaymentId ?? "—"}
              <br />
              Refund: {o.refundState}
              {o.refundId ? ` · ${o.refundId}` : ""}
              {o.refundedAmount !== null ? ` · ${money(o.refundedAmount)}` : ""}
              {o.refundedAt ? ` · ${indiaDay(new Date(o.refundedAt))}` : ""}
            </p>
            <p className="tax-note mt-4">
              Stock is reserved for pending orders. An uncertain payment must be
              reconciled with the provider before stock is released.
            </p>
          </div>
        </div>
        {(o.paidAt || awaitingCod) &&
          !["refunded", "refund_pending"].includes(o.status) && (
            <form
              className="mt-6"
              onSubmit={(e) => {
                e.preventDefault();
                update.run({ data: form });
              }}
            >
              <div className="form-grid">
                <label className="form-field">
                  Fulfilment status
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                  >
                    {[
                      "processing",
                      "shipped",
                      "delivered",
                      "return_received",
                    ].map((s) => (
                      <option key={s} value={s}>
                        {s.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                {[
                  ["courier", "Courier"],
                  ["trackingNumber", "Tracking number"],
                  ["trackingUrl", "HTTPS tracking link"],
                  ["staffNote", "Internal note"],
                ].map(([key, label]) => (
                  <label className="form-field" key={key}>
                    {label}
                    <input
                      value={form[key as "courier"]}
                      onChange={(e) =>
                        setForm({ ...form, [key]: e.target.value })
                      }
                    />
                  </label>
                ))}
              </div>
              {awaitingCod && form.status === "delivered" && (
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={form.codCollected}
                    onChange={(e) =>
                      setForm({ ...form, codCollected: e.target.checked })
                    }
                  />{" "}
                  Courier collected {money(o.total)} in full.
                </label>
              )}
              <button
                className="btn btn-blue mt-4"
                disabled={!update.ready || update.pending || update.uncertain}
              >
                {update.pending ? "Saving…" : "Save fulfilment"}
              </button>
              <Alert error={update.error} />
            </form>
          )}
        {o.requestType && (
          <section className="notice-box">
            <h3>{o.requestType} request</h3>
            <p>{o.requestReason}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                resolve.run({ data: { orderId: o.id, note } });
              }}
            >
              <label className="form-field mt-4">
                Resolution / internal note
                <input
                  minLength={10}
                  required
                  maxLength={2000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              <button
                className="btn btn-outline mt-3"
                disabled={
                  !resolve.ready || resolve.pending || resolve.uncertain
                }
              >
                Close request
              </button>
              <Alert error={resolve.error} />
              {awaitingCod &&
                o.status === "processing" &&
                o.requestType === "cancellation" && (
                  <button
                    type="button"
                    className="btn btn-blue mt-3"
                    disabled={
                      !cancelCod.ready ||
                      cancelCod.pending ||
                      cancelCod.uncertain ||
                      note.trim().length < 10
                    }
                    onClick={() =>
                      cancelCod.run({ data: { orderId: o.id, note } })
                    }
                  >
                    Approve cancellation and release stock
                  </button>
                )}
              <Alert error={cancelCod.error} />
            </form>
            {o.paymentProvider === "cod" &&
              o.paymentState === "paid" &&
              o.paidAt &&
              o.total > 0 &&
              o.status === "return_received" &&
              o.requestType === "return" &&
              o.refundState === "none" && <CodRefundForm order={o} />}
            {o.paymentProvider === "razorpay" &&
              o.paidAt &&
              ["paid", "processing", "return_received"].includes(o.status) &&
              o.refundState === "none" && (
                <div className="mt-6">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                    />
                    I approve a full refund of {money(o.total)} to the original
                    payment method. Returned goods are restocked separately
                    after inspection.
                  </label>
                  <button
                    className="btn btn-navy"
                    disabled={
                      !confirmed ||
                      !refund.ready ||
                      refund.pending ||
                      refund.uncertain
                    }
                    onClick={() =>
                      refund.run({ data: { orderId: o.id, confirmed: true } })
                    }
                  >
                    {refund.pending
                      ? "Submitting refund…"
                      : "Issue full refund"}
                  </button>
                  <Alert error={refund.error} />
                </div>
              )}
          </section>
        )}
      </div>
    </details>
  );
}
function CodRefundForm({ order }: { order: OrderRow }) {
  const refund = useAction(recordCodRefund);

  return (
    <form
      className="mt-6"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        if (fields.get("confirmed") !== "on") return;
        refund.run({
          data: {
            orderId: order.id,
            date: String(fields.get("date") ?? ""),
            reference: String(fields.get("reference") ?? ""),
            confirmed: true,
          },
        });
      }}
    >
      <h4>Record offline COD refund</h4>
      <div className="form-grid">
        <label className="form-field">
          Refund date (IST)
          <input
            type="date"
            name="date"
            min={order.paidAt ? indiaDay(new Date(order.paidAt)) : undefined}
            max={indiaDay()}
            required
          />
        </label>
        <label className="form-field">
          Transfer or cash voucher reference
          <input name="reference" minLength={3} maxLength={100} required />
        </label>
      </div>
      <label className="checkbox-label">
        <input type="checkbox" name="confirmed" required /> I already paid the
        customer the full refund of {money(order.total)} outside the store.
      </label>
      <p>Inspect and restock returned items separately.</p>
      <button
        className="btn btn-navy"
        disabled={!refund.ready || refund.pending}
      >
        {refund.pending ? "Recording…" : "Record refund"}
      </button>
      <Alert error={refund.error} />
    </form>
  );
}
function Coupons({ coupons: list }: { coupons: Dashboard["discounts"] }) {
  const blank = {
    code: "",
    kind: "percent" as "percent" | "fixed",
    value: 10,
    minimum: 0,
    maxUses: 0,
    active: true,
    endsAt: "",
  };
  const [form, setForm] = useState(blank);
  const [date, setDate] = useState("");
  const save = useAction(saveCoupon, {
    onSuccess: () => {
      setForm(blank);
      setDate("");
    },
  });
  return (
    <div className="two-col">
      <section>
        <h2 className="panel-title">Discount codes</h2>
        {list.map((c) => (
          <article className="panel mb-4" key={c.code}>
            <div className="order-card-top">
              <strong>{c.code}</strong>
              <span className="status-pill">
                {c.active ? "Active" : "Inactive"}
              </span>
            </div>
            <p className="address-block">
              {c.kind === "percent" ? `${c.value}%` : money(c.value)} off ·
              Minimum {money(c.minimum)}
              <br />
              {c.used} reserved / used{c.maxUses ? ` of ${c.maxUses}` : ""}
            </p>
            <button
              className="prose-link mt-3"
              onClick={() => {
                setForm({
                  ...c,
                  kind: c.kind === "fixed" ? "fixed" : "percent",
                });
                setDate(
                  c.endsAt
                    ? new Date(
                        new Date(c.endsAt).getTime() -
                          new Date(c.endsAt).getTimezoneOffset() * 60000,
                      )
                        .toISOString()
                        .slice(0, 16)
                    : "",
                );
              }}
            >
              Edit code
            </button>
          </article>
        ))}
      </section>
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          save.run({
            data: { ...form, endsAt: date ? new Date(date).toISOString() : "" },
          });
        }}
      >
        <h2>Create / update coupon</h2>
        <fieldset disabled={!save.ready || save.pending || save.uncertain}>
          <label className="form-field">
            Code
            <input
              required
              pattern="[A-Z0-9_-]{3,30}"
              value={form.code}
              onChange={(e) =>
                setForm({ ...form, code: e.target.value.toUpperCase() })
              }
            />
          </label>
          <label className="form-field mt-4">
            Discount type
            <select
              value={form.kind}
              onChange={(e) =>
                setForm({
                  ...form,
                  kind: e.target.value as typeof form.kind,
                  value: 10,
                })
              }
            >
              <option value="percent">Percentage</option>
              <option value="fixed">Fixed amount</option>
            </select>
          </label>
          {form.kind === "fixed" ? (
            <MoneyInput
              label="Discount"
              value={form.value}
              onChange={(v) => setForm({ ...form, value: v })}
            />
          ) : (
            <label className="form-field mt-4">
              Percentage
              <input
                type="number"
                min="1"
                max="100"
                value={form.value}
                onChange={(e) =>
                  setForm({ ...form, value: Number(e.target.value) })
                }
              />
            </label>
          )}
          <MoneyInput
            label="Minimum basket"
            value={form.minimum}
            onChange={(v) => setForm({ ...form, minimum: v })}
          />
          <label className="form-field mt-4">
            Maximum uses (0 = unlimited)
            <input
              type="number"
              min="0"
              value={form.maxUses}
              onChange={(e) =>
                setForm({ ...form, maxUses: Number(e.target.value) })
              }
            />
          </label>
          <label className="form-field mt-4">
            Expires at (your local time)
            <input
              type="datetime-local"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
            />
            Active
          </label>
          <button className="btn btn-blue">
            {save.pending ? "Saving…" : "Save coupon"}
          </button>
        </fieldset>
        <Alert error={save.error} />
      </form>
    </div>
  );
}
function Support({ tickets }: { tickets: Dashboard["tickets"] }) {
  const save = useAction(resolveTicket);
  return (
    <section>
      <h2 className="panel-title">Customer enquiries</h2>
      {!tickets.length && <p className="notice-box">No enquiries yet.</p>}
      {tickets.map((t) => (
        <article className="panel mb-4" key={t.id}>
          <div className="order-card-top">
            <strong>{t.subject}</strong>
            <span className="status-pill">{t.state}</span>
          </div>
          <p className="address-block">
            {t.name} ·{" "}
            <a className="prose-link" href={`mailto:${t.email}`}>
              {t.email}
            </a>
          </p>
          <p className="support-message">{t.message}</p>
          <button
            className="btn btn-outline"
            disabled={!save.ready || save.pending || save.uncertain}
            onClick={() =>
              save.run({
                data: {
                  id: t.id,
                  state: t.state === "open" ? "closed" : "open",
                },
              })
            }
          >
            {t.state === "open" ? "Mark resolved" : "Reopen"}
          </button>
        </article>
      ))}
      <Alert error={save.error} />
    </section>
  );
}

function StaffReviews({
  reviews,
}: {
  reviews: Awaited<ReturnType<typeof getStaffReviews>>;
}) {
  const save = useAction(moderateReview);
  return (
    <section>
      <h2 className="panel-title">Verified purchase reviews</h2>
      {!reviews.length && (
        <p className="notice-box">No reviews to moderate yet.</p>
      )}
      {reviews.map((r) => (
        <article className="panel mb-4" key={r.id}>
          <div className="order-card-top">
            <strong>
              {r.title} · {r.rating}/5
            </strong>
            <span className="status-pill">{r.state}</span>
          </div>
          <p className="support-message">{r.body}</p>
          <p className="address-block">
            {r.displayName} · Product: {r.productId}
          </p>
          <div className="staff-card-actions">
            <button
              className="btn btn-outline"
              disabled={!save.ready || save.pending || save.uncertain}
              onClick={() =>
                save.run({ data: { id: r.id, state: "approved" } })
              }
            >
              Approve
            </button>
            <button
              className="prose-link"
              disabled={!save.ready || save.pending || save.uncertain}
              onClick={() => save.run({ data: { id: r.id, state: "hidden" } })}
            >
              Hide
            </button>
          </div>
        </article>
      ))}
      <Alert error={save.error} />
    </section>
  );
}
