import { z } from "zod";
import { categories, sizes } from "./store-input";

export const catalogueColumns = [
  "slug",
  "name",
  "brand",
  "category",
  "audience",
  "description",
  "price_inr",
  "mrp_inr",
  "image_url",
  "size",
  "colour",
  "sku",
  "stock",
] as const;
export const maxCatalogueFile = 120_000;

function parseRows(input: string) {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  let closed = false;
  const finishCell = () => {
    row.push(value.trim());
    value = "";
    closed = false;
  };
  const finishRow = () => {
    finishCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') value += char;
      else if (text[index + 1] === '"') {
        value += '"';
        index++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (char === ",") finishCell();
    else if (char === "\n") finishRow();
    else if (closed) {
      if (char !== " " && char !== "\t")
        throw new Error(
          "A quoted cell must be followed by a comma or a new line.",
        );
    } else if (char === '"') {
      if (value.length)
        throw new Error(
          "Quote the whole cell when its value contains quotes or commas.",
        );
      quoted = true;
    } else value += char;
  }
  if (quoted) throw new Error("A quoted CSV value was not closed.");
  finishRow();
  return rows;
}

const rupees = z
  .string()
  .regex(/^\d{1,7}(?:\.\d{1,2})?$/)
  .transform((value) => {
    const [whole, fraction = ""] = value.split(".");
    return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  });
const csvRow = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(120),
  name: z.string().min(3).max(120),
  brand: z.string().min(1).max(80),
  category: z.enum(categories),
  audience: z.enum(["Men", "Women", "Unisex", "Kids"]),
  description: z.string().min(20).max(5000),
  price_inr: rupees.pipe(z.number().min(100).max(100000000)),
  mrp_inr: rupees.pipe(z.number().max(100000000)),
  image_url: z
    .url()
    .max(2000)
    .refine((v) => v.startsWith("https://")),
  size: z.enum(sizes),
  colour: z.string().min(1).max(80),
  sku: z
    .string()
    .min(1)
    .max(150)
    .regex(/^[A-Za-z0-9:_./-]+$/),
  stock: z
    .string()
    .regex(/^\d{1,6}$/)
    .transform(Number)
    .pipe(z.number().max(100000)),
});

type UploadProduct = {
  slug: string;
  name: string;
  brand: string;
  category: string;
  audience: string;
  description: string;
  price: number;
  comparePrice: number;
  image: string;
  color: string;
  variants: { size: string; color: string; sku: string; stock: number }[];
};

export function parseCatalogueCsv(content: string): UploadProduct[] {
  const [header, ...rows] = parseRows(content);
  if (
    !header ||
    header.length !== catalogueColumns.length ||
    catalogueColumns.some((column, i) => header[i] !== column)
  )
    throw new Error(
      "Use the download template with all required columns in order.",
    );
  if (!rows.length || rows.length > 250)
    throw new Error("Import between 1 and 250 variant rows per file.");
  const products = new Map<string, UploadProduct>();
  const skus = new Set<string>();
  for (const [index, cells] of rows.entries()) {
    const label = `Record ${index + 1}`;
    if (cells.length !== catalogueColumns.length)
      throw new Error(`${label} has the wrong number of columns.`);
    const parsed = csvRow.safeParse(
      Object.fromEntries(catalogueColumns.map((key, i) => [key, cells[i]])),
    );
    if (!parsed.success)
      throw new Error(
        `${label} has an invalid ${String(parsed.error.issues[0]?.path[0] ?? "value")}.`,
      );
    const {
      slug,
      name,
      brand,
      category,
      audience,
      description,
      price_inr: price,
      mrp_inr: comparePrice,
      image_url: image,
      size,
      colour: color,
      sku,
      stock,
    } = parsed.data;
    if (comparePrice && comparePrice < price)
      throw new Error(`${label} has an MRP below its selling price.`);
    if (skus.has(sku.toLowerCase()))
      throw new Error(`${label} repeats SKU ${sku}.`);
    skus.add(sku.toLowerCase());
    const product = {
      slug,
      name,
      brand,
      category,
      audience,
      description,
      price,
      comparePrice,
      image,
    };
    const existing = products.get(slug);
    if (existing) {
      if (
        Object.entries(product).some(
          ([key, value]) => existing[key as keyof typeof product] !== value,
        )
      )
        throw new Error(
          `${label} disagrees with the earlier product details for ${slug}.`,
        );
      if (
        existing.variants.some(
          (v) =>
            v.size === size && v.color.toLowerCase() === color.toLowerCase(),
        )
      )
        throw new Error(`${label} repeats the size and colour for ${slug}.`);
      if (existing.variants.length >= 60)
        throw new Error(`${slug} can have up to 60 variants.`);
      existing.variants.push({ size, color, sku, stock });
    } else
      products.set(slug, {
        ...product,
        color,
        variants: [{ size, color, sku, stock }],
      });
  }
  return [...products.values()];
}
