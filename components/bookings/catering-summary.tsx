import { formatPeso } from "@/lib/business/format";
import type { BookingItem } from "@/lib/bookings/data";

// What a catering customer ordered, with the line totals saved at booking time.
// Used on the booking page for both the customer and the business.

// add-ons without a price are priced by the owner in the quotation
export const toBePriced = (i: BookingItem) => i.kind === "addon" && i.price === 0;

export function cateringLineLabel(i: BookingItem): string {
  return i.sizeLabel ? `${i.serviceName} (${i.sizeLabel})` : i.serviceName;
}

// "₱350.00 × 50 guests", "₱10,000.00 × 2", or "" for a one-time add-on
export function cateringLineDetail(i: BookingItem): string {
  if (i.unit === "per_guest") return `${formatPeso(i.price)} × ${i.quantity} ${i.quantity === 1 ? "guest" : "guests"}`;
  return i.quantity > 1 ? `${formatPeso(i.price)} × ${i.quantity}` : "";
}

const GROUPS: { kind: BookingItem["kind"]; title: string }[] = [
  { kind: "package", title: "Package" },
  { kind: "dish", title: "Dishes" },
  { kind: "addon", title: "Add-ons" },
];

export function CateringSummary({ items, transportEstimate, distanceKm }: { items: BookingItem[]; transportEstimate: number | null; distanceKm: number | null }) {
  const food = items.reduce((t, i) => t + i.lineTotal, 0);
  const total = Math.round((food + (transportEstimate ?? 0)) * 100) / 100;
  return (
    <div>
      {GROUPS.map(({ kind, title }) => {
        const list = items.filter((i) => i.kind === kind);
        if (!list.length) return null;
        return (
          <section key={kind} aria-label={title} className="border-b border-[var(--rule)] pb-3 pt-3 first:pt-0">
            <h3 className="text-sm font-semibold">{title}</h3>
            <ul className="mt-1">
              {list.map((i, k) => (
                <li key={k} className="flex items-baseline justify-between gap-4 py-1">
                  <span className="min-w-0">
                    <span className="block [overflow-wrap:anywhere]">{cateringLineLabel(i)}</span>
                    {cateringLineDetail(i) ? <span className="block text-sm text-[var(--ink)]/70">{cateringLineDetail(i)}</span> : null}
                  </span>
                  <span className="shrink-0 tabular-nums">{toBePriced(i) ? "To be priced" : formatPeso(i.lineTotal)}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <dl className="mt-3 space-y-1">
        <div className="flex justify-between gap-4 text-sm">
          <dt>Transport{distanceKm !== null ? `, ${distanceKm} km` : ""}</dt>
          <dd className="tabular-nums">{transportEstimate !== null ? formatPeso(transportEstimate) : "Set by the business"}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="font-semibold">Estimated total{items.some(toBePriced) ? ", so far" : ""}</dt>
          <dd className="text-xl font-bold tabular-nums">{formatPeso(total)}</dd>
        </div>
      </dl>
      <p className="mt-1 text-sm text-[var(--ink)]/70">Prices when the request was sent. The final amount is in the quotation.</p>
    </div>
  );
}