import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  MoveUpRight,
  Plus,
} from "lucide-react";
import { Benefits, ProductCard } from "@/components/store";
import { getCatalog } from "@/server/catalog";
import { RunwayLookbook } from "@/components/runway-lookbook";
import {
  BrandTicker,
  useStorefrontMotion,
} from "@/components/storefront-motion";
export const Route = createFileRoute("/")({
  loader: () => getCatalog(),
  component: Home,
});
const hero =
  "https://files.monstarx.app/76bx2ro7p5/public/images/campaign-training.webp";
const editorial =
  "https://files.monstarx.app/76bx2ro7p5/public/images/training-editorial.webp";
function Home() {
  const products = Route.useLoaderData();
  const page = useRef<HTMLElement>(null);
  useStorefrontMotion(page);
  return (
    <main ref={page} className="motion-home">
      <section className="hero">
        <img
          src={hero}
          alt="Athletes in navy and cobalt performance wear preparing for a run"
          className="hero-photo"
          fetchPriority="high"
        />
        <div className="hero-shade" />
        <div className="hero-lines" aria-hidden="true" />
        <div className="container hero-content">
          <div className="eyebrow light">
            <span /> THE EVERYDAY ATHLETE COLLECTION
          </div>
          <h1 aria-label="More than a workout.">
            <span className="hero-line" aria-hidden="true">
              <span>MORE</span>
            </span>
            <span className="hero-line" aria-hidden="true">
              <span>THAN A</span>
            </span>
            <span className="hero-line hero-line-accent" aria-hidden="true">
              <span>WORKOUT.</span>
            </span>
          </h1>
          <p>
            Made for the grind. And everything after.
            <br />
            Performance sportswear that moves with you.
          </p>
          <Link to="/shop" className="btn btn-white">
            Find your everyday edge <ArrowUpRight size={19} />
          </Link>
          <div className="hero-foot">
            <span>ENGINEERED FOR MOVEMENT.</span>
            <span className="hero-foot-line" />
            <span>BUILT FOR YOU.</span>
          </div>
        </div>
        <div className="hero-side">MOVE WITH PURPOSE — MAC SPORT / 2026</div>
        <div className="hero-bottom">
          <span className="hero-index">
            MAC <span>/ SPORT</span>
          </span>
          <a href="#collections" aria-label="Discover collections">
            <ArrowDown size={17} />
          </a>
        </div>
        <div className="hero-stamp">
          <MoveUpRight size={23} />
          <span>
            NO LIMITS.
            <br />
            JUST YOU.
          </span>
        </div>
      </section>
      <BrandTicker />
      <div className="container">
        <Benefits />
      </div>
      <RunwayLookbook products={products} />
      <section className="container top-collections">
        <div className="eyebrow">ONE BRAND. EVERY WAY YOU MOVE.</div>
        <h2>TOP COLLECTIONS</h2>
        <div className="collection-rail">
          {[
            {
              label: "New arrivals",
              search: { sort: "new" },
              image: products.find((p) => p.badge === "NEW ARRIVAL")?.image,
            },
            {
              label: "Everyday tees",
              search: { category: "T-Shirts" },
              image: products.find((p) => p.category === "T-Shirts")?.image,
            },
            {
              label: "Training essentials",
              search: { category: "Shorts" },
              image: products.find((p) => p.category === "Shorts")?.image,
            },
            {
              label: "Move in comfort",
              search: { category: "Trackpants" },
              image: products.find((p) => p.category === "Trackpants")?.image,
            },
            {
              label: "For her",
              search: { audience: "Women" },
              image: products.find((p) => p.audience === "Women")?.image,
            },
            {
              label: "Finish your kit",
              search: { category: "Accessories" },
              image: products.find((p) => p.category === "Accessories")?.image,
            },
          ].map((c) => (
            <Link
              key={c.label}
              to="/shop"
              search={c.search}
              className="rail-card"
            >
              {c.image && <img src={c.image} alt={c.label} loading="lazy" />}
              <span>
                {c.label} <ArrowUpRight size={16} />
              </span>
            </Link>
          ))}
        </div>
      </section>
      <section className="section container" id="collections">
        <div className="section-heading">
          <div>
            <div className="eyebrow">YOUR SPORT. YOUR EVERYDAY.</div>
            <h2>
              Find your <span>flow.</span>
            </h2>
          </div>
          <Link to="/shop" className="text-link">
            Shop all collections <ArrowUpRight size={17} />
          </Link>
        </div>
        <div className="collection-grid">
          {[
            {
              category: "T-Shirts",
              name: "THE EVERYDAY TEE",
              tag: "Light on you. Big on performance.",
              image: products.find((p) => p.id === "p-tee")?.image,
            },
            {
              category: "Trackpants",
              name: "BUILT TO GO FURTHER",
              tag: "From the first mile to the last.",
              image: products.find((p) => p.id === "p-pants")?.image,
            },
            {
              category: "Shorts",
              name: "LESS WEIGHT. MORE GO.",
              tag: "Freedom in every stride.",
              image: products.find((p) => p.id === "p-shorts")?.image,
            },
          ].map((c, i) => (
            <Link
              to="/shop"
              search={{ category: c.category }}
              className="collection-card"
              key={c.category}
            >
              {c.image && (
                <img
                  src={c.image}
                  alt={`${c.category} performance collection`}
                  loading="lazy"
                />
              )}
              <span className="collection-number">0{i + 1} / COLLECTION</span>
              <div className="collection-label">
                <div>
                  <span>{c.name}</span>
                  <h3>{c.category}</h3>
                  <p>{c.tag}</p>
                </div>
                <span className="circle-arrow">
                  <ArrowUpRight size={22} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="bestsellers-section">
        <div className="container">
          <div className="section-heading">
            <div>
              <div className="eyebrow">PUT TO THE TEST. WORN ON REPEAT.</div>
              <h2>
                Your next <span>go-to.</span>
              </h2>
            </div>
            <Link to="/shop" className="text-link">
              Shop bestsellers <ArrowUpRight size={17} />
            </Link>
          </div>
          <div className="product-grid home-products">
            {products.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      </section>
      <section className="container offer-wrap">
        <div className="offer-banner">
          <div>
            <span className="eyebrow light">GOOD GEAR. GREAT VALUE.</span>
            <h2>
              GOOD GEAR.
              <br />
              <span>BETTER VALUE.</span>
            </h2>
          </div>
          <div className="offer-description">
            <p>
              Your next personal best starts here.
              <br />
              Explore the latest sale prices.
            </p>
            <span>No code. Just better prices.</span>
          </div>
          <Link to="/shop" search={{ sale: true }} className="btn btn-white">
            Shop the sale edit <ArrowUpRight size={19} />
          </Link>
          <Plus className="offer-plus" size={150} strokeWidth={0.5} />
        </div>
      </section>
      <section className="brand-story">
        <img
          src={editorial}
          alt="Focused athlete preparing for a training session in a navy performance tee"
          loading="lazy"
        />
        <div className="brand-story-shade" />
        <div className="container story-inner">
          <div className="story-content">
            <span className="eyebrow light">THE MAC SPORT MINDSET</span>
            <h2>
              NOT JUST
              <br />
              FOR THE GYM.
              <br />
              <span>FOR YOUR LIFE.</span>
            </h2>
            <p>
              Early starts. Long days. One more rep.
              <br />
              We make everyday performance wear for people who show up. Wherever
              life moves you.
            </p>
            <Link to="/shop" className="text-link light-link">
              Meet your everyday essentials <ArrowRight size={19} />
            </Link>
          </div>
        </div>
      </section>
      <section className="container final-cta">
        <span className="eyebrow">MAKE YOUR NEXT MOVE.</span>
        <h2>
          Good things come to
          <br />
          those who <em>move.</em>
        </h2>
        <Link to="/shop" className="btn btn-navy">
          Get moving <ArrowUpRight size={18} />
        </Link>
        <span className="cta-line">
          PERFORMANCE IS PERSONAL. MAKE IT YOURS.
        </span>
      </section>
    </main>
  );
}
