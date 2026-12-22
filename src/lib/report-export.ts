import type { StoreReport } from "./mi-report";
import { reportDimensions } from "./mi-report";

type Cell = string | number;
type Sheet = { name: string; rows: Cell[][] };

export function reportSheets(report: StoreReport): Sheet[] {
  const { input, summary, comparison } = report;
  const money = (amount: number) => amount / 100;
  const metrics = [
    "Orders placed",
    "Paid orders",
    "Return requests",
    "Units sold",
    "Gross INR",
    "Discount INR",
    "Refund INR",
    "Net INR",
  ];
  const totals = (row: typeof summary): Cell[] => [
    row.orders,
    row.paidOrders,
    row.returns,
    row.units,
    money(row.gross),
    money(row.discounts),
    money(row.refunds),
    money(row.net),
  ];
  return [
    {
      name: "Summary",
      rows: [
        ["MAC SPORT management report"],
        ["Start (IST)", input.from],
        ["End (IST)", input.to],
        ...Object.entries(input.filters)
          .filter(([, value]) => value)
          .map(([key, value]) => [
            reportDimensions[key as keyof typeof reportDimensions],
            value,
          ]),
        [
          "Average paid order merchandise INR",
          summary.paidOrders
            ? money(summary.gross - summary.discounts) / summary.paidOrders
            : 0,
        ],
        [
          "Month-to-date net INR",
          money(comparison.currentNet),
          comparison.current.from,
          comparison.current.to,
        ],
        [
          "Previous month matched net INR",
          money(comparison.previousNet),
          comparison.previous.from,
          comparison.previous.to,
        ],
        metrics,
        totals(summary),
      ],
    },
    {
      name: "Sales breakdown",
      rows: [
        [reportDimensions[input.groupBy], ...metrics],
        ...report.groups.map((row) => [row.name, ...totals(row)]),
      ],
    },
    {
      name: "Sales trend",
      rows: [
        [
          "Period",
          "Units sold",
          "Gross INR",
          "Discount INR",
          "Refund INR",
          "Net INR",
        ],
        ...report.trend.map((row) => [
          row.date,
          row.units,
          money(row.gross),
          money(row.discounts),
          money(row.refunds),
          money(row.net),
        ]),
      ],
    },
    {
      name: "Inventory",
      rows: [
        [
          "SKU",
          "Product",
          "Brand",
          "Category",
          "Size",
          "Colour",
          "Available stock now",
          "Units sold in period",
          "Net manual adjustments",
        ],
        ...report.inventory.map((row) => [
          row.sku,
          row.product,
          row.brand,
          row.category,
          row.size,
          row.color,
          row.stock,
          row.sold,
          row.adjustments,
        ]),
      ],
    },
  ];
}

export function sheetCsv(rows: Cell[][]) {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((value) => {
            if (typeof value === "number") return String(value);
            // Prevent spreadsheet formula execution in free-text catalogue fields.
            const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(value)
              ? `'${value}`
              : value;
            return `"${safe.replaceAll('"', '""')}"`;
          })
          .join(","),
      )
      .join("\r\n")
  );
}

const encoder = new TextEncoder();
const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const office =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const spreadsheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const relationships =
  "http://schemas.openxmlformats.org/package/2006/relationships";
const xml = (value: string) =>
  value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  let value = i;
  for (let bit = 0; bit < 8; bit++)
    value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});

// OOXML workbooks are ZIP archives. Stored entries keep the download compatible
// with the MonstarX build without adding a spreadsheet runtime package.
function zip(files: Record<string, string>) {
  const bodies: ArrayBuffer[] = [];
  const directory: ArrayBuffer[] = [];
  let offset = 0;
  for (const [name, value] of Object.entries(files)) {
    const path = encoder.encode(name);
    const bytes = encoder.encode(value);
    let calculated = 0xffffffff;
    for (const byte of bytes)
      calculated = (calculated >>> 8) ^ crcTable[(calculated ^ byte) & 0xff];
    const crc = (calculated ^ 0xffffffff) >>> 0;
    const local = new Uint8Array(30 + path.length);
    const l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true);
    l.setUint16(12, 33, true);
    l.setUint32(14, crc, true);
    l.setUint32(18, bytes.length, true);
    l.setUint32(22, bytes.length, true);
    l.setUint16(26, path.length, true);
    local.set(path, 30);
    bodies.push(local.buffer, bytes.buffer);
    const record = new Uint8Array(46 + path.length);
    const d = new DataView(record.buffer);
    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true);
    d.setUint16(6, 20, true);
    d.setUint16(14, 33, true);
    d.setUint32(16, crc, true);
    d.setUint32(20, bytes.length, true);
    d.setUint32(24, bytes.length, true);
    d.setUint16(28, path.length, true);
    d.setUint32(42, offset, true);
    record.set(path, 46);
    directory.push(record.buffer);
    offset += local.byteLength + bytes.byteLength;
  }
  const final = new ArrayBuffer(22);
  const end = new DataView(final);
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, directory.length, true);
  end.setUint16(10, directory.length, true);
  end.setUint32(
    12,
    directory.reduce((total, entry) => total + entry.byteLength, 0),
    true,
  );
  end.setUint32(16, offset, true);
  return new Blob([...bodies, ...directory, final], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

export function reportWorkbook(sheets: Sheet[]) {
  const files: Record<string, string> = {
    "[Content_Types].xml": `${xmlHeader}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${xmlHeader}<Relationships xmlns="${relationships}"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${xmlHeader}<workbook xmlns="${spreadsheet}" xmlns:r="${office}"><sheets>${sheets.map(({ name }, i) => `<sheet name="${xml(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${xmlHeader}<Relationships xmlns="${relationships}">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${office}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`,
  };
  for (const [index, { rows }] of sheets.entries()) {
    const content = rows
      .map(
        (row, ri) =>
          `<row r="${ri + 1}">${row
            .map((value, ci) => {
              const ref = `${String.fromCharCode(65 + ci)}${ri + 1}`;
              return typeof value === "number"
                ? `<c r="${ref}"><v>${value}</v></c>`
                : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
            })
            .join("")}</row>`,
      )
      .join("");
    files[`xl/worksheets/sheet${index + 1}.xml`] =
      `${xmlHeader}<worksheet xmlns="${spreadsheet}"><sheetData>${content}</sheetData></worksheet>`;
  }
  return zip(files);
}
