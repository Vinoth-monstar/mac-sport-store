import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  MoveHorizontal,
} from "lucide-react";
import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { money, type CatalogProduct } from "@/components/store";

const wrap = (value: number, length: number) =>
  ((value % length) + length) % length;

/** A catalogue-driven runway: images and shopping cards share one drag position. */
export function RunwayLookbook({ products }: { products: CatalogProduct[] }) {
  const apparel = products.filter(
    (product) => product.category !== "Accessories",
  );
  const looks = (apparel.length ? apparel : products).slice(0, 6);
  const [position, setPosition] = useState(0);
  const [drag, setDrag] = useState(0);
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    step: number;
    horizontal: boolean;
  } | null>(null);

  if (!looks.length) return null;
  const index = wrap(position, looks.length);
  const active = looks[index];
  const canMove = looks.length > 1;
  const slots = canMove
    ? Array.from({ length: looks.length + 3 }, (_, n) => position + n - 2)
    : [position];
  const move = (step: number) => {
    gesture.current = null;
    setDrag(0);
    setPosition((value) => value + step);
  };
  const endDrag = (event: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    const distance = (start.x - event.clientX) / start.step;
    gesture.current = null;
    setDrag(0);
    if (!cancelled && start.horizontal && Math.abs(distance) > 0.18) {
      setPosition((value) => value + Math.sign(distance));
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <section
      className="runway"
      id="lookbook"
      aria-labelledby="runway-title"
      aria-roledescription="carousel"
    >
      <div className="container runway-heading">
        <div>
          <div className="eyebrow">THE EVERYDAY ATHLETE / THE LOOKBOOK</div>
          <h2 id="runway-title">
            Everyday. <span>In motion.</span>
          </h2>
        </div>
        <Link to="/shop" className="text-link">
          Explore the collection <ArrowUpRight size={17} />
        </Link>
      </div>
      <div className="container runway-layout" data-dragging={drag !== 0}>
        <div className="runway-shop">
          <div className="runway-shop-label">
            <span /> IN THE ROTATION
          </div>
          <div className="runway-product-window">
            {slots.map((slot) => {
              const product = looks[wrap(slot, looks.length)];
              const selected = slot === position;
              return (
                <div
                  key={slot}
                  className="runway-product"
                  data-active={selected}
                  aria-hidden={!selected}
                  style={
                    { "--look-offset": slot - position - drag } as CSSProperties
                  }
                >
                  <img
                    src={product.image}
                    alt=""
                    loading="lazy"
                    draggable={false}
                  />
                  <div>
                    <span className="runway-category">
                      {product.category} / {product.audience}
                    </span>
                    <h3>{product.name}</h3>
                    <span className="runway-price">{money(product.price)}</span>
                    <Link
                      to="/product/$slug"
                      params={{ slug: product.slug }}
                      tabIndex={selected ? 0 : -1}
                      className="runway-product-link"
                    >
                      Shop this piece <ArrowUpRight size={15} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="runway-shop-note">
            Your next go-to.
            <br />
            One move away.
          </div>
        </div>
        <div className="runway-scene">
          <div className="runway-scene-caption" aria-hidden="true">
            <span>MAC SPORT</span>
            <p>
              FOR THE EARLY STARTS.
              <br />
              AND EVERYTHING AFTER.
            </p>
          </div>
          <div
            className="runway-stage"
            role="group"
            aria-label={
              canMove
                ? "Lookbook. Drag horizontally or use the left and right arrow keys to explore."
                : "Featured look"
            }
            tabIndex={canMove ? 0 : undefined}
            onKeyDown={(event) => {
              if (!canMove) return;
              if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                event.preventDefault();
                move(event.key === "ArrowRight" ? 1 : -1);
              } else if (event.key === "Home" || event.key === "End") {
                event.preventDefault();
                move((event.key === "Home" ? 0 : looks.length - 1) - index);
              }
            }}
            onPointerDown={(event) => {
              if (!canMove || !event.isPrimary || event.button !== 0) return;
              gesture.current = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                step: Math.max(150, event.currentTarget.clientWidth * 0.32),
                horizontal: false,
              };
            }}
            onPointerMove={(event) => {
              const start = gesture.current;
              if (!start || start.id !== event.pointerId) return;
              const dx = start.x - event.clientX;
              const dy = start.y - event.clientY;
              if (!start.horizontal) {
                if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
                  gesture.current = null;
                  return;
                }
                if (Math.abs(dx) < 8) return;
                start.horizontal = true;
                event.currentTarget.setPointerCapture(event.pointerId);
              }
              setDrag(Math.max(-1, Math.min(1, dx / start.step)));
            }}
            onPointerUp={(event) => endDrag(event)}
            onPointerCancel={(event) => endDrag(event, true)}
            onPointerLeave={() => {
              if (!gesture.current?.horizontal) gesture.current = null;
            }}
            onLostPointerCapture={() => {
              gesture.current = null;
              setDrag(0);
            }}
          >
            <div className="runway-floor" aria-hidden="true" />
            {slots.map((slot) => {
              const product = looks[wrap(slot, looks.length)];
              const offset = slot - position - drag;
              const depth = Math.max(0, offset);
              const left =
                offset < 0
                  ? 8 + offset * 48
                  : 8 + (31 * (1 - 0.62 ** depth)) / 0.38;
              const opacity =
                offset < 0
                  ? Math.max(0, 1 + offset)
                  : Math.max(0, Math.min(1, 4 - offset));
              return (
                <div
                  key={slot}
                  className="runway-look"
                  aria-hidden="true"
                  style={{
                    left: `${left}%`,
                    transform: `scale(${offset < 0 ? 1 - offset * 0.1 : 0.73 ** depth})`,
                    filter: `blur(${Math.min(6, depth * 1.7)}px)`,
                    opacity,
                    zIndex: 20 - Math.round(offset * 2),
                  }}
                >
                  <img
                    src={product.image}
                    alt=""
                    loading="lazy"
                    draggable={false}
                  />
                  <span>{product.category}</span>
                </div>
              );
            })}
          </div>
          <div className="runway-controls">
            <div className="runway-counter" aria-hidden="true">
              LOOK <strong>{String(index + 1).padStart(2, "0")}</strong>
              <span>/ {String(looks.length).padStart(2, "0")}</span>
            </div>
            {canMove && (
              <>
                <span className="runway-drag-hint">
                  <MoveHorizontal size={17} /> Drag to explore
                </span>
                <div className="runway-arrows">
                  <button
                    type="button"
                    onClick={() => move(-1)}
                    aria-label="Previous look"
                  >
                    <ArrowLeft size={20} />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(1)}
                    aria-label="Next look"
                  >
                    <ArrowRight size={20} />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="container runway-footer">
        <p
          className="runway-status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          Look {index + 1} of {looks.length} <span>— {active.name}</span>
        </p>
        {canMove && (
          <div className="runway-dots" role="group" aria-label="Choose a look">
            {looks.map((product, lookIndex) => (
              <button
                key={product.id}
                type="button"
                aria-label={`Show look ${lookIndex + 1}: ${product.name}`}
                aria-current={lookIndex === index ? "true" : undefined}
                onClick={() => move(lookIndex - index)}
              >
                <span />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
