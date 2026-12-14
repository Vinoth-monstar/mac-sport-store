import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { ArrowRight, Minus, Plus, ShieldCheck } from "lucide-react";
import { Alert, Breadcrumb, Empty, money } from "@/components/store";
import { deliveryCharge } from "@/lib/commerce";
import { Route as RootRoute } from "./__root";
import { getSessionUser } from "@/lib/session";
import { useAction, useOptimisticAction } from "@/lib/actions";
import { cartChangeInput } from "@/lib/store-input";
import { validateInput } from "@/lib/monstarx/validation";
import { changeCart, getCart } from "@/server/cart";
export const Route = createFileRoute("/cart")({
  beforeLoad: async () => {
    if (!(await getSessionUser()))
      throw redirect({ to: "/login", search: { next: "cart" } });
  },
  loader: () => getCart(),
  component: Cart,
});
type CartItem = Awaited<ReturnType<typeof getCart>>[number];
function CartRow({ item }: { item: CartItem }) {
  const update = useOptimisticAction({
    value: item.quantity,
    update: (
      _current: number,
      args: { data: { id: string; quantity: number } },
    ) => args.data.quantity,
    action: changeCart,
    validate: ({ data }) => validateInput(cartChangeInput, data),
  });
  return (
    <div>
      <div
        className="cart-row"
        style={update.value === 0 ? { opacity: 0.4 } : undefined}
      >
        <Link to="/product/$slug" params={{ slug: item.slug }}>
          <img src={item.image} alt={item.name} />
        </Link>
        <div className="cart-row-info">
          <Link to="/product/$slug" params={{ slug: item.slug }}>
            <h2>{item.name}</h2>
          </Link>
          <p>
            {item.color} / {item.size}
          </p>
          {!item.active || item.stock < item.quantity ? (
            <p className="text-red-700">
              Stock changed. Reduce quantity or remove this item.
            </p>
          ) : null}
          <div className="cart-row-controls">
            <div className="quantity-control">
              <button
                aria-label={`Decrease ${item.name} quantity`}
                disabled={
                  !update.ready || update.uncertain || update.value <= 1
                }
                onClick={() =>
                  update.run({
                    data: { id: item.id, quantity: update.value - 1 },
                  })
                }
              >
                <Minus size={13} />
              </button>
              <span aria-live="polite">{update.value}</span>
              <button
                aria-label={`Increase ${item.name} quantity`}
                disabled={
                  !update.ready ||
                  update.uncertain ||
                  update.value >= Math.min(10, item.stock)
                }
                onClick={() =>
                  update.run({
                    data: { id: item.id, quantity: update.value + 1 },
                  })
                }
              >
                <Plus size={13} />
              </button>
            </div>
            <button
              className="remove-button"
              disabled={!update.ready || update.uncertain}
              onClick={() => update.run({ data: { id: item.id, quantity: 0 } })}
            >
              Remove
            </button>
            {update.pending && <small role="status">Updating…</small>}
          </div>
        </div>
        <span className="cart-price">{money(item.price * update.value)}</span>
      </div>
      <Alert error={update.error} />
      {update.uncertain && <SavedBagCheck />}
    </div>
  );
}
function SavedBagCheck() {
  const check = useAction(getCart, {
    refresh: false,
    onSuccess: (rows) =>
      setMessage(
        rows.length
          ? `Saved bag: ${rows.map((r) => `${r.name}, ${r.size}, quantity ${r.quantity}`).join("; ")}`
          : "Your saved bag is empty.",
      ),
  });
  const [message, setMessage] = useState("");
  return (
    <div className="notice-box">
      <button className="prose-link" onClick={() => check.run()}>
        {check.pending
          ? "Checking saved bag…"
          : "Check saved bag before making another change"}
      </button>
      <Alert error={check.error} />
      {message && <p role="status">{message}</p>}
    </div>
  );
}
import { useState } from "react";
function Cart() {
  const items = Route.useLoaderData();
  const { settings } = RootRoute.useLoaderData();
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const shipping = deliveryCharge(subtotal, settings);
  return (
    <main className="container page">
      <Breadcrumb current="Shopping bag" />
      <h1 className="page-title">
        Your shopping bag
        <span className="text-slate-400">
          {" "}
          ({items.reduce((s, i) => s + i.quantity, 0)})
        </span>
      </h1>
      <p className="page-intro">Your next move is looking good.</p>
      {!items.length ? (
        <Empty
          title="Your bag is waiting for its first move."
          text="Find your everyday essentials and add your favourite size."
        />
      ) : (
        <div className="two-col">
          <section aria-label="Bag items">
            {items.map((item) => (
              <CartRow key={item.id} item={item} />
            ))}
          </section>
          <aside className="panel">
            <h2>Order summary</h2>
            <div className="summary-line">
              <span>Subtotal</span>
              <span>{money(subtotal)}</span>
            </div>
            <div className="summary-line">
              <span>Delivery</span>
              <span>{shipping ? money(shipping) : "FREE"}</span>
            </div>
            <div className="summary-line total">
              <span>Total</span>
              <span>{money(subtotal + shipping)}</span>
            </div>
            <p className="tax-note">All prices include applicable taxes.</p>
            <Link to="/checkout" className="btn btn-blue wide-button">
              Continue to checkout <ArrowRight size={17} />
            </Link>
            <div className="summary-line">
              <ShieldCheck size={16} />
              <span>Secure payments via Razorpay</span>
            </div>
            <Link to="/shop" className="prose-link text-xs">
              Keep exploring
            </Link>
          </aside>
        </div>
      )}
    </main>
  );
}
