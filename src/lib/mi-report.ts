import { z } from "zod";

export const reportDimensions = {
  brand: "Brand",
  category: "Category",
  product: "Product",
  size: "Size",
  color: "Colour",
  status: "Order status",
  method: "Payment mode",
} as const;

const dimensions = Object.keys(
  reportDimensions,
) as (keyof typeof reportDimensions)[];
export type ReportDimension = keyof typeof reportDimensions;
export const notRecorded = "(not recorded)";
const dayMs = 86_400_000;
const indiaOffset = 330 * 60_000;
const keyOf = (date: Date) => date.toISOString().slice(0, 10);
const asUtc = (date: string) => new Date(`${date}T00:00:00Z`);
export const indiaDay = (at = new Date()) =>
  keyOf(new Date(at.valueOf() + indiaOffset));
const fromTimestamp = (time: string | null) => time && indiaDay(new Date(time));
const intervalDays = (start: string, end: string) =>
  (asUtc(end).valueOf() - asUtc(start).valueOf()) / dayMs;
const validDate = (value: string) => {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const date = asUtc(value);
  return Number.isFinite(date.valueOf()) && keyOf(date) === value;
};

export const reportInput = z
  .object({
    from: z.string().refine(validDate, "Enter a valid start date."),
    to: z.string().refine(validDate, "Enter a valid end date."),
    groupBy: z.enum(reportDimensionsKeys()),
    interval: z.enum(["day", "week", "month"]),
    filters: z.partialRecord(
      z.enum(reportDimensionsKeys()),
      z.string().max(160),
    ),
  })
  .refine(
    ({ from, to }) => from <= to && intervalDays(from, to) <= 365,
    "Use a date range of at most 366 days.",
  );

function reportDimensionsKeys() {
  return Object.keys(reportDimensions) as [
    ReportDimension,
    ...ReportDimension[],
  ];
}

export type ReportInput = z.infer<typeof reportInput>;
export type DateRange = Pick<ReportInput, "from" | "to">;
export const defaultReport = (today = indiaDay()): ReportInput => ({
  from: `${today.slice(0, 7)}-01`,
  to: today,
  groupBy: "brand",
  interval: "day",
  filters: {},
});

export function reportBoundaries(range: DateRange) {
  return {
    start: new Date(asUtc(range.from).valueOf() - indiaOffset).toISOString(),
    end: new Date(
      asUtc(range.to).valueOf() + dayMs - indiaOffset,
    ).toISOString(),
  };
}

export function comparisonPeriods(to: string) {
  const end = asUtc(to);
  const year = end.getUTCFullYear();
  const month = end.getUTCMonth();
  const daysInPrevious = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    current: { from: `${to.slice(0, 7)}-01`, to },
    previous: {
      from: keyOf(new Date(Date.UTC(year, month - 1, 1))),
      to: keyOf(
        new Date(
          Date.UTC(year, month - 1, Math.min(end.getUTCDate(), daysInPrevious)),
        ),
      ),
    },
  };
}

export type SaleLine = {
  orderId: string;
  variantId: string;
  brand: string | null;
  category: string | null;
  product: string;
  size: string;
  color: string | null;
  status: string;
  method: string;
  price: number;
  quantity: number;
  placedAt: string;
  paidAt: string | null;
  refundedAt: string | null;
  refundAmount: number | null;
  total: number;
  discount: number;
};
export type InventoryRow = {
  variantId: string;
  sku: string;
  product: string;
  brand: string;
  category: string;
  size: string;
  color: string;
  stock: number;
  adjustments: number;
};
export type ReturnEvent = { orderId: string; at: string };
const zero = () => ({
  orders: 0,
  paidOrders: 0,
  returns: 0,
  units: 0,
  gross: 0,
  discounts: 0,
  refunds: 0,
  net: 0,
});
export type ReportTotals = ReturnType<typeof zero>;
const inside = (date: string | null, period: DateRange) =>
  !!date && period.from <= date && date <= period.to;
const dimensionValue = (
  line: Pick<SaleLine, ReportDimension>,
  key: ReportDimension,
) => line[key] || notRecorded;

function shares(amount: number, weights: number[]) {
  const sum = weights.reduce((total, weight) => total + weight, 0);
  if (!sum || !amount) return weights.map(() => 0);
  const total = BigInt(sum);
  const scaled = BigInt(amount);
  let cutoff = 0n;
  return weights.map((weight) => {
    const prior = cutoff;
    cutoff += BigInt(weight);
    return Number((scaled * cutoff) / total - (scaled * prior) / total);
  });
}

function bucket(day: string, interval: ReportInput["interval"]) {
  if (interval === "month") return day.slice(0, 7);
  if (interval !== "week") return day;
  const date = asUtc(day);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return keyOf(date);
}

