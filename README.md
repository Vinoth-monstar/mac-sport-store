# MAC Sport Store

A MonstarX-native Indian sportswear store. The storefront uses the supplied orange MAC Sport logo with white and charcoal, with collection-led shopping inspired by the reference supplied by the client.

## Features

- Responsive collection navigation, product search, audience/category/size/colour/price/stock filters, sorting and pagination.
- Product galleries, size and care information, per-size stock, quantity selection, saved wishlists and verified-purchase reviews with staff moderation.
- Better Auth accounts, password recovery, saved delivery details, persistent shopping bags and coupon codes.
- Server-priced checkout in INR, atomic stock reservations, duplicate submission protection and saved order recovery.
- Razorpay Standard Checkout, checkout signature verification, signed webhooks, captured-payment verification, safe recovery of uncertain order creation, and full-refund handling.
- Customer order history, status timeline, courier tracking, cancellation and return requests, support enquiries and printable order receipts.
- Administrator workspace at `/staff`: catalogue and image management, stock changes, order search, fulfilment, request handling, refunds, coupons, reviews, support and store settings.
- Store policy pages, contact and about pages. Policy wording and merchant details are editable in staff settings.

## Local development

Requires Node 22.13+ and Python 3 for database regression tests.

```bash
npm ci
cp .dev.vars.example .dev.vars
# Set a long random BETTER_AUTH_SECRET in .dev.vars.
npm run db:migrate:local
npm run dev
```

Open http://localhost:3000. Cloudflare's local D1 database is isolated from MonstarX data. No local fixture accounts are deployed.

```bash
npm run typecheck
npm test
npm run build
```

Tests cover migration upgrades, order snapshots, atomic inventory, duplicate fulfilment, cart cleanup, coupon limits, stale stock edits, payment signatures, amount/currency/ownership mismatches and ambiguous provider failures.

## MonstarX compatibility and sync

Existing project: https://monstarx.com/p/76bx2ro7p5

The app continues to use `getDb()` and the existing Drizzle/D1 schema, Better Auth accounts, MonstarX email and MonstarX object storage. It does not introduce a second database or account system. The managed files listed in `MONSTARX.md` remain unchanged; the new Razorpay adapter is app-owned.

For a MonstarX-built app the upload accepts app-owned `src/`, `migrations/`, public text assets and this README. MonstarX supplies its managed configuration and helpers. All new application code uses packages already included by MonstarX. Local test/format packages are development dependencies only.

1. Read the current project revision and download its source before changing it locally.
2. Merge any changes made in MonstarX. Never force an upload over a changed revision.
3. Use `prepare_upload` for staging project `9teh5lx627` with the revision you read, then run its upload command from this directory. The live project ID is `76bx2ro7p5`.
4. Apply the new SQL migrations to the **existing project database**, in order, through MonstarX's database workflow. A source push does not apply SQL migrations. Do not run the seed migrations again on an already migrated database. Apply only pending migrations from the current project history. The Phase 1 additions are `0007_phase1_catalog_reporting.sql`, `0008_phase1_guest_checkout_cod.sql` and `0009_phase1_catalog_csv.sql`.
5. Verify the preview, database schema, sign-in and cart before publishing. Syncing the preview does not publish the app.

Migration 0005 preserves existing accounts and orders, repairs duplicate order snapshots, fixes cart cleanup and adds commerce tables. Existing Stripe orders retain `payment_provider='stripe'` and their saved IDs; they can still be reconciled. New checkouts use Razorpay. Do not remove old Stripe secrets while old payments remain unresolved.

The hosted migration tool applied the commerce and review upgrades as `0005` and `0006`. These are the canonical files; their SQL is byte-for-byte identical to the former source-only `0003` and `0004`. The duplicate source files were removed, preserving the SQL in the canonical files and MonstarX version history. The local development database had already executed the former names, so its migration-name records were reconciled to `0005`/`0006` after source and schema equivalence checks, without executing the SQL again or changing application records. Existing development databases with the former names need that same verified metadata adoption before running migrations.

After syncing, verify actual HTTP responses and the guest-cart flow on the hosted preview. MonstarX’s preview-ready status only confirms the dev server is running.

## Razorpay activation

Live payments are disabled by default while merchant approval is pending. Put credentials in **MonstarX Backend → Secrets**, never in source code or public environment variables:

- `RAZORPAY_MODE`: `test` or `live` (must match the key prefix).
- `RAZORPAY_KEY_ID`: the corresponding Razorpay public key ID.
- `RAZORPAY_KEY_SECRET`: the corresponding server secret.
- `RAZORPAY_WEBHOOK_SECRET`: a separate webhook secret.

Configure the public endpoint `/api/razorpay/webhook` for `payment.captured`, `order.paid` and `refund.processed`. Configure automatic capture in Razorpay. Authorised-but-uncaptured payments are not treated as paid. Before live checkout, confirm all four store policies, add the correct merchant details and enable checkout in staff settings. Live mode also requires the webhook secret.

