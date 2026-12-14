import type { ReactNode } from "react";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import { seoConfig, seoHead } from "@/lib/monstarx/seo";
import { Header, Footer } from "@/components/store";
import { getStoreContext } from "@/server/storefront-context";
import { getPublicStore } from "@/server/public-store";

import appCss from "../styles.css?url";

export const Route = createRootRoute({
  // Titles, descriptions, social cards and structured data for every page come from the SEO/GEO tab
  // (src/seo.config.ts). A page that wants its own title sets head() in its own route file.
  head: (ctx) => {
    // Resolve parameter routes before consulting owner settings so individual
    // product URLs can have their own description and sharing card.
    const leaf = ctx.matches.at(-1);
    const seo = seoHead({
      ...ctx,
      matches: leaf ? [{ ...leaf, fullPath: leaf.pathname }] : ctx.matches,
    });
    return {
      ...seo,
      links: [
        ...seo.links,
        { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
        { rel: "icon", type: "image/png", sizes: "32x32", href: "/brand/mac-sport-icon-32.png" },
        { rel: "apple-touch-icon", sizes: "180x180", href: "/brand/mac-sport-icon-180.png" },
        { rel: "manifest", href: "/site.webmanifest" },
        { rel: "stylesheet", href: appCss },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;650;700;750;800&family=Inter:wght@400;450;500;550;600;650;700;750;800&display=swap",
        },
      ],
    };
  },
  loader: async () => ({
    ...(await getStoreContext()),
    settings: await getPublicStore(),
  }),
  pendingComponent: () => (
    <div className="loading-view">Getting your next move ready…</div>
  ),
  errorComponent: () => (
    <main className="container page">
      <h1 className="page-title">Let’s take a breather.</h1>
      <p className="page-intro">
        We couldn’t load the store. Please check your connection and try again.
      </p>
      <a href="/" className="btn btn-blue">
        Return to the store
      </a>
    </main>
  ),
  shellComponent: RootDocument,
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang={seoConfig.locale || "en"}>
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen bg-white text-neutral-900 antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootLayout() {
  const context = Route.useLoaderData();
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <Header {...context} />
      <div id="main-content">
        <Outlet />
      </div>
      <Footer />
    </>
  );
}

function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center p-8 text-center">
      <div>
        <h1 className="text-3xl font-semibold">Page not found</h1>
        <p className="mt-2 text-neutral-500">
          The page you are looking for does not exist.
        </p>
      </div>
    </main>
  );
}
