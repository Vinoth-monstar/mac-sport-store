import { useState } from "react";
import { catalogueColumns, maxCatalogueFile } from "@/lib/catalog-csv";
import { useAction } from "@/lib/actions";
import { importCatalogue } from "@/server/catalog-import";
import { Alert } from "./store";

type Preview = {
  products: { name: string; brand: string; variants: number }[];
  variantCount: number;
  imported: boolean;
};

export function CatalogueImport({ onClose }: { onClose: () => void }) {
  const [content, setContent] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [fileError, setFileError] = useState("");
  const [reading, setReading] = useState(false);
  const validate = useAction(importCatalogue, {
    refresh: false,
    onSuccess: (result) => {
      if (result.products) setPreview(result);
    },
  });
  const save = useAction(importCatalogue, {
    onSuccess: (result) => {
      if (result.products) setPreview(result);
    },
  });
  return (
    <section className="panel staff-editor">
      <div className="staff-section-head">
        <h2>Import catalogue</h2>
        <button className="btn btn-outline" type="button" onClick={onClose}>
          Close import
        </button>
      </div>
      <p className="tax-note">
        Use one row per size and colour. Repeat the product details for every
        row with the same slug. Imported products are saved as inactive for
        review.
      </p>
      <a
        className="prose-link"
        download="mac-sport-catalogue-template.csv"
        href={`data:text/csv;charset=UTF-8,${encodeURIComponent(catalogueColumns.join(",") + "\r\n")}`}
      >
        Download CSV template
      </a>
      <label className="form-field mt-4">
        Catalogue CSV
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={
            reading || validate.pending || save.pending || save.uncertain
          }
          onChange={async (event) => {
            const file = event.target.files?.[0];
            setPreview(null);
            setContent("");
            setFileError("");
            if (!file) return;
            if (file.size > maxCatalogueFile) {
              setFileError("Choose a CSV under 120 KB.");
              return;
            }
            setReading(true);
            try {
              setContent(await file.text());
            } catch {
              setFileError("Could not open this CSV.");
            } finally {
              setReading(false);
            }
          }}
        />
      </label>
      <div className="report-actions mt-4">
        <button
          type="button"
          className="btn btn-outline"
          disabled={
            !content ||
            !validate.ready ||
            validate.pending ||
            save.pending ||
            save.uncertain ||
            preview?.imported
          }
          onClick={() => {
            setPreview(null);
            validate.run({ data: { content, commit: false } });
          }}
        >
          {validate.pending ? "Validating…" : "Validate CSV"}
        </button>
        <button
          type="button"
          className="btn btn-blue"
          disabled={
            !preview ||
            preview.imported ||
            !save.ready ||
            save.pending ||
            save.uncertain ||
            validate.pending
          }
          onClick={() => save.run({ data: { content, commit: true } })}
        >
          {save.pending ? "Importing…" : "Import as inactive"}
        </button>
      </div>
      <Alert
        error={
          fileError ||
          (save.uncertain
            ? "Check the catalogue before importing again. The data may have been saved."
            : save.error || validate.error)
        }
      />
      {preview && (
        <>
          <p role="status" className="mt-4">
            {preview.imported ? "Imported" : "Validated"}{" "}
            {preview.products.length} products and {preview.variantCount}{" "}
            variants.
          </p>
          <ul>
            {preview.products.map((product, index) => (
              <li key={index}>
                {product.brand} · {product.name} · {product.variants} variants
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