The browser never receives API secrets. A successful callback alone does not fulfil an order: the server verifies the signature against the saved provider order, then verifies the payment's order ID, amount, currency and captured status. Signed webhooks use the raw request body and guarded database transitions.

Razorpay order creation is claimed once in the database. A timeout keeps the attempt unresolved; recovery searches the provider using the original receipt and attaches the existing order. It never blindly creates another provider order. Unstarted reservations can be cancelled or expire after 30 minutes when the store is visited. Reservations with a potentially active payment are retained for reconciliation. No background expiry service is required.

Refunds require administrator access and an explicit confirmation in the store workspace. Unknown refunds can be reconciled with **Check original refund**; they are not automatically retried. Refunds do not automatically restock goods: an administrator inspects returned inventory and records the new stock separately.

## Merchant details to confirm

The client supplied the Kumbakonam business address. The temporary number `122323232323` is retained only as a **draft GSTIN** in staff settings; it is not a valid 15-character GSTIN and is not printed on receipts. Enter the registered GSTIN in the confirmed field when available.

Shipping currently follows the original project configuration: ₹69 below ₹999 and free from ₹999. These amounts, delivery estimates and return windows are editable. Full shipping, returns, privacy and purchase policy wording requires client confirmation; live checkout remains disabled until that is done. Product content and opening stock should also be confirmed by the client before launch.

Grant the initial administrator through **MonstarX Backend → Accounts** by assigning the existing account the `admin` role. There is no public administrator signup or hard-coded staff password. Image uploads use MonstarX storage and allow only JPEG, PNG and WebP files up to 5 MB.

## Standalone Cloudflare hosting

The existing Wrangler configuration can still deploy the app to Cloudflare Workers with a D1 `DB` binding. Apply migrations with Wrangler, set Better Auth/Razorpay secrets, and configure MonstarX email/storage proxy values or replace those app services with your own providers. See `MONSTARX.md` for the managed service contracts.

## Search and AI discovery

SEO/GEO is configured in the MonstarX project's owner settings and synchronized to `src/seo.config.ts`. Do not hand-edit that generated file or the managed metadata/crawl helpers. The root uses the managed `seoHead` with resolved product paths so the owner's per-product descriptions and sharing metadata apply. Public home, shop, product, about, contact and help pages are discoverable; customer, cart, checkout, authentication, staff and unfinished policy pages are excluded.

The actual logo supplies the favicon, Apple touch icon, install icons and 1200×630 social sharing card. `branding/generate.mjs` generates the PNG/ICO files and `src/lib/brand-assets.server.ts`. The app-owned `/brand/$asset`, `/favicon.ico` and `/site.webmanifest` endpoints serve real bytes with correct MIME types. These assets remain server-only and work with MonstarX's text-only source sync; `branding/` itself is excluded from source uploads. Regeneration uses the installed Sharp package without adding a runtime dependency.

MonstarX owns `/robots.txt`, `/sitemap.xml`, `/llms.txt`, canonical URLs, Open Graph/Twitter metadata and Store/WebSite/FAQ structured data. Product URLs are listed in sitemap extras and have individual owner metadata; update these settings when the catalog changes. Preview intentionally stays `noindex`; owner settings reach the live domain after republishing. Verification tokens for Google Search Console/Bing must come from the actual property owner. Product/Offer rich-result schema is not provided by the current managed helper and should be added through platform support rather than a competing metadata implementation.

## Phase 1 operations

- In **Staff → Products**, edit the brand and sellable size/colour SKUs. To load a new catalogue, download the CSV template, validate the file, and import. Imported products are inactive until reviewed. The import checks unique slugs and SKUs and rolls back the whole batch if an insert fails.
- **Staff → Sales and inventory reports** provides date and dimension filters, net merchandise sales, order and returns counts, month-to-date comparison, current inventory and manual stock adjustments. Excel contains four sheets; CSV exports the chosen section. Reports use India time and actual payment/refund dates. Existing orders keep their original stock and payment linkage. Dimensions that were never saved remain unrecorded.
- Guests can check out and reopen an order from the same browser. Staff can enable cash on delivery only with approved policies and an explicit PIN-code list in store settings. Mark COD cash collected only after courier reconciliation. A pre-dispatch cancellation releases stock and the coupon reservation. Razorpay credentials and client-approved COD availability are separate launch checks.
- In **Staff → Orders**, mark a COD return received before recording its full offline refund. Enter the date the customer was refunded and the transfer or cash voucher reference. The refund flows to the customer order and MI reports. Inspect and restock returned items separately.
- Phase 1 uses the existing MonstarX hosting. Apply pending SQL in each target project and verify the schema. Verify changes on staging before publishing to the live project.
