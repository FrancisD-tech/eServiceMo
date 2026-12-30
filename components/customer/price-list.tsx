import Link from "next/link";
import { formatPrice, formatTimeRange, type Service } from "@/lib/business/format";
import { groupByCategory } from "@/lib/business/menus";

// A line of a price list: name, dots, price
export function PriceLine({ name, price, strong = true }: { name: string; price: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline gap-2">
      <p className={`min-w-0 [overflow-wrap:anywhere] ${strong ? "font-semibold" : ""}`}>{name}</p>
      <span aria-hidden="true" className="min-w-4 flex-1 border-b-2 border-dotted border-[var(--ink)]/25" />
      <p className={`shrink-0 whitespace-nowrap tabular-nums ${strong ? "font-bold" : ""}`}>{price}</p>
    </div>
  );
}

// Glass, computer and aircon: each service has its own Book button.
// whyNot: shown instead of the button when the customer can't book yet.
export function ServiceList({ services, whyNot }: { services: Service[]; whyNot: string | null }) {
  return (
    <ul className="mt-4 divide-y-2 divide-dashed divide-[var(--rule)] rounded bg-white">
      {services.map((s) => (
        <li key={s.id} className="grid gap-x-8 gap-y-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
          <div className="min-w-0">
            <h3 className="text-xl font-bold tracking-tight [overflow-wrap:anywhere]">{s.name}</h3>
            {s.description ? <p className="mt-1 max-w-2xl [overflow-wrap:anywhere]">{s.description}</p> : null}
            <p className="mt-2 text-sm">
              Takes {formatTimeRange(s.durationMinMinutes, s.durationMinutes)}.{s.needsSiteVisit ? " They visit first, then send the final price." : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 sm:flex-col sm:items-end">
            <p className="text-xl font-extrabold tracking-tight tabular-nums sm:text-2xl">{formatPrice(s.pricing, s.priceFrom)}</p>
            {whyNot ? (
              <p className="text-sm">{whyNot}</p>
            ) : (
              <Link
                href={`/book/${s.id}`}
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--ink)] px-5 font-medium text-white transition-colors hover:bg-[var(--teal)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
              >
                Book this service<span className="sr-only">: {s.name}</span>
              </Link>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

// Beauty: a menu by category. Everything is booked with one button.
export function CategoryList({ services, tradeSlug }: { services: Service[]; tradeSlug: string | null }) {
  return (
    // columns, so a short category doesn't leave an empty space beside a long one
    <div className="mt-4 gap-4 md:columns-2">
      {groupByCategory(services, tradeSlug).map((g, i) => (
        <section key={g.category} aria-labelledby={`menu-${i}`} className="mb-4 break-inside-avoid rounded bg-white p-5">
          <h3 id={`menu-${i}`} className="text-xl font-bold tracking-tight">
            {g.category}
          </h3>
          <ul className="mt-3 space-y-3.5">
            {g.items.map((s) => (
              <li key={s.id}>
                <PriceLine name={s.name} price={formatPrice(s.pricing, s.priceFrom)} />
                <p className="text-sm">{formatTimeRange(s.durationMinMinutes, s.durationMinutes)}</p>
                {s.description ? <p className="text-sm [overflow-wrap:anywhere]">{s.description}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}