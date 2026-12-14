import { Link, useLoaderData } from "@tanstack/react-router";
import { Check, ShoppingBag } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { CatalogProduct } from "@/components/store";
import { useAction } from "@/lib/actions";
import { cartInput } from "@/lib/store-input";
import { validateInput } from "@/lib/monstarx/validation";
import { addToCart } from "@/server/cart";

export function ProductQuickAdd({ product }: { product: CatalogProduct }) {
  const { viewer } = useLoaderData({ from: "__root__" });
  const id = useId();
  const sizeSelect = useRef<HTMLSelectElement>(null);
  const [variantId, setVariantId] = useState(
    product.variants.length === 1 && product.variants[0].stock > 0
      ? product.variants[0].id
      : "",
  );
  const [needsSize, setNeedsSize] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [addedSize, setAddedSize] = useState<string | null>(null);
  const selected = product.variants.find(
    (v) => v.id === variantId && v.stock > 0,
  );
  const inStock = product.variants.some((v) => v.stock > 0);
  const add = useAction(addToCart, {
    validate: ({ data }) => validateInput(cartInput, data),
    onSuccess: () => setAddedSize(selected?.size ?? null),
  });
  const busy = !add.ready || add.pending || add.uncertain;

  return (
    <form
      className="product-quick-add"
      aria-label={`Add ${product.name} to cart`}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (busy || !inStock) return;
        setAddedSize(null);
        if (!selected) {
          setNeedsSize(true);
          sizeSelect.current?.focus();
          return;
        }
        setNeedsSize(false);
        if (!viewer) {
          setNeedsSignIn(true);
          return;
        }
        add.run({ data: { variantId: selected.id, quantity: 1 } });
      }}
    >
      <div className="product-add-controls">
        <label className="sr-only" htmlFor={`${id}-size`}>
          Size for {product.name}
        </label>
        <select
          ref={sizeSelect}
          id={`${id}-size`}
          value={selected?.id ?? ""}
          disabled={busy || !inStock}
          aria-invalid={needsSize || undefined}
          aria-describedby={needsSize ? `${id}-size-error` : undefined}
          onChange={(event) => {
            setVariantId(event.target.value);
            setAddedSize(null);
            setNeedsSize(false);
          }}
        >
          <option value="">{inStock ? "Select size" : "Sold out"}</option>
          {product.variants.map((variant) => (
            <option
              key={variant.id}
              value={variant.id}
              disabled={variant.stock <= 0}
            >
              {variant.size}
              {variant.stock <= 0 ? " — Sold out" : ""}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="product-add-button"
          disabled={busy || !inStock}
          aria-label={
            inStock
              ? `Add ${product.name} to cart`
              : `${product.name} is sold out`
          }
          aria-busy={add.pending}
        >
          <ShoppingBag size={16} aria-hidden="true" />
          {add.pending ? "Adding…" : inStock ? "Add to cart" : "Sold out"}
        </button>
      </div>
      <div className="product-add-feedback">
        {needsSize && (
          <p className="product-add-error" id={`${id}-size-error`} role="alert">
            Choose a size first.
          </p>
        )}
        {needsSignIn && (
          <p className="product-add-message">
            <Link to="/login" search={{ product: product.slug }}>
              Sign in to add to your cart <span aria-hidden="true">→</span>
            </Link>
          </p>
        )}
        {add.error && (
          <p className="product-add-error" role="alert">
            {add.error}
          </p>
        )}
        {addedSize && (
          <p className="product-add-success" role="status">
            <Check size={14} aria-hidden="true" /> Added ({addedSize}).{" "}
            <Link to="/cart">View cart</Link>
          </p>
        )}
        {add.uncertain && (
          <p className="product-add-message">
            <Link to="/cart">Check your cart before trying again →</Link>
          </p>
        )}
      </div>
    </form>
  );
}
