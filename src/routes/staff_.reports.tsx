import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Alert, money } from "@/components/store";
import { useAction } from "@/lib/actions";
import {
  defaultReport,
  indiaDay,
  reportDimensions,
  type ReportDimension,
  type ReportInput,
  type StoreReport,
} from "@/lib/mi-report";
import { reportSheets, reportWorkbook, sheetCsv } from "@/lib/report-export";
import { getSessionUser } from "@/lib/session";
import { getMiReport } from "@/server/reporting";
import "../reporting.css";

export const Route = createFileRoute("/staff_/reports")({
  beforeLoad: async () => {
    if (!(await getSessionUser())) throw redirect({ to: "/login" });
  },
  headers: () => ({ "Cache-Control": "private, no-store" }),
  loader: () => getMiReport({ data: defaultReport() }),
  component: Reports,
  errorComponent: () => (
    <main className="container page">
      <h1 className="page-title">Report unavailable</h1>
      <p className="page-intro">
        Sign in as a store administrator and try again.
      </p>
      <Link className="btn btn-blue" to="/staff">
        Staff workspace
      </Link>
    </main>
  ),
});

const dimensions = Object.keys(reportDimensions) as ReportDimension[];
const display = (value: string) =>
  ({ cod: "Cash on delivery", upi: "UPI", netbanking: "Net banking" })[value] ??
  value.replaceAll("_", " ");

