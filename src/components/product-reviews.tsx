import { useState } from "react";
import { useAction } from "@/lib/actions";
import { submitReview } from "@/server/review-submission";
import type { getProductReviews } from "@/server/public-reviews";
import { Alert } from "./store";
export function ProductReviews({
  productId,
  reviews,
}: {
  productId: string;
  reviews: Awaited<ReturnType<typeof getProductReviews>>;
}) {
  const [form, setForm] = useState({ rating: 5, title: "", body: "" });
  const [sent, setSent] = useState(false);
  const save = useAction(submitReview, { onSuccess: () => setSent(true) });
  return (
    <section className="section product-reviews">
      <div className="section-heading">
        <h2>
          From the <span>community.</span>
        </h2>
        <span>
          {reviews.rows.length} verified{" "}
          {reviews.rows.length === 1 ? "review" : "reviews"}
        </span>
      </div>
      {!reviews.rows.length && (
        <p className="page-intro">
          No reviews yet. Reviews are accepted from customers with delivered
          orders.
        </p>
      )}
      <div className="review-grid">
        {reviews.rows.map((r) => (
          <article className="panel" key={r.id}>
            <p
              className="review-stars"
              aria-label={`${r.rating} out of 5 stars`}
            >
              {"★".repeat(r.rating)}
              {"☆".repeat(5 - r.rating)}
            </p>
            <h3>{r.title}</h3>
            <p className="support-message">{r.body}</p>
            <small>{r.displayName} · Verified purchase</small>
          </article>
        ))}
      </div>
      {reviews.canReview && (
        <form
          className="panel mt-6"
          onSubmit={(e) => {
            e.preventDefault();
            save.run({ data: { productId, ...form } });
          }}
        >
          <h2>Share your experience</h2>
          <fieldset disabled={!save.ready || save.pending || save.uncertain}>
            <label className="form-field">
              Rating
              <select
                value={form.rating}
                onChange={(e) =>
                  setForm({ ...form, rating: Number(e.target.value) })
                }
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option value={n} key={n}>
                    {n} stars
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field mt-4">
              Review title
              <input
                required
                minLength={3}
                maxLength={100}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            <label className="form-field mt-4">
              Your review
              <textarea
                required
                minLength={20}
                maxLength={2000}
                rows={4}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
              />
            </label>
            <p className="tax-note mt-3">
              Reviews are checked before publication. Your first name and last
              initial will be shown.
            </p>
            <button className="btn btn-blue mt-4">
              {save.pending ? "Submitting…" : "Submit review"}
            </button>
          </fieldset>
          <Alert
            error={save.error}
            success={sent ? "Your review is saved for moderation." : null}
          />
        </form>
      )}
    </section>
  );
}
