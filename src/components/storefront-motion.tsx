import { useEffect, useState, type RefObject } from "react";

/** Progressive enhancement: server-rendered content stays visible without JS. */
export function useStorefrontMotion(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const page = root.current;
    if (!page) return;

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const targets = Array.from(
      page.querySelectorAll<HTMLElement>(
        ".benefits, .top-collections > .eyebrow, .top-collections > h2, " +
          ".rail-card, .section-heading, .collection-card, .home-products > .product-card, " +
          ".offer-banner, .story-content, .final-cta > .eyebrow, .final-cta > h2, .final-cta > .btn",
      ),
    );
    let observer: IntersectionObserver | undefined;
    let frame = 0;

    const showAll = () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
      for (const target of targets) {
        delete target.dataset.motionState;
        target.style.removeProperty("--reveal-delay");
      }
    };

    const configure = () => {
      showAll();
      page.dataset.motion = preference.matches ? "reduced" : "ready";
      if (preference.matches || typeof IntersectionObserver === "undefined")
        return;

      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            (entry.target as HTMLElement).dataset.motionState = "visible";
            observer?.unobserve(entry.target);
          }
        },
        { threshold: 0.08, rootMargin: "0px 0px -28px 0px" },
      );

      for (const target of targets) {
        // Never hide content the visitor can already see, including a restored scroll position.
        const bounds = target.getBoundingClientRect();
        if (bounds.top < window.innerHeight && bounds.bottom > 0) continue;
        const siblings = target.parentElement?.children;
        const index = siblings ? Array.from(siblings).indexOf(target) : 0;
        target.style.setProperty(
          "--reveal-delay",
          `${Math.min(index, 3) * 75}ms`,
        );
        target.dataset.motionState = "pending";
      }
      frame = requestAnimationFrame(() => {
        targets.forEach((target) => {
          if (target.dataset.motionState === "pending")
            observer?.observe(target);
        });
      });
    };

    configure();
    preference.addEventListener("change", configure);
    return () => {
      showAll();
      preference.removeEventListener("change", configure);
      delete page.dataset.motion;
    };
  }, [root]);
}

const phrases = ["MOVE WITH PURPOSE", "BUILT FOR YOUR EVERYDAY", "MAC SPORT"];

export function BrandTicker() {
  const [paused, setPaused] = useState(false);

  return (
    <section
      className="brand-ticker"
      data-paused={paused}
      aria-label="MAC Sport: move with purpose, built for your everyday"
    >
      <div className="brand-ticker-window" aria-hidden="true">
        <div className="brand-ticker-track">
          {[0, 1].map((copy) => (
            <div className="brand-ticker-group" key={copy}>
              {phrases.map((phrase) => (
                <span key={phrase}>
                  {phrase}
                  <span className="ticker-star">✳</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <button
        type="button"
        className="ticker-toggle"
        aria-label={paused ? "Resume moving text" : "Pause moving text"}
        onClick={() => setPaused((value) => !value)}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
        >
          {paused ? (
            <path d="M5 3l8 5-8 5z" />
          ) : (
            <path d="M4 3h3v10H4zm5 0h3v10H9z" />
          )}
        </svg>
      </button>
    </section>
  );
}