export function buildReport(
  input: ReportInput,
  facts: SaleLine[],
  stock: InventoryRow[],
  returnEvents: ReturnEvent[],
) {
  const orders = new Map<string, SaleLine[]>();
  const returnsByOrder = new Map<string, string[]>();
  for (const fact of facts) {
    const lines = orders.get(fact.orderId) ?? [];
    lines.push(fact);
    orders.set(fact.orderId, lines);
  }
  for (const event of returnEvents) {
    const dates = returnsByOrder.get(event.orderId) ?? [];
    dates.push(indiaDay(new Date(event.at)));
    returnsByOrder.set(event.orderId, dates);
  }
  const periods = comparisonPeriods(input.to);
  const summary = zero();
  const comparison = { ...periods, currentNet: 0, previousNet: 0 };
  const breakdown = new Map<string, ReportTotals>();
  const trend = new Map<string, ReportTotals>();
  const soldByVariant = new Map<string, number>();
  const options = Object.fromEntries(
    dimensions.map((key) => [key, new Set<string>()]),
  ) as Record<ReportDimension, Set<string>>;
  for (const row of stock)
    for (const key of dimensions) {
      if (key !== "method" && key !== "status")
        options[key].add(row[key] || notRecorded);
    }
  for (const lines of orders.values()) {
    const [order] = lines;
    const placed = fromTimestamp(order.placedAt);
    const paid = fromTimestamp(order.paidAt);
    const refunded = fromTimestamp(order.refundedAt);
    const returnDays = (returnsByOrder.get(order.orderId) ?? []).filter(
      (date) => inside(date, input),
    );
    const groupsPlaced = new Set<string>();
    const groupsPaid = new Set<string>();
    const groupsReturned = new Set<string>();
    let kept = false;
    const gross = lines.map((line) => line.quantity * line.price);
    const discounts = shares(order.discount, gross);
    const merchandise = gross.map((amount, index) => amount - discounts[index]);
    const merchandiseTotal = merchandise.reduce(
      (total, amount) => total + amount,
      0,
    );
    const refund =
      order.total > 0
        ? Math.min(
            merchandiseTotal,
            Math.round(
              ((order.refundAmount ?? 0) * merchandiseTotal) / order.total,
            ),
          )
        : 0;
    const refunds = shares(refund, merchandise);
    for (const [index, line] of lines.entries()) {
      for (const key of dimensions) options[key].add(dimensionValue(line, key));
      if (
        dimensions.some(
          (key) =>
            input.filters[key] &&
            input.filters[key] !== dimensionValue(line, key),
        )
      )
        continue;
      const soldInPeriod = inside(paid, input);
      const refundedInPeriod = inside(refunded, input);
      const orderedInPeriod = inside(placed, input);
      if (inside(paid, periods.current))
        comparison.currentNet += merchandise[index];
      if (inside(paid, periods.previous))
        comparison.previousNet += merchandise[index];
      if (inside(refunded, periods.current))
        comparison.currentNet -= refunds[index];
      if (inside(refunded, periods.previous))
        comparison.previousNet -= refunds[index];
      if (
        !soldInPeriod &&
        !refundedInPeriod &&
        !orderedInPeriod &&
        !returnDays.length
      )
        continue;
      kept = true;
      const name = dimensionValue(line, input.groupBy);
      const row = breakdown.get(name) ?? zero();
      if (orderedInPeriod) groupsPlaced.add(name);
      if (returnDays.length) groupsReturned.add(name);
      if (soldInPeriod) {
        groupsPaid.add(name);
        const saleBucket = bucket(paid!, input.interval);
        const series = trend.get(saleBucket) ?? zero();
        for (const total of [row, series, summary]) {
          total.units += line.quantity;
          total.gross += gross[index];
          total.discounts += discounts[index];
          total.net += merchandise[index];
        }
        trend.set(saleBucket, series);
        soldByVariant.set(
          line.variantId,
          (soldByVariant.get(line.variantId) ?? 0) + line.quantity,
        );
      }
      if (refundedInPeriod) {
        const refundBucket = bucket(refunded!, input.interval);
        const series = trend.get(refundBucket) ?? zero();
        for (const total of [row, series, summary]) {
          total.refunds += refunds[index];
          total.net -= refunds[index];
        }
        trend.set(refundBucket, series);
      }
      breakdown.set(name, row);
    }
    for (const name of groupsPlaced) breakdown.get(name)!.orders++;
    for (const name of groupsPaid) breakdown.get(name)!.paidOrders++;
    for (const name of groupsReturned)
      breakdown.get(name)!.returns += returnDays.length;
    if (kept) {
      if (inside(placed, input)) summary.orders++;
      if (inside(paid, input)) summary.paidOrders++;
      summary.returns += returnDays.length;
    }
  }
  const inventory = stock
    .filter((row) =>
      dimensions.every(
        (key) =>
          key === "status" ||
          key === "method" ||
          !input.filters[key] ||
          input.filters[key] === (row[key] || notRecorded),
      ),
    )
    .map((row) => ({ ...row, sold: soldByVariant.get(row.variantId) ?? 0 }));
  for (
    let value = asUtc(input.from).valueOf();
    value <= asUtc(input.to).valueOf();
    value += dayMs
  ) {
    const date = bucket(keyOf(new Date(value)), input.interval);
    if (!trend.has(date)) trend.set(date, zero());
  }
  return {
    input,
    summary,
    comparison,
    groups: [...breakdown]
      .map(([name, totals]) => ({ name, ...totals }))
      .sort((a, b) => b.net - a.net || a.name.localeCompare(b.name)),
    trend: [...trend]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, totals]) => ({ date, ...totals })),
    inventory,
    options: Object.fromEntries(
      dimensions.map((key) => [key, [...options[key]].sort()]),
    ) as Record<ReportDimension, string[]>,
  };
}
export type StoreReport = ReturnType<typeof buildReport>;
