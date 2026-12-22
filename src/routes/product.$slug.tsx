import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { imageList } from "@/lib/commerce";
import { getProductReviews } from "@/server/public-reviews";
import { ProductReviews } from "@/components/product-reviews";
import { ArrowUpRight, ShoppingBag, Truck } from "lucide-react";
import { getCatalog } from "@/server/catalog";
import { Route as RootRoute } from "./__root";
import { addToCart } from "@/server/cart";
import { useAction } from "@/lib/actions";
import { cartInput } from "@/lib/store-input";
import { validateInput } from "@/lib/monstarx/validation";
import {
  Alert,
  Breadcrumb,
  money,
  ProductCard,
  WishButton,
} from "@/components/store";
export const Route = createFileRoute("/product/$slug")({
  loader: async ({ params }) => {
    const all = await getCatalog();
    const product = all.find((p) => p.slug === params.slug);
    if (!product) throw notFound();
    return {
      product,
      related: all
        .filter((p) => p.id !== product.id)
        .sort(
          (a, b) =>
            Number(b.category === product.category) -
            Number(a.category === product.category),
        )
        .slice(0, 4),
      reviews: await getProductReviews({ data: { productId: product.id } }),
    };
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.product.name} · MAC Sport`
          : "MAC Sport",
      },
    ],
  }),
  component: ProductPage,
});
function ProductPage() {
  const { product: p, related, reviews } = Route.useLoaderData();
  const { settings } = RootRoute.useLoaderData();
  const [variantId, setVariant] = useState("");
  const colours = [...new Set(p.variants.map((variant) => variant.color))];
  const [chosenColour, setColour] = useState("");
  const colour = colours.includes(chosenColour)
    ? chosenColour
    : colours.includes(p.color)
      ? p.color
      : (colours[0] ?? p.color);
  const options = p.variants.filter((variant) => variant.color === colour);
  const [added, setAdded] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);
  const images = imageList(p.image, p.imagesJson);
  const selected = options.find((v) => v.id === variantId);
  const add = useAction(addToCart, {
    validate: ({ data }) => validateInput(cartInput, data),
    onSuccess: () => setAdded(true),
  });
  return (
    <main className="container page">
      <Breadcrumb current={p.name} />
      <section className="product-detail">
        <div>
          <div className="detail-image">
            <img
              src={images[imageIndex] ?? p.image}
              alt={`${p.name} in ${p.color}`}
              fetchPriority="high"
            />
          </div>
          {images.length > 1 && (
            <div className="product-gallery">
              {images.map((src, i) => (
                <button
                  type="button"
                  key={src}
                  aria-label={`View image ${i + 1}`}
                  aria-pressed={imageIndex === i}
                  onClick={() => setImageIndex(i)}
                >
                  <img src={src} alt={`${p.name}, view ${i + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="detail-info">
          <div className="eyebrow">
            {[p.brand, p.audience, p.category].filter(Boolean).join(" / ")}
          </div>
          <h1>{p.name}</h1>
          <div className="product-prices">
            <strong>{money(p.price)}</strong>
            {p.comparePrice > p.price && (
              <>
                <del>{money(p.comparePrice)}</del>
                <span>
                  {Math.round((1 - p.price / p.comparePrice) * 100)}% OFF
                </span>
              </>
            )}
          </div>
          <p className="tax-note">Inclusive of all taxes</p>
          <div className="detail-wishlist">
            <WishButton productId={p.id} />
            <span>Save for your next move</span>
          </div>
          <p className="detail-description">{p.description}</p>
          <div className="detail-label">
            COLOUR <span>{colour}</span>
          </div>
          {colours.length > 1 && (
            <fieldset
              className="size-row"
              disabled={add.pending || add.uncertain}
            >
              <legend className="sr-only">Available colours</legend>
              {colours.map((option) => (
                <button
                  type="button"
                  key={option}
                  aria-pressed={colour === option}
                  className={`size-button ${colour === option ? "selected" : ""}`}
                  onClick={() => {
                    setColour(option);
                    setVariant("");
                    setQuantity(1);
                    setAdded(false);
                  }}
                >
                  {option}
                </button>
              ))}
            </fieldset>
          )}
          <div className="flex items-center justify-between gap-4">
            <div className="detail-label">SELECT SIZE</div>
            <Link to="/help" className="text-[11px] underline">
              Size & fit guide
            </Link>
          </div>
          <fieldset disabled={!add.ready || add.pending || add.uncertain}>
            <legend className="sr-only">Available sizes</legend>
            <div className="size-row">
              {options.map((v) => (
                <button
                  type="button"
                  key={v.id}
                  className={`size-button ${variantId === v.id ? "selected" : ""}`}
                  disabled={v.stock === 0}
                  aria-pressed={variantId === v.id}
                  onClick={() => {
                    setVariant(v.id);
                    setAdded(false);
                    setQuantity(1);
                  }}
                >
                  {v.size}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="stock-note" role="status">
            {selected
              ? `${selected.stock} available in ${selected.size}`
              : options.some((v) => v.stock > 0)
                ? "Choose your size to check availability."
                : "Currently sold out."}
          </p>
          <label className="form-field quantity-select">
            Quantity
            <select
              value={quantity}
              disabled={!selected || !add.ready || add.pending || add.uncertain}
              onChange={(e) => setQuantity(Number(e.target.value))}
            >
              {Array.from(
                { length: Math.max(1, Math.min(10, selected?.stock ?? 1)) },
                (_, i) => i + 1,
              ).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <button
            className="btn btn-blue add-button"
            disabled={
              !add.ready ||
              add.pending ||
              add.uncertain ||
              !selected ||
              selected.stock < quantity
            }
            onClick={() => add.run({ data: { variantId, quantity } })}
          >
            <ShoppingBag size={18} />
            {add.pending ? "Adding to bag…" : "Add to bag"}
            <ArrowUpRight size={18} />
          </button>
          <Alert
            error={add.error}
            success={
              added ? "Added to your bag. Your next move is ready." : null
            }
          />
          {(added || add.uncertain) && (
            <Link to="/cart" className="text-link">
              {add.uncertain ? "Check your saved bag" : "View shopping bag"}{" "}
              <ArrowUpRight size={16} />
            </Link>
          )}
          <div className="notice-box flex items-center gap-3">
            <Truck size={19} /> Free delivery from{" "}
            {money(settings.freeShippingAt)}. Otherwise{" "}
            {money(settings.shippingFlat)}.
          </div>
          <details open>
            <summary>Fabric & fit</summary>
            <p>{p.fabric || p.description}</p>
            {p.fit && <p>{p.fit}</p>}
          </details>
          <details>
            <summary>Size & fit guide</summary>
            <p className="policy-text">
              {p.sizeGuide ||
                "Measurements for this style are available from our team. Contact us before ordering if you are unsure of your fit."}
            </p>
            <Link to="/contact" className="prose-link">
              Ask about this style →
            </Link>
          </details>
          <details>
            <summary>Care instructions</summary>
            <p>
              {p.care ||
                "Follow the garment care label. Contact us if you need product-specific care advice."}
            </p>
          </details>
          <details>
            <summary>Shipping & returns</summary>
            <p>
              India delivery. See delivery guidance and return conditions in our{" "}
              <Link to="/help" className="underline">
                shopping guide
              </Link>
              . For help, email info@macsport.in.
            </p>
          </details>
        </div>
      </section>
      <ProductReviews productId={p.id} reviews={reviews} />
      <section className="section">
        <div className="section-heading">
          <h2>
            Keep the <span>momentum.</span>
          </h2>
          <Link to="/shop" className="text-link">
            Shop all <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="product-grid">
          {related.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
    </main>
  );
}
