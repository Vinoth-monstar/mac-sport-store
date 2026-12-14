import { createFileRoute, Link } from "@tanstack/react-router";
import { getPublicStore } from "@/server/public-store";
import { money } from "@/components/store";
export const Route = createFileRoute("/help")({
  loader: () => getPublicStore(),
  component: Help,
});
function Help() {
  const s = Route.useLoaderData();
  return (
    <main className="container page">
      <div className="help-content">
        <div className="eyebrow">A LITTLE GUIDANCE. MORE CONFIDENCE.</div>
        <h1 className="page-title">Here to help you move.</h1>
        <p className="page-intro">
          Everything you need for your next MAC Sport order.
        </p>
        {[
          [
            "Can I add products without an account?",
            "Yes. Select an available size and add products to your shopping bag without signing in. Sign in when you proceed to checkout; your guest cart is carried into your account.",
          ],
          [
            "Where is MAC Sport based?",
            "MAC Sport is at 9A, Sarangapani South Street, opposite Seematti Car Parking, Valayapettai Agraharam, Kumbakonam, Tamil Nadu 612001, India.",
          ],
          [
            "How do I find my size?",
            "Choose an in-stock size on the product page. Product-specific fit and size notes appear under Size & fit when available. For measurements that are not listed, contact us before ordering.",
          ],
          [
            "Where do you deliver?",
            `We currently accept delivery addresses in India. Delivery costs ${money(s.shippingFlat)} below ${money(s.freeShippingAt)} and is free from ${money(s.freeShippingAt)}.${s.deliveryEstimate ? " " + s.deliveryEstimate : ""}`,
          ],
          [
            "How can I pay?",
            "Razorpay handles UPI, cards and netbanking, subject to the payment methods enabled for the store. Online payments become available after setup and merchant approval. We never ask you to share an OTP, card PIN or UPI PIN with the store.",
          ],
          [
            "How do I track my order?",
            "Open My account & orders and choose your order. When dispatched, the courier and tracking reference appear alongside its status.",
          ],
          [
            "My payment was interrupted. What should I do?",
            "Open the saved order and refresh its status. The store verifies payment with the provider. Do not create a second payment while the result is uncertain. Contact support with your order number if it remains unresolved.",
          ],
          [
            "Can I cancel or return an order?",
            "Open your order to request assistance. Cancellations are reviewed before dispatch; return requests become available after delivery. Please read the current returns policy before buying.",
          ],
          [
            "How do I care for my gear?",
            "Follow the care instructions on your garment. Product-specific care notes are also shown on the product page when available.",
          ],
        ].map(([q, a]) => (
          <details className="faq" key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
        <section id="size-guide">
          <h2>A better fit starts here.</h2>
          <p>
            Measure a garment that fits you comfortably, then compare it to the
            product's published measurements. Sizes can vary between styles. We
            display the available sizes for each product and do not substitute a
            generic measurement chart.
          </p>
          <Link to="/contact" className="btn btn-blue mt-6">
            Ask about size & fit
          </Link>
        </section>
        <nav className="policy-links">
          <Link to="/policies/$page" params={{ page: "shipping" }}>
            Shipping policy
          </Link>
          <Link to="/policies/$page" params={{ page: "returns" }}>
            Returns policy
          </Link>
          <Link to="/contact">Contact the team →</Link>
        </nav>
      </div>
    </main>
  );
}
