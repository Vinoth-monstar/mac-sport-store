import { createFileRoute, redirect } from "@tanstack/react-router";
import { getSessionUser } from "@/lib/session";
import { getCatalog } from "@/server/catalog";
import { getWishlist } from "@/server/store";
import { Breadcrumb, Empty, ProductCard } from "@/components/store";
export const Route = createFileRoute("/wishlist")({
  beforeLoad: async () => {
    if (!(await getSessionUser()))
      throw redirect({ to: "/login", search: { next: "wishlist" } });
  },
  loader: async () => {
    const [catalog, saved] = await Promise.all([getCatalog(), getWishlist()]);
    return catalog.filter((p) => saved.some((s) => s.product.id === p.id));
  },
  component: Wishlist,
});
function Wishlist() {
  const items = Route.useLoaderData();
  return (
    <main className="container page">
      <Breadcrumb current="Wishlist" />
      <div className="eyebrow">KEEP YOUR NEXT MOVE CLOSE</div>
      <h1 className="page-title">Your favourites.</h1>
      <p className="page-intro">Good gear is worth coming back to.</p>
      {items.length ? (
        <div className="product-grid home-products">
          {items.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <Empty
          title="Make room for your favourites."
          text="Tap the heart on any product to save it here."
        />
      )}
    </main>
  );
}
