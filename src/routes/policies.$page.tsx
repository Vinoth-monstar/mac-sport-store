import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { getPublicStore } from "@/server/public-store";
import { money } from "@/components/store";
const titles = {
  shipping: "Shipping & delivery",
  returns: "Returns, refunds & cancellations",
  privacy: "Privacy policy",
  terms: "Terms & conditions",
};
export const Route = createFileRoute("/policies/$page")({
  loader: async ({ params }) => {
    if (!(params.page in titles)) throw notFound();
    return {
      page: params.page as keyof typeof titles,
      settings: await getPublicStore(),
    };
  },
  component: Policy,
});
function Policy() {
  const { page, settings: s } = Route.useLoaderData();
  const text = {
    shipping: s.shippingPolicy,
    returns: s.returnsPolicy,
    privacy: s.privacyPolicy,
    terms: s.termsPolicy,
  }[page];
  return (
    <main className="container page">
      <article className="policy-content">
        <div className="eyebrow">MAC SPORT / THE DETAILS</div>
        <h1 className="page-title">{titles[page]}</h1>
        {text ? (
          <div className="policy-text">{text}</div>
        ) : (
          <>
            <p className="page-intro">
              Our detailed policy is being finalised. Contact {s.supportEmail}{" "}
              for confirmed terms before placing an order.
            </p>
            {page === "shipping" && (
              <p>
                We currently accept Indian delivery addresses. Delivery is{" "}
                {money(s.shippingFlat)} for orders below{" "}
                {money(s.freeShippingAt)} and free from{" "}
                {money(s.freeShippingAt)}. The final charge appears before
                payment.
              </p>
            )}
            {page === "returns" && (
              <p>
                You can submit a cancellation or return request from your order
                page. The store reviews each request before confirming
                eligibility or issuing a refund. A request alone does not cancel
                an order.
              </p>
            )}
            {page === "privacy" && (
              <p>
                We use account and delivery information to manage sign-in,
                fulfil orders and provide support. Payments are handled by
                Razorpay; this store does not collect card numbers or UPI
                credentials. Necessary cookies keep your account signed in.
                Contact us for questions about your personal information.
              </p>
            )}
            {page === "terms" && (
              <p>
                Product prices are shown in Indian rupees with applicable taxes
                included. Stock and the final total are checked before an order
                is saved. An order is confirmed only after the payment provider
                verifies captured payment. Contact the store to confirm product
                suitability and purchase terms.
              </p>
            )}
          </>
        )}
        {s.businessAddress && (
          <address>
            <strong>{s.businessName}</strong>
            <br />
            {s.businessAddress}
            {s.gstin && (
              <>
                <br />
                GSTIN: {s.gstin}
              </>
            )}
          </address>
        )}
        <nav className="policy-links">
          {Object.entries(titles).map(([p, t]) => (
            <Link key={p} to="/policies/$page" params={{ page: p }}>
              {t}
            </Link>
          ))}
          <Link to="/contact">Contact us →</Link>
        </nav>
      </article>
    </main>
  );
}
