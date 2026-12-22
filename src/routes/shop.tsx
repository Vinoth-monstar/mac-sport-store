import {
  createFileRoute,
  Link,
  stripSearchParams,
  useNavigate,
  type SearchSchemaInput,
} from "@tanstack/react-router";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState } from "react";
import { getCatalog } from "@/server/catalog";
import { ProductCard } from "@/components/store";
import { categories, sizes } from "@/lib/store-input";
const defaults = {
  q: "",
  category: "",
  brand: "",
  audience: "",
  size: "",
  color: "",
  sort: "featured",
  sale: false,
  inStock: false,
  min: 0,
  max: 0,
  page: 1,
};
export const Route = createFileRoute("/shop")({
  validateSearch: (
    s: SearchSchemaInput & Partial<Record<keyof typeof defaults, unknown>>,
  ) => ({
    q: typeof s.q === "string" ? s.q.slice(0, 100) : "",
    category: categories.includes(s.category as (typeof categories)[number])
      ? String(s.category)
      : "",
    brand: typeof s.brand === "string" ? s.brand.trim().slice(0, 80) : "",
    audience: ["Men", "Women", "Unisex", "Kids"].includes(String(s.audience))
      ? String(s.audience)
      : "",
    size: sizes.includes(s.size as (typeof sizes)[number])
      ? String(s.size)
      : "",
    color: typeof s.color === "string" ? s.color.slice(0, 80) : "",
    sort: ["price-low", "price-high", "new"].includes(String(s.sort))
      ? String(s.sort)
      : "featured",
    sale: s.sale === true || s.sale === "true",
    inStock: s.inStock === true || s.inStock === "true",
    min: Math.min(100000, Math.max(0, Number(s.min) || 0)),
    max: Math.min(100000, Math.max(0, Number(s.max) || 0)),
    page: Math.min(10000, Math.max(1, Math.floor(Number(s.page) || 1))),
  }),
  search: { middlewares: [stripSearchParams(defaults)] },
  loader: () => getCatalog(),
  component: Shop,
});
function Shop() {
  const all = Route.useLoaderData();
  const s = Route.useSearch();
  const navigate = useNavigate();
  const [q, setQ] = useState(s.q);
  const [ready, setReady] = useState(false);
  const [filters, setFilters] = useState(false);
  useEffect(() => setReady(true), []);
  useEffect(() => setQ(s.q), [s.q]);
  const commit = (patch: Partial<typeof s>, pagination = false) => {
    void navigate({
      to: "/shop",
      search: { ...s, q, ...(!pagination ? { page: 1 } : {}), ...patch },
    });
  };
  let products = all.filter(
    (p) =>
      (!s.q ||
        `${p.name} ${p.brand} ${p.category} ${p.variants.map((v) => `${v.color} ${v.sku}`).join(" ")} ${p.description}`
          .toLowerCase()
          .includes(s.q.toLowerCase())) &&
      (!s.category || p.category === s.category) &&
      (!s.brand || p.brand.toLowerCase() === s.brand.toLowerCase()) &&
      (!s.audience || p.audience === s.audience || p.audience === "Unisex") &&
      ((!s.size && !s.color && !s.inStock) ||
        p.variants.some(
          (v) =>
            (!s.size || v.size === s.size) &&
            (!s.color || v.color.toLowerCase() === s.color.toLowerCase()) &&
            (!(s.inStock || s.size) || v.stock > 0),
        )) &&
      (!s.sale || p.comparePrice > p.price) &&
      (!s.min || p.price >= s.min * 100) &&
      (!s.max || p.price <= s.max * 100),
  );
  if (s.sort === "price-low")
    products = [...products].sort((a, b) => a.price - b.price);
  if (s.sort === "price-high")
    products = [...products].sort((a, b) => b.price - a.price);
  if (s.sort === "new")
    products = [...products].sort(
      (a, b) =>
        Number(b.badge === "NEW ARRIVAL") - Number(a.badge === "NEW ARRIVAL") ||
        b.createdAt.localeCompare(a.createdAt),
    );
  const pages = Math.max(1, Math.ceil(products.length / 24));
  const page = Math.min(s.page, pages);
  const visible = products.slice((page - 1) * 24, page * 24);
  return (
    <main>
      <div className="shop-top">
        <div className="container">
          <div className="eyebrow">PERFORMANCE FOR EVERY DAY</div>
          <h1 className="page-title">
            {s.sale
              ? "THE SALE EDIT."
              : s.category
                ? s.category.toUpperCase()
                : s.audience
                  ? `${s.audience.toUpperCase()}'S COLLECTION.`
                  : "FIND YOUR NEXT MOVE."}
          </h1>
          <p className="page-intro">
            Lightweight layers. Everyday essentials. Gear that goes the
            distance.
          </p>
        </div>
      </div>
      <div className="container page">
        <div className="shop-toolbar">
          <span className="shop-count">{products.length} products</span>
          <button
            className="text-link sm:hidden"
            aria-expanded={filters}
            aria-controls="shop-filters"
            onClick={() => setFilters(!filters)}
          >
            <SlidersHorizontal size={15} />
            Filters
          </button>
          <form
            className="search-form"
            onSubmit={(e) => {
              e.preventDefault();
              commit({ q });
            }}
          >
            <input
              disabled={!ready}
              type="search"
              value={q}
              maxLength={100}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search your next essential…"
              aria-label="Search products"
            />
            <button type="submit" disabled={!ready} aria-label="Submit search">
              <Search size={17} />
            </button>
          </form>
          <select
            className="sort-select"
            aria-label="Sort products"
            disabled={!ready}
            value={s.sort}
            onChange={(e) => commit({ sort: e.target.value })}
          >
            <option value="featured">Sort: Featured</option>
            <option value="new">New arrivals</option>
            <option value="price-low">Price: Low to high</option>
            <option value="price-high">Price: High to low</option>
          </select>
        </div>
        <div className="shop-layout">
          <aside
            id="shop-filters"
            className={`filters ${filters ? "show-filters" : ""}`}
          >
            <fieldset disabled={!ready}>
              <div className="filter-group">
                <h2 className="text-xs font-bold tracking-wider mb-4">
                  CATEGORIES
                </h2>
                {["", ...categories].map((c) => (
                  <label className="filter-option" key={c}>
                    <input
                      type="radio"
                      name="category"
                      checked={s.category === c}
                      onChange={() => commit({ category: c })}
                    />
                    {c || "All products"}
                  </label>
                ))}
              </div>
              <div className="filter-group">
                <h3>SHOP FOR</h3>
                {["", "Men", "Women", "Unisex", "Kids"].map((a) => (
                  <label className="filter-option" key={a}>
                    <input
                      type="radio"
                      name="audience"
                      checked={s.audience === a}
                      onChange={() => commit({ audience: a })}
                    />
                    {a || "Everyone"}
                  </label>
                ))}
              </div>
              <div className="filter-group">
                <label className="form-field">
                  Brand
                  <select
                    value={s.brand}
                    onChange={(e) => commit({ brand: e.target.value })}
                  >
                    <option value="">All brands</option>
                    {[...new Set(all.map((p) => p.brand).filter(Boolean))]
                      .sort()
                      .map((brand) => (
                        <option key={brand}>{brand}</option>
                      ))}
                  </select>
                </label>
              </div>
              <div className="filter-group">
                <h3>SIZE</h3>
                <div className="filter-sizes">
                  {sizes.map((size) => (
                    <button
                      key={size}
                      aria-pressed={s.size === size}
                      className={`filter-size ${s.size === size ? "selected" : ""}`}
                      onClick={() =>
                        commit({ size: s.size === size ? "" : size })
                      }
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
              <div className="filter-group">
                <label className="form-field">
                  Colour
                  <select
                    aria-label="Filter by colour"
                    value={s.color}
                    onChange={(e) => commit({ color: e.target.value })}
                  >
                    <option value="">All colours</option>
                    {[
                      ...new Set(
                        all
                          .flatMap((p) => p.variants.map((v) => v.color))
                          .filter(Boolean),
                      ),
                    ].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="filter-group">
                <h3>PRICE (₹)</h3>
                <label className="form-field">
                  From
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    value={s.min || ""}
                    placeholder="0"
                    onChange={(e) => commit({ min: Number(e.target.value) })}
                  />
                </label>
                <label className="form-field mt-3">
                  To
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    value={s.max || ""}
                    placeholder="Any price"
                    onChange={(e) => commit({ max: Number(e.target.value) })}
                  />
                </label>
              </div>
              <label className="filter-option">
                <input
                  type="checkbox"
                  checked={s.sale}
                  onChange={(e) => commit({ sale: e.target.checked })}
                />
                On sale
              </label>
              <label className="filter-option">
                <input
                  type="checkbox"
                  checked={s.inStock}
                  onChange={(e) => commit({ inStock: e.target.checked })}
                />
                In stock only
              </label>
              <button
                className="text-link mt-6"
                onClick={() => {
                  setQ("");
                  commit(defaults);
                }}
              >
                <X size={13} />
                Clear filters
              </button>
            </fieldset>
          </aside>
          <div className="min-w-0">
            {products.length ? (
              <>
                <div className="product-grid">
                  {visible.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
                {pages > 1 && (
                  <nav className="pagination" aria-label="Product pages">
                    <button
                      className="btn btn-outline"
                      disabled={page <= 1}
                      onClick={() => commit({ page: page - 1 }, true)}
                    >
                      Previous
                    </button>
                    <span>
                      {page} of {pages}
                    </span>
                    <button
                      className="btn btn-outline"
                      disabled={page >= pages}
                      onClick={() => commit({ page: page + 1 }, true)}
                    >
                      Next
                    </button>
                  </nav>
                )}
              </>
            ) : (
              <div className="empty-state">
                <Search size={34} />
                <h2>No matches. Plenty of possibilities.</h2>
                <p>Try a different search, category, price or size.</p>
                <Link to="/shop" search={defaults} className="btn btn-navy">
                  Clear all filters
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
