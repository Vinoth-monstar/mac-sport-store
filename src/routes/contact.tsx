import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { getSessionUser } from "@/lib/session";
import { useAction } from "@/lib/actions";
import {
  createSupportTicket,
  getSupport,
} from "@/server/store";
import { getPublicStore } from "@/server/public-store";
import { Alert } from "@/components/store";
export const Route = createFileRoute("/contact")({
  loader: async () => {
    const [viewer, settings] = await Promise.all([
      getSessionUser(),
      getPublicStore(),
    ]);
    return { viewer, settings, tickets: viewer ? await getSupport() : [] };
  },
  component: Contact,
});
function Contact() {
  const { viewer, settings: s, tickets } = Route.useLoaderData();
  const [fields, setFields] = useState({
    id: crypto.randomUUID(),
    subject: "",
    message: "",
  });
  const [sent, setSent] = useState(false);
  const save = useAction(createSupportTicket, {
    onSuccess: () => {
      setSent(true);
      setFields({ id: crypto.randomUUID(), subject: "", message: "" });
    },
  });
  return (
    <main className="container page">
      <div className="eyebrow">LET’S KEEP YOU MOVING</div>
      <h1 className="page-title">Talk to MAC Sport.</h1>
      <p className="page-intro">
        Questions about fit, an order or your next essential? We’re here.
      </p>
      <div className="two-col">
        <section className="panel">
          <h2>Send an enquiry</h2>
          {viewer ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.run({ data: fields });
              }}
            >
              <fieldset
                disabled={!save.ready || save.pending || save.uncertain}
              >
                <label className="form-field">
                  Subject
                  <input
                    required
                    minLength={3}
                    maxLength={150}
                    value={fields.subject}
                    onChange={(e) =>
                      setFields({ ...fields, subject: e.target.value })
                    }
                  />
                </label>
                <label className="form-field mt-4">
                  Your message
                  <textarea
                    required
                    minLength={20}
                    maxLength={4000}
                    rows={6}
                    value={fields.message}
                    onChange={(e) =>
                      setFields({ ...fields, message: e.target.value })
                    }
                  />
                </label>
                <p className="tax-note mt-3">
                  Include your order number if relevant. Please do not include
                  passwords, OTPs or payment credentials.
                </p>
                <button className="btn btn-blue mt-6">
                  {save.pending ? "Saving your enquiry…" : "Send enquiry"}
                </button>
              </fieldset>
              <Alert
                error={save.error}
                success={
                  sent
                    ? "Your enquiry is saved. The team will contact your account email."
                    : null
                }
              />
            </form>
          ) : (
            <>
              <p className="page-intro">
                Sign in to keep your enquiry and order support together, or
                contact us directly.
              </p>
              <Link className="btn btn-blue" to="/login">
                Sign in to send an enquiry
              </Link>
            </>
          )}
        </section>
        <aside className="panel contact-details">
          <h2>Get in touch</h2>
          <a href={`mailto:${s.supportEmail}`}>{s.supportEmail}</a>
          {s.supportPhone && (
            <a href={`tel:${s.supportPhone}`}>{s.supportPhone}</a>
          )}
          <a
            href="https://www.instagram.com/macsport.in/"
            target="_blank"
            rel="noreferrer"
          >
            Instagram · @macsport.in
          </a>
          {s.businessAddress && <p>{s.businessAddress}</p>}
          <Link className="prose-link" to="/help">
            Shopping & size guide →
          </Link>
        </aside>
      </div>
      {tickets.length > 0 && (
        <section className="mt-8">
          <h2 className="panel-title">Your enquiries</h2>
          {tickets.map((t) => (
            <div className="panel mb-4" key={t.id}>
              <div className="order-card-top">
                <strong>{t.subject}</strong>
                <span className="status-pill">{t.state}</span>
              </div>
              <p className="address-block">{t.message}</p>
              <small>Reference: {t.id.slice(0, 8)}</small>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
