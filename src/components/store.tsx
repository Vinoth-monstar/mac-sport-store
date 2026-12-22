import { Link, useLoaderData } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserRound,
  X,
  Zap,
  RefreshCcw,
  Heart,
  Camera,
} from "lucide-react";
import { useState } from "react";
import { toggleWishlist } from "@/server/wishlist-actions";
import type { StoreSettings } from "@/lib/commerce";
import type { Product, Variant } from "@/db/schema";
import { authClient } from "@/lib/auth-client";
import { useAction } from "@/lib/actions";
import type { SessionUser } from "@/lib/session";
import macSportLogo from "@/assets/mac-sport-logo.svg";
import { ProductQuickAdd } from "@/components/product-quick-add";
export const logo = macSportLogo;
export const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount / 100);
export type CatalogProduct = Product & { variants: Variant[] };
export function Header({
  viewer,
  isStaff,
  cartCount,
  settings,
}: {
  viewer: SessionUser | null;
  isStaff: boolean;
  cartCount: number;
  settings: StoreSettings;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const out = useAction(() => authClient.signOut(), {
    onSuccess: () => window.location.assign("/"),
  });
  return (
    <>
      <div className="announcement">
        <span>MADE TO MOVE. MADE FOR YOU.</span>
        <span className="hidden sm:block">
          Free delivery on orders {money(settings.freeShippingAt)}+
        </span>
      </div>
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" aria-label="MAC Sport home" className="brand">
            <span className="logo-crop">
              <img src={logo} alt="MAC Sport" width={130} height={104} />
            </span>
          </Link>
          <nav className="desktop-nav" aria-label="Main navigation">
            {["Men", "Women"].map((a) => (
              <details className="mega-nav" key={a}>
                <summary>{a}</summary>
                <div className="mega-panel">
                  <div>
                    <span className="eyebrow">FIND YOUR EVERYDAY EDGE</span>
                    <h2>{a}'s collection</h2>
                    <Link to="/shop" search={{ audience: a }}>
                      Shop all {a.toLowerCase()} →
                    </Link>
                  </div>
                  <div>
                    {["T-Shirts", "Trackpants", "Shorts", "Sets"].map((c) => (
                      <Link
                        key={c}
                        to="/shop"
                        search={{ audience: a, category: c }}
                      >
                        {c}
                      </Link>
                    ))}
                  </div>
                  <div>
                    <Link to="/shop" search={{ audience: a, sort: "new" }}>
                      New arrivals
                    </Link>
                    <Link to="/shop" search={{ audience: a, sale: true }}>
                      The sale edit
                    </Link>
                    <Link to="/help">Size & fit help</Link>
                  </div>
                </div>
              </details>
            ))}
            <Link to="/shop" search={{ category: "Accessories" }}>
              Accessories
            </Link>
            <Link to="/shop" search={{ sort: "new" }}>
              New arrivals <span className="nav-dot" />
            </Link>
            <Link to="/shop" search={{ sale: true }} className="sale-nav">
              Sale
            </Link>
          </nav>
          <form className="header-search" action="/shop">
            <input
              aria-label="Search products"
              name="q"
              placeholder="Find your next essential"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              maxLength={100}
            />
            <button aria-label="Search" type="submit">
              <Search size={18} />
            </button>
          </form>
          <div className="header-actions">
            <Link
              to="/shop"
              className="icon-button mobile-search"
              aria-label="Search products"
            >
              <Search size={21} />
            </Link>
            <Link to="/wishlist" className="icon-button" aria-label="Wishlist">
              <Heart size={21} />
            </Link>
            <Link
              to={viewer ? "/account" : "/login"}
              className="icon-button"
              aria-label="My account"
            >
              <UserRound size={21} />
            </Link>
            <Link
              to="/cart"
              className="bag-link"
              aria-label={`Shopping bag, ${cartCount} items`}
            >
              <ShoppingBag size={21} />
              <span>{cartCount}</span>
            </Link>
            <button
              className="icon-button mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {open && (
          <nav
            className="mobile-nav"
            aria-label="Mobile navigation"
            onClick={() => setOpen(false)}
          >
            <Link to="/shop">Shop all</Link>
            <Link to="/shop" search={{ audience: "Men" }}>
              Men
            </Link>
            <Link to="/shop" search={{ audience: "Women" }}>
              Women
            </Link>
            <Link to="/shop" search={{ category: "Accessories" }}>
              Accessories
            </Link>
            <Link to="/shop" search={{ sort: "new" }}>
              New arrivals
            </Link>
            <Link to="/wishlist">Wishlist</Link>
            <Link to="/account">My account & orders</Link>
            <Link to="/contact">Contact us</Link>
          </nav>
        )}
        {viewer && (
          <div className="session-bar">
            <span>Hi, {viewer.name.split(" ")[0]}</span>
            <div>
              {isStaff && <Link to="/staff">Store management</Link>}
              <button
                onClick={() => out.run()}
                disabled={!out.ready || out.pending || out.uncertain}
              >
                {out.pending ? "Signing out…" : "Sign out"}
              </button>
            </div>
            {out.error && <p role="alert">{out.error}</p>}
          </div>
        )}
      </header>
    </>
  );
}
export function Footer() {
  const { settings } = useLoaderData({ from: "__root__" });
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <Link to="/" className="footer-wordmark" aria-label="MAC Sport home">
            <img
              src={logo}
              alt="MAC Sport"
              width={150}
              height={120}
              loading="lazy"
            />
          </Link>
          <p>
            For the everyday athlete.
            <br />
            Performance that goes beyond the workout.
          </p>
          <a
            href="https://www.instagram.com/macsport.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="social-link"
          >
            <Camera size={18} /> @macsport.in
          </a>
        </div>
        <div>
          <h3>THE COLLECTION</h3>
          {["T-Shirts", "Trackpants", "Shorts", "Accessories"].map((c) => (
            <Link to="/shop" key={c} search={{ category: c }}>
              {c}
            </Link>
          ))}
          <Link to="/wishlist">Your wishlist</Link>
        </div>
        <div>
          <h3>HERE TO HELP</h3>
          <Link to="/account">My account & orders</Link>
          <Link to="/help">Shopping & size guide</Link>
          <Link to="/contact">Contact us</Link>
          <a href={`mailto:${settings.supportEmail}`}>
            {settings.supportEmail}
          </a>
          {settings.supportPhone && (
            <a href={`tel:${settings.supportPhone}`}>{settings.supportPhone}</a>
          )}
        </div>
        <div>
          <h3>THE DETAILS</h3>
          {[
            ["shipping", "Shipping & delivery"],
            ["returns", "Returns & refunds"],
            ["privacy", "Privacy policy"],
            ["terms", "Terms & conditions"],
          ].map(([page, label]) => (
            <Link key={page} to="/policies/$page" params={{ page }}>
              {label}
            </Link>
          ))}
          <Link to="/about">About MAC Sport</Link>
          <p>
            {settings.businessName}
            {settings.businessAddress && (
              <>
                <br />
                {settings.businessAddress}
              </>
            )}
          </p>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>
          © {new Date().getFullYear()} MAC Sport. All rights reserved.
        </span>
        <div>
          <span>INDIA / INR ₹</span>
          <span>
            PAYMENTS BY RAZORPAY <ShieldCheck size={14} />
          </span>
        </div>
      </div>
    </footer>
  );
}
export function Benefits() {
  const { settings } = useLoaderData({ from: "__root__" });
  return (
    <div className="benefits">
      <div>
        <Truck />
        <span>
          <strong>DELIVERED TO YOUR DOOR</strong>
          <small>Free on orders {money(settings.freeShippingAt)}+</small>
        </span>
      </div>
      <div>
        <Zap />
        <span>
          <strong>BUILT FOR MOVEMENT</strong>
          <small>Everyday performance essentials</small>
        </span>
      </div>
      <div>
        <RefreshCcw />
        <span>
          <strong>HERE TO HELP</strong>
          <small>Size, fit & order support</small>
        </span>
      </div>
      <div>
        <ShieldCheck />
        <span>
          <strong>SECURE PAYMENTS</strong>
          <small>UPI, cards & netbanking</small>
        </span>
      </div>
    </div>
  );
}
export function WishButton({ productId }: { productId: string }) {
  const { viewer, savedIds } = useLoaderData({ from: "__root__" });
  const saved = (savedIds as string[]).includes(productId);
  const action = useAction(toggleWishlist);
  if (!viewer)
    return (
      <Link
        to="/login"
        className="wish-button"
        aria-label="Sign in to save product"
      >
        <Heart size={19} />
      </Link>
    );
  return (
    <span className="wish-control">
      <button
        type="button"
        className={`wish-button ${saved ? "saved" : ""}`}
        aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
        aria-pressed={saved}
        disabled={!action.ready || action.pending || action.uncertain}
        onClick={() => action.run({ data: { productId, saved: !saved } })}
      >
        <Heart size={19} fill={saved ? "currentColor" : "none"} />
      </button>
      {action.error && (
        <span className="wish-error" role="alert">
          {action.error}
        </span>
      )}
    </span>
  );
}
export function ProductCard({ product: p }: { product: CatalogProduct }) {
  return (
    <article className="product-card">
      <WishButton productId={p.id} />
      <Link
        to="/product/$slug"
        params={{ slug: p.slug }}
        className="product-image"
      >
        <img src={p.image} alt={`${p.name} in ${p.color}`} loading="lazy" />
        {p.badge && (
          <span
            className={`product-badge ${p.badge === "BESTSELLER" ? "bestseller" : ""}`}
          >
            {p.badge}
          </span>
        )}
        <span className="quick-shop">
          View product <ArrowUpRight size={17} />
        </span>
      </Link>
      <div className="product-meta">
        <span>
          {[p.brand, p.audience, p.category].filter(Boolean).join(" · ")}
        </span>
        <span>
          {p.variants.some((v) => v.stock > 0)
            ? [
                ...new Set(
                  p.variants.filter((v) => v.stock > 0).map((v) => v.size),
                ),
              ].join(" · ")
            : "Sold out"}
        </span>
      </div>
      <Link
        to="/product/$slug"
        params={{ slug: p.slug }}
        className="product-name"
      >
        {p.name}
      </Link>
      <div className="product-prices">
        <strong>{money(p.price)}</strong>
        {p.comparePrice > p.price && (
          <>
            <del>{money(p.comparePrice)}</del>
            <span>{Math.round((1 - p.price / p.comparePrice) * 100)}% OFF</span>
          </>
        )}
      </div>
      <ProductQuickAdd product={p} />
    </article>
  );
}
export function Breadcrumb({ current }: { current: string }) {
  return (
    <div className="breadcrumb">
      <Link to="/">Home</Link>
      <ChevronRight size={12} />
      <Link to="/shop">Shop</Link>
      <ChevronRight size={12} />
      <span>{current}</span>
    </div>
  );
}
export function Alert({
  error,
  success,
}: {
  error?: string | null;
  success?: string | null;
}) {
  return (
    <>
      {error && (
        <p role="alert" className="error-box">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="success-box">
          <Check size={16} />
          {success}
        </p>
      )}
    </>
  );
}
export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty-state">
      <ShoppingBag size={42} strokeWidth={1} />
      <h2>{title}</h2>
      <p>{text}</p>
      <Link to="/shop" className="btn btn-blue">
        Explore the collection <ArrowUpRight size={16} />
      </Link>
    </div>
  );
}