function Reports() {
  const initial = Route.useLoaderData();
  const [report, setReport] = useState(initial);
  const [request, setRequest] = useState<ReportInput>(initial.input);
  const [csvSheet, setCsvSheet] = useState(1);
  const load = useAction(getMiReport, { refresh: false, onSuccess: setReport });
  const { summary, comparison } = report;
  const filename = `mac-sport-${report.input.from}-${report.input.to}`;

  function preset(period: "today" | "week" | "month") {
    const today = indiaDay();
    const start = new Date(`${today}T00:00:00Z`);
    if (period === "week")
      start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
    if (period === "month") start.setUTCDate(1);
    setRequest((prior) => ({
      ...prior,
      from: start.toISOString().slice(0, 10),
      to: today,
      interval: period === "today" ? "day" : period,
    }));
  }
  function download(asExcel: boolean) {
    const sheets = reportSheets(report);
    const blob = asExcel
      ? reportWorkbook(sheets)
      : new Blob([sheetCsv(sheets[csvSheet].rows)], {
          type: "text/csv;charset=UTF-8",
        });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = asExcel
      ? `${filename}.xlsx`
      : `${filename}-${sheets[csvSheet].name.toLowerCase().replaceAll(" ", "-")}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <main className="container page reporting-page">
      <Link to="/staff" className="prose-link">
        ← Staff workspace
      </Link>
      <h1 className="page-title">Sales and inventory reports</h1>
      <form
        className="panel"
        onSubmit={(event) => {
          event.preventDefault();
          load.run({ data: request });
        }}
      >
        <fieldset disabled={!load.ready || load.pending}>
          <legend className="sr-only">Report filters</legend>
          <div className="report-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => preset("today")}
            >
              Today
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => preset("week")}
            >
              This week
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => preset("month")}
            >
              This month
            </button>
          </div>
          <div className="report-filters">
            <label className="form-field">
              From (IST)
              <input
                type="date"
                required
                value={request.from}
                onChange={(e) =>
                  setRequest({ ...request, from: e.target.value })
                }
              />
            </label>
            <label className="form-field">
              To (IST)
              <input
                type="date"
                required
                min={request.from}
                value={request.to}
                onChange={(e) => setRequest({ ...request, to: e.target.value })}
              />
            </label>
            <label className="form-field">
              Chart interval
              <select
                value={request.interval}
                onChange={(e) =>
                  setRequest({
                    ...request,
                    interval: e.target.value as ReportInput["interval"],
                  })
                }
              >
                <option value="day">Daily</option>
                <option value="week">Weekly</option>
                <option value="month">Monthly</option>
              </select>
            </label>
            <label className="form-field">
              Group sales by
              <select
                value={request.groupBy}
                onChange={(e) =>
                  setRequest({
                    ...request,
                    groupBy: e.target.value as ReportDimension,
                  })
                }
              >
                {dimensions.map((key) => (
                  <option key={key} value={key}>
                    {reportDimensions[key]}
                  </option>
                ))}
              </select>
            </label>
            {dimensions.map((key) => (
              <label className="form-field" key={key}>
                {reportDimensions[key]}
                <select
                  value={request.filters[key] ?? ""}
                  onChange={(e) =>
                    setRequest({
                      ...request,
                      filters: { ...request.filters, [key]: e.target.value },
                    })
                  }
                >
                  <option value="">All</option>
                  {report.options[key].map((value) => (
                    <option key={value} value={value}>
                      {display(value)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <button className="btn btn-blue">
            {load.pending ? "Generating…" : "Generate report"}
          </button>
        </fieldset>
        <Alert error={load.error} />
      </form>
      <div className="report-actions report-toolbar">
        <p role="status">
          {report.input.from} to {report.input.to}
        </p>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => download(true)}
        >
          <Download size={16} /> Excel workbook
        </button>
        <label className="sr-only" htmlFor="report-csv-section">
          CSV section
        </label>
        <select
          id="report-csv-section"
          value={csvSheet}
          onChange={(event) => setCsvSheet(Number(event.target.value))}
        >
          {["Summary", "Sales breakdown", "Sales trend", "Inventory"].map(
            (label, i) => (
              <option key={label} value={i}>
                {label}
              </option>
            ),
          )}
        </select>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => download(false)}
        >
          <Download size={16} /> Download CSV
        </button>
      </div>
      <div className="metrics-grid">
        {[
          ["Net product sales", money(summary.net)],
          ["Gross product sales", money(summary.gross)],
          ["Discounts", money(summary.discounts)],
          ["Product refunds", money(summary.refunds)],
          ["Orders placed", summary.orders],
          ["Paid orders", summary.paidOrders],
          ["Units sold", summary.units],
          ["Return requests", summary.returns],
          [
            "Average paid order",
            money(
              summary.paidOrders
                ? Math.round(
                    (summary.gross - summary.discounts) / summary.paidOrders,
                  )
                : 0,
            ),
          ],
          [
            "Available units now",
            report.inventory.reduce((total, row) => total + row.stock, 0),
          ],
        ].map(([name, value]) => (
          <div className="metric" key={name}>
            <small>{name}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <p className="tax-note">
        Product sales and refunds exclude shipping and use their recorded
        payment and refund dates. Order counts use placement dates and can
        overlap across groups. Older missing dimensions appear as “(not
        recorded)”.
      </p>
      <section className="panel">
        <h2>Net sales trend</h2>
        <Trend entries={report.trend} />
        <div className="report-comparison">
          <div>
            <strong>{money(comparison.currentNet)}</strong>
            <small>
              {comparison.current.from} to {comparison.current.to}
            </small>
          </div>
          <div>
            <strong>{money(comparison.previousNet)}</strong>
            <small>
              {comparison.previous.from} to {comparison.previous.to}
            </small>
          </div>
        </div>
        <p className="tax-note">
          Month-on-month compares the selected end month through its end date
          with the same elapsed days of the prior month.
        </p>
      </section>
      <section className="panel">
        <h2>Sales by {reportDimensions[report.input.groupBy].toLowerCase()}</h2>
        <ReportTable
          headings={[
            reportDimensions[report.input.groupBy],
            "Orders",
            "Paid",
            "Returns",
            "Units",
            "Gross",
            "Discount",
            "Refunds",
            "Net",
          ]}
          rows={report.groups.map((row) => [
            display(row.name),
            row.orders,
            row.paidOrders,
            row.returns,
            row.units,
            money(row.gross),
            money(row.discounts),
            money(row.refunds),
            money(row.net),
          ])}
        />
      </section>
      <section className="panel">
        <h2>Inventory performance</h2>
        <p className="tax-note">
          Available stock is a current snapshot. Units sold and manual
          adjustments follow the selected period.
        </p>
        <ReportTable
          headings={[
            "SKU",
            "Product",
            "Size",
            "Colour",
            "Stock now",
            "Units sold",
            "Manual adjustment",
          ]}
          rows={report.inventory.map((row) => [
            row.sku,
            row.product,
            row.size,
            row.color,
            row.stock,
            row.sold,
            row.adjustments,
          ])}
        />
      </section>
    </main>
  );
}

function Trend({ entries }: { entries: StoreReport["trend"] }) {
  const min = Math.min(0, ...entries.map((row) => row.net));
  const max = Math.max(0, ...entries.map((row) => row.net));
  const height = 110;
  const top = (amount: number) =>
    height - ((amount - min) * height) / (max - min || 1);
  const base = top(0);
  const step = 600 / Math.max(1, entries.length);
  return (
    <>
      <svg className="report-chart" viewBox="0 0 600 120" aria-hidden="true">
        <line x1="0" x2="600" y1={base + 4} y2={base + 4} stroke="#ddd5cc" />
        {entries.map(({ date, net }, index) => (
          <rect
            key={date}
            x={index * step + step * 0.12}
            y={Math.min(top(net), base) + 4}
            width={step * 0.76}
            height={Math.abs(top(net) - base)}
            fill={net < 0 ? "#973627" : "#ca5008"}
          >
            <title>{`${date}: ${money(net)}`}</title>
          </rect>
        ))}
      </svg>
      <details>
        <summary>View trend values</summary>
        <ReportTable
          headings={["Period", "Units", "Net sales"]}
          rows={entries.map((row) => [row.date, row.units, money(row.net)])}
        />
      </details>
    </>
  );
}

function ReportTable({
  headings,
  rows,
}: {
  headings: string[];
  rows: ReactNode[][];
}) {
  const [page, setPage] = useState(0);
  const last = Math.max(0, Math.ceil(rows.length / 25) - 1);
  const current = Math.min(page, last);
  if (!rows.length)
    return <p className="tax-note">No records match these filters.</p>;
  return (
    <>
      <div className="report-table-wrap" tabIndex={0} aria-label="Report table">
        <table className="report-table">
          <thead>
            <tr>
              {headings.map((heading) => (
                <th key={heading} scope="col">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(current * 25, (current + 1) * 25).map((row, index) => (
              <tr key={index}>
                {row.map((cell, i) => (
                  <td key={i}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {last > 0 && (
        <div className="report-actions mt-4">
          <button
            type="button"
            className="prose-link"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
          >
            Previous
          </button>
          <span>
            Page {current + 1} of {last + 1}
          </span>
          <button
            type="button"
            className="prose-link"
            disabled={current === last}
            onClick={() => setPage(current + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
