import { PriceLine } from "@/components/customer/price-list";
import { formatPeso, formatUnitPrice, type Service } from "@/lib/business/format";
import { groupDishes, isUnpriced, sizeText } from "@/lib/catering";

const heading = "text-xl font-bold tracking-tight";

// A package is a ticket: the price on the left, what it includes on the right.
function PackageTicket({ p }: { p: Service }) {
  const includes = (p.includes ?? "").split("\n").filter((x) => x.trim());
  return (
    <li className="grid overflow-hidden rounded bg-white sm:grid-cols-[11rem_minmax(0,1fr)]">
      <div className="flex flex-wrap items-baseline gap-x-2 border-b-2 border-dashed border-[var(--ink)]/30 bg-[var(--carbon)] px-5 py-3 sm:flex-col sm:justify-center sm:border-b-0 sm:border-r-2 sm:py-5">
        <p className="text-2xl font-extrabold tracking-tight tabular-nums [overflow-wrap:anywhere]">{formatPeso(p.priceFrom)}</p>
        <p>per guest</p>
        {p.minGuests ? <p className="w-full text-sm sm:mt-2">For at least {p.minGuests} guests</p> : null}
      </div>
      <div className="min-w-0 p-5">
        <h4 className="text-xl font-bold tracking-tight [overflow-wrap:anywhere]">{p.name}</h4>
        {p.description ? <p className="mt-1 [overflow-wrap:anywhere]">{p.description}</p> : null}
        {includes.length ? (
          <ul className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {includes.map((x, n) => (
              <li key={n} className="flex items-start gap-2 [overflow-wrap:anywhere]">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-1 h-4 w-4 shrink-0 text-[var(--teal)]" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 12.5l5 5L20 6" />
                </svg>
                <span className="min-w-0">{x}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </li>
  );
}

function Dish({ d }: { d: Service }) {
  const sizes = d.sizes ?? [];
  // one plain price stays on the same line as the name
  const single = sizes.length === 1 && !sizes[0].serves ? sizes[0] : null;
  return (
    <li>
      {single ? <PriceLine name={d.name} price={formatPeso(single.price)} /> : <p className="font-semibold [overflow-wrap:anywhere]">{d.name}</p>}
      {d.description ? <p className="text-sm [overflow-wrap:anywhere]">{d.description}</p> : null}
      {single ? null : sizes.map((z) => <PriceLine key={z.label} name={sizeText(z)} price={formatPeso(z.price)} strong={false} />)}
    </li>
  );
}

// Catering only: packages, dishes and add-ons. Everything is booked with one button.
export function CateringMenu({ items }: { items: Service[] }) {
  const packages = items.filter((s) => s.kind === "package");
  const dishes = groupDishes(items.filter((s) => s.kind === "dish"));
  const addons = items.filter((s) => s.kind === "addon");
  return (
    <>
      {packages.length ? (
        <section aria-labelledby="pk-h" className="mt-6">
          <h3 id="pk-h" className={heading}>
            Packages
          </h3>
          <ul className="mt-3 space-y-4">
            {packages.map((p) => (
              <PackageTicket key={p.id} p={p} />
            ))}
          </ul>
        </section>
      ) : null}
      {dishes.length ? (
        <section aria-labelledby="dh-h" className="mt-9">
          <h3 id="dh-h" className={heading}>
            Dishes
          </h3>
          <div className={`mt-3 gap-4 ${dishes.length > 1 ? "md:columns-2" : ""}`}>
            {dishes.map((g) => (
              <div key={g.category} className="mb-4 break-inside-avoid rounded bg-white p-5">
                <h4 className="font-bold text-[var(--teal)]">{g.category}</h4>
                <ul className="mt-3 space-y-4">
                  {g.items.map((d) => (
                    <Dish key={d.id} d={d} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {addons.length ? (
        <section aria-labelledby="ad-h" className="mt-9">
          <h3 id="ad-h" className={heading}>
            Add-ons
          </h3>
          <ul className="mt-3 space-y-4 rounded bg-white p-5">
            {addons.map((a) => (
              <li key={a.id}>
                <PriceLine name={a.name} price={isUnpriced(a) ? "Priced after we talk" : formatUnitPrice(a.priceFrom, a.priceUnit)} />
                {a.description ? <p className="text-sm [overflow-wrap:anywhere]">{a.description}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}