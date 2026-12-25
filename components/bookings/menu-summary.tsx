import { formatDuration, formatPeso, formatPrice, formatTimeRange } from "@/lib/business/format";
import type { BookingPerson } from "@/lib/bookings/data";
import { formatTotal, personName, sumPicks } from "@/lib/bookings/menu";

// Who is booked and what each person picked, with totals.
// Used on the booking page for both the customer and the business.
export function MenuSummary({ persons, transportEstimate, distanceKm }: { persons: BookingPerson[]; transportEstimate: number | null; distanceKm: number | null }) {
  const pick = (p: BookingPerson) => p.items.map((i) => ({ price: i.price, pricing: i.pricing, minMinutes: i.minMinutes, maxMinutes: i.maxMinutes }));
  const all = sumPicks(persons.flatMap(pick));
  const total = { ...all, price: all.price + (transportEstimate ?? 0) };
  const many = persons.length > 1;

  return (
    <div>
      {persons.map((p) => {
        const t = sumPicks(pick(p));
        return (
          <section key={p.position} aria-label={personName(p.position, p.label)} className="border-b border-[var(--rule)] pb-3 pt-3 first:pt-0">
            {/* one person: no name heading needed */}
            {many ? (
              <h3 className="flex justify-between gap-4 font-semibold">
                <span className="[overflow-wrap:anywhere]">{p.label?.trim() || `Person ${p.position}`}</span>
                <span className="font-normal tabular-nums">{formatTotal(t)}</span>
              </h3>
            ) : null}
            <ul className={many ? "mt-1" : ""}>
              {p.items.map((i, k) => (
                <li key={k} className="flex items-baseline justify-between gap-4 py-1">
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {i.serviceName}
                    <span className="ml-2 text-sm text-[var(--ink)]/70">{formatTimeRange(i.minMinutes, i.maxMinutes)}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatPrice(i.pricing, i.price)}</span>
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
          <dt className="font-semibold">Estimated total</dt>
          <dd className="text-xl font-bold tabular-nums">{formatTotal(total)}</dd>
        </div>
      </dl>
      <p className="mt-1 text-sm text-[var(--ink)]/70">Up to {formatDuration(all.maxMinutes)} of work. The final amount is in the quotation.</p>
    </div>
  );
}