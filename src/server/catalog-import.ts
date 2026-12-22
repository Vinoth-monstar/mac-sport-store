import { createServerFn } from "@tanstack/react-start";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { products, variants } from "@/db/schema";
import { maxCatalogueFile, parseCatalogueCsv } from "@/lib/catalog-csv";
import { getDb } from "@/lib/db";
import { requireStaff } from "@/lib/staff.server";

export const importCatalogue = createServerFn({ method: "POST" })
  .validator((value) =>
    z
      .object({
        content: z.string().min(1).max(maxCatalogueFile),
        commit: z.boolean(),
      })
      .parse(value),
  )
  .handler(async ({ data }) => {
    await requireStaff();
    let records;
    try {
      records = parseCatalogueCsv(data.content);
    } catch (error) {
      return {
        error:
          error instanceof Error ? error.message : "The CSV could not be read.",
      };
    }
    const db = await getDb();
    const requestedSkus = records.flatMap((row) =>
      row.variants.map((variant) => variant.sku.toLowerCase()),
    );
    const [usedSlugs, usedSkus] = await Promise.all([
      db
        .select({ slug: products.slug })
        .from(products)
        .where(
          sql`${products.slug} in (select value from json_each(${JSON.stringify(records.map((row) => row.slug))}))`,
        )
        .limit(5),
      db
        .select({ sku: variants.sku })
        .from(variants)
        .where(
          sql`lower(${variants.sku}) in (select value from json_each(${JSON.stringify(requestedSkus)}))`,
        )
        .limit(5),
    ]);
    if (usedSlugs.length)
      return {
        error: `Products already exist for ${usedSlugs.map(({ slug }) => slug).join(", ")}. Edit existing products in the catalogue.`,
      };
    if (usedSkus.length)
      return {
        error: `These SKUs already exist: ${usedSkus.map(({ sku }) => sku).join(", ")}.`,
      };
    if (data.commit) {
      const payload = records.map((product) => ({
        ...product,
        id: crypto.randomUUID(),
        variants: product.variants.map((v) => ({
          ...v,
          id: crypto.randomUUID(),
        })),
      }));
      try {
        await db.run(
          sql`insert into catalog_csv_import(payload) values (${JSON.stringify(payload)})`,
        );
      } catch {
        return {
          error:
            "The catalogue changed during import. No products were added. Validate the file again.",
        };
      }
    }
    return {
      products: records.map(({ name, brand, variants }) => ({
        name,
        brand,
        variants: variants.length,
      })),
      variantCount: requestedSkus.length,
      imported: data.commit,
    };
  });
