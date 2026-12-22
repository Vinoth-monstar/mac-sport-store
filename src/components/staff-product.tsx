import { useState } from "react";
import { useAction } from "@/lib/actions";
import { saveProduct } from "@/server/staff";
import type { getStaffDashboard } from "@/server/staff";
import { categories, sizes } from "@/lib/store-input";
import { Alert } from "./store";
type Item = Awaited<ReturnType<typeof getStaffDashboard>>["catalog"][number];
export function MoneyInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="form-field">
      {label} (₹)
      <input
        type="number"
        min="0"
        step="0.01"
        required
        value={value / 100}
        onChange={(e) => onChange(Math.round(Number(e.target.value) * 100))}
      />
    </label>
  );
}
export function ProductEditor({
  product,
  onClose,
}: {
  product: Item | null;
  onClose: () => void;
}) {
  const [form, setForm] = useState(() => ({
    id: product?.id ?? crypto.randomUUID(),
    slug: product?.slug ?? "",
    name: product?.name ?? "",
    brand: product?.brand ?? "",
    category: product?.category ?? "T-Shirts",
    audience: product?.audience ?? "Men",
    description: product?.description ?? "",
    price: product?.price ?? 0,
    comparePrice: product?.comparePrice ?? 0,
    image: product?.image ?? "",
    images: product?.imagesJson
      ? (JSON.parse(product.imagesJson) as string[])
      : [],
    color: product?.color ?? "",
    badge: product?.badge ?? "",
    active: product?.active ?? false,
    fabric: product?.fabric ?? "",
    fit: product?.fit ?? "",
    care: product?.care ?? "",
    sizeGuide: product?.sizeGuide ?? "",
    variants:
      product?.variants.map((v) => ({
        id: v.id,
        size: String(v.size),
        color: v.color,
        sku: v.sku,
        stock: v.stock,
        expectedStock: v.stock,
      })) ??
      sizes
        .filter((s) => s !== "One size")
        .map((s) => ({
          id: "",
          size: String(s),
          color: "",
          sku: "",
          stock: 0,
          expectedStock: 0,
        })),
  }));
  const [images, setImages] = useState(form.images.join("\n"));
  const [uploadError, setUploadError] = useState<string | null>(null);
  const save = useAction(saveProduct, { onSuccess: onClose });
  const upload = useAction(
    async (file: File) => {
      const data = new FormData();
      data.set("file", file);
      const response = await fetch("/api/admin/upload", {
        method: "POST",
        body: data,
      });
      const result = (await response.json()) as {
        url?: string;
        error?: string;
      };
      if (!response.ok || !result.url)
        throw new Error(result.error ?? "Image could not be uploaded.");
      return result.url;
    },
    {
      refresh: false,
      onSuccess: (url) => setForm((f) => ({ ...f, image: url })),
    },
  );
  const change = (k: string, v: string | number | boolean) =>
    setForm((f) => ({ ...f, [k]: v }));
  return (
    <section className="panel staff-editor">
      <div className="staff-section-head">
        <h2>{product ? "Edit product" : "New product"}</h2>
        <button className="btn btn-outline" type="button" onClick={onClose}>
          Close editor
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.run({
            data: {
              ...form,
              images: images
                .split("\n")
                .map((v) => v.trim())
                .filter(Boolean),
            },
          });
        }}
      >
        <fieldset disabled={!save.ready || save.pending || save.uncertain}>
          <div className="form-grid">
            <label className="form-field">
              Product name
              <input
                required
                minLength={3}
                maxLength={120}
                value={form.name}
                onChange={(e) => change("name", e.target.value)}
              />
            </label>
            <label className="form-field">
              URL slug
              <input
                required
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                maxLength={120}
                value={form.slug}
                onChange={(e) => change("slug", e.target.value)}
              />
            </label>
            <label className="form-field">
              Brand
              <input
                maxLength={80}
                value={form.brand}
                onChange={(e) => change("brand", e.target.value)}
              />
            </label>
            <label className="form-field">
              Category
              <select
                value={form.category}
                onChange={(e) => change("category", e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="form-field">
              Audience
              <select
                value={form.audience}
                onChange={(e) => change("audience", e.target.value)}
              >
                {["Men", "Women", "Unisex", "Kids"].map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <MoneyInput
              label="Selling price"
              value={form.price}
              onChange={(v) => change("price", v)}
            />
            <MoneyInput
              label="Original price (0 to hide)"
              value={form.comparePrice}
              onChange={(v) => change("comparePrice", v)}
            />
            <label className="form-field">
              Primary image colour
              <input
                required
                maxLength={80}
                value={form.color}
                onChange={(e) => change("color", e.target.value)}
              />
            </label>
            <label className="form-field">
              Badge
              <select
                value={form.badge}
                onChange={(e) => change("badge", e.target.value)}
              >
                <option value="">None</option>
                <option>BESTSELLER</option>
                <option>NEW ARRIVAL</option>
                <option>LIMITED STOCK</option>
              </select>
            </label>
          </div>
          <label className="form-field mt-4">
            Description
            <textarea
              rows={4}
              required
              minLength={20}
              maxLength={5000}
              value={form.description}
              onChange={(e) => change("description", e.target.value)}
            />
          </label>
          <div className="form-grid mt-4">
            <label className="form-field">
              Main image URL
              <input
                type="url"
                required
                placeholder="https://…"
                value={form.image}
                onChange={(e) => change("image", e.target.value)}
              />
            </label>
            <label className="form-field">
              Upload main image to MonstarX
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={!upload.ready || upload.pending || upload.uncertain}
                onChange={(e) => {
                  setUploadError(null);
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 5 * 1024 * 1024) {
                    setUploadError("Choose an image smaller than 5 MB.");
                    return;
                  }
                  upload.run(file);
                }}
              />
            </label>
          </div>
          <Alert error={uploadError ?? upload.error} />
          {upload.pending && <p role="status">Uploading image…</p>}
          {form.image && (
            <img
              className="staff-image-preview"
              src={form.image}
              alt="Product preview"
            />
          )}
          <label className="form-field mt-4">
            Additional image URLs (one per line, up to 8)
            <textarea
              rows={3}
              value={images}
              onChange={(e) => setImages(e.target.value)}
            />
          </label>
          <div className="form-grid mt-4">
            {[
              ["fabric", "Fabric"],
              ["fit", "Fit"],
              ["care", "Care instructions"],
              ["sizeGuide", "Size guide / garment measurements"],
            ].map(([key, label]) => (
              <label className="form-field" key={key}>
                {label}
                <textarea
                  rows={3}
                  maxLength={key === "sizeGuide" ? 4000 : 1000}
                  value={form[key as "fabric"]}
                  onChange={(e) => change(key, e.target.value)}
                />
              </label>
            ))}
          </div>
          <h3 className="mt-6">Stock available to sell</h3>
          <p className="tax-note mt-2">
            Reserved stock is already excluded. Stock updates are checked
            against the values you opened. Refresh if another order or staff
            member changes them.
          </p>
          <div className="report-table-wrap mt-4">
            <table className="report-table variant-editor-table">
              <thead>
                <tr>
                  <th>Size</th>
                  <th>Colour</th>
                  <th>SKU</th>
                  <th>Stock</th>
                  <th>
                    <span className="sr-only">Variant actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {form.variants.map((variant, index) => {
                  const update = (values: Partial<typeof variant>) =>
                    setForm((current) => ({
                      ...current,
                      variants: current.variants.map((entry, i) =>
                        i === index ? { ...entry, ...values } : entry,
                      ),
                    }));
                  return (
                    <tr key={variant.id || `new-${index}`}>
                      <td>
                        <select
                          aria-label={`Variant ${index + 1} size`}
                          value={variant.size}
                          disabled={!!variant.id}
                          onChange={(e) => update({ size: e.target.value })}
                        >
                          {sizes.map((size) => (
                            <option key={size}>{size}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          aria-label={`Variant ${index + 1} colour`}
                          maxLength={80}
                          value={variant.color}
                          placeholder={form.color || "Primary colour"}
                          readOnly={!!variant.id}
                          onChange={(e) => update({ color: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`Variant ${index + 1} SKU`}
                          maxLength={150}
                          value={variant.sku}
                          placeholder="Auto-generated if blank"
                          onChange={(e) => update({ sku: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`Variant ${index + 1} stock`}
                          type="number"
                          min={0}
                          max={100000}
                          required
                          value={variant.stock}
                          onChange={(e) =>
                            update({ stock: Number(e.target.value) })
                          }
                        />
                      </td>
                      <td>
                        {!variant.id && form.variants.length > 1 && (
                          <button
                            type="button"
                            className="prose-link"
                            onClick={() =>
                              setForm((current) => ({
                                ...current,
                                variants: current.variants.filter(
                                  (_, i) => i !== index,
                                ),
                              }))
                            }
                          >
                            Remove
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            className="prose-link mt-4"
            disabled={form.variants.length >= 60}
            onClick={() =>
              setForm((current) => ({
                ...current,
                variants: [
                  ...current.variants,
                  {
                    id: "",
                    size: "M",
                    color: "",
                    sku: "",
                    stock: 0,
                    expectedStock: 0,
                  },
                ],
              }))
            }
          >
            Add size and colour
          </button>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => change("active", e.target.checked)}
            />
            Publish product in the store
          </label>
          <button className="btn btn-blue" type="submit">
            {save.pending ? "Saving product…" : "Save product"}
          </button>
        </fieldset>
        <Alert error={save.error} />
      </form>
    </section>
  );
}
