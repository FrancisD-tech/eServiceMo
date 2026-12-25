import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card, PolicyFacts } from "@/components/bookings/booking-parts";
import { CustomerShell } from "@/components/customer/customer-shell";
import { TradeIcon } from "@/components/customer/trade-icon";
import { loadBusinessPublic } from "@/lib/bookings/data";
import { formatPeso, formatPrice, formatTimeRange, formatUnitPrice } from "@/lib/business/format";
import { groupByCategory } from "@/lib/business/menus";
import { groupDishes, isUnpriced, sizeText } from "@/lib/catering";
import { loadCustomerHome } from "@/lib/customer/home";
import { requireCustomer } from "@/lib/customer/session";
import { formatBarangayLabel } from "@/lib/locations";
import { bookingStyleOf } from "@/lib/trades";

export const metadata = { title: "Business | eServiceMo" };

async function BusinessPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireCustomer();
  const { id } = await params;
  const [biz, home] = await Promise.all([loadBusinessPublic(id), loadCustomerHome(user.id, { includePartners: false })]);
  if (!biz) notFound();
  const phoneWrong = home?.profile.phoneStatus === "wrong";
  const verified = home?.verification.status === "approved" && !phoneWrong;
  const menu = bookingStyleOf(biz.tradeSlug) === "menu";
  const catering = bookingStyleOf(biz.tradeSlug) === "event";
  // catering shows only its menu (packages, dishes, add-ons)
  const shown = catering ? biz.services.filter((s) => s.kind !== "service") : biz.services;
  const ofKind = (k: string) => shown.filter((s) => s.kind === k);
  const bookLink =
    "inline-flex min-h-11 w-full items-center justify-center rounded-md bg-[var(--ink)] px-5 font-medium text-white hover:bg-[var(--ink-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] sm:w-auto";

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={home?.profile.barangay ?? null} town={home?.profile.municipality}>
      <Link href="/dashboard" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
        All businesses
      </Link>
      <div className="mt-2 flex items-start gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[var(--carbon)] text-[var(--ink)]">
          <TradeIcon slug={biz.tradeSlug ?? ""} className="h-7 w-7" />
        </span>
        <div className="min-w-0">
          <h1 className="text-3xl font-bold tracking-tight [overflow-wrap:anywhere]">{biz.name}</h1>
          <p>{biz.tradeName}</p>
          <p className="text-sm [overflow-wrap:anywhere]">
            {[biz.address, biz.barangay ? formatBarangayLabel(biz.barangay) : null].filter(Boolean).join(", ")}
          </p>
          {biz.phone ? (
            <a href={`tel:${biz.phone}`} className="mt-1 inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
              Call {biz.phone}
            </a>
          ) : null}
        </div>
      </div>
      {biz.description ? <p className="mt-4 max-w-2xl whitespace-pre-line [overflow-wrap:anywhere]">{biz.description}</p> : null}

      {phoneWrong ? (
        <p role="alert" className="mt-6 rounded-xl border border-[var(--danger)] bg-white p-4">
          A business couldn&apos;t reach your mobile number.{" "}
          <Link href="/profile#details" className="font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
            Update it in Profile
          </Link>{" "}
          to book again.
        </p>
      ) : !verified ? (
        <p className="mt-6 rounded-xl border border-[var(--ink)] bg-white p-4">
          You can book once your ID is verified.{" "}
          <Link href="/profile" className="font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
            Go to Profile to upload your ID
          </Link>
          .
        </p>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <section aria-labelledby="svc-h">
          <h2 id="svc-h" className="text-xl font-bold tracking-tight">
            {catering ? "Menu" : "Services"}
          </h2>
          {shown.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">This business hasn&apos;t listed its {catering ? "menu" : "services"} yet.</p>
          ) : catering ? (
            // catering: packages, dishes, add-ons, one Book button for the event
            <>
              <p className="mt-1">Catering at your venue. Pick a package, dishes, or both. You get an estimate now and the final price in the quotation.</p>
              {verified ? (
                <Link href={`/businesses/${biz.id}/book`} className={`${bookLink} mt-3`}>
                  Book catering
                </Link>
              ) : null}
              {ofKind("package").length ? (
                <section aria-labelledby="pk-h" className="mt-5">
                  <h3 id="pk-h" className="font-semibold">
                    Packages
                  </h3>
                  <ul className="mt-1 space-y-2">
                    {ofKind("package").map((p) => (
                      <li key={p.id} className="rounded-xl border border-[var(--rule)] bg-white p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                          <p className="font-medium [overflow-wrap:anywhere]">{p.name}</p>
                          <p className="font-semibold tabular-nums">{formatUnitPrice(p.priceFrom, "per_guest")}</p>
                        </div>
                        {p.includes ? <p className="mt-1 text-sm [overflow-wrap:anywhere]">{p.includes.split("\n").join(" · ")}</p> : null}
                        {p.minGuests ? <p className="mt-1 text-sm text-[var(--ink)]/70">For at least {p.minGuests} guests</p> : null}
                        {p.description ? <p className="mt-1 text-sm [overflow-wrap:anywhere]">{p.description}</p> : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
              {ofKind("dish").length ? (
                <section aria-labelledby="dh-h" className="mt-5">
                  <h3 id="dh-h" className="font-semibold">
                    Dishes
                  </h3>
                  <div className="mt-1 space-y-3">
                    {groupDishes(ofKind("dish")).map((g) => (
                      <div key={g.category}>
                        <p className="text-sm text-[var(--ink)]/70">{g.category}</p>
                        <ul className="mt-1 divide-y divide-[var(--rule)] rounded-xl border border-[var(--rule)] bg-white">
                          {g.items.map((d) => (
                            <li key={d.id} className="p-4">
                              <p className="font-medium [overflow-wrap:anywhere]">{d.name}</p>
                              <ul className="mt-0.5 text-sm">
                                {(d.sizes ?? []).map((z) => (
                                  <li key={z.label} className="flex justify-between gap-4 tabular-nums">
                                    <span>{d.sizes!.length > 1 || z.serves ? sizeText(z) : "Price"}</span>
                                    <span>{formatPeso(z.price)}</span>
                                  </li>
                                ))}
                              </ul>
                              {d.description ? <p className="mt-1 text-sm [overflow-wrap:anywhere]">{d.description}</p> : null}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}
              {ofKind("addon").length ? (
                <section aria-labelledby="ad-h" className="mt-5">
                  <h3 id="ad-h" className="font-semibold">
                    Add-ons
                  </h3>
                  <ul className="mt-1 divide-y divide-[var(--rule)] rounded-xl border border-[var(--rule)] bg-white">
                    {ofKind("addon").map((a) => (
                      <li key={a.id} className="flex items-start justify-between gap-4 p-4">
                        <div className="min-w-0">
                          <p className="font-medium [overflow-wrap:anywhere]">{a.name}</p>
                          {a.description ? <p className="text-sm text-[var(--ink)]/70 [overflow-wrap:anywhere]">{a.description}</p> : null}
                        </div>
                        <p className="shrink-0 tabular-nums">{isUnpriced(a) ? "Priced after we talk" : formatUnitPrice(a.priceFrom, a.priceUnit)}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          ) : menu ? (
            // beauty: a menu by category, one Book button for everything
            <>
              <p className="mt-1">Home service. Pick one or more services, for you and anyone booking with you.</p>
              {verified ? (
                <Link href={`/businesses/${biz.id}/book`} className={`${bookLink} mt-3`}>
                  Book services
                </Link>
              ) : null}
              <div className="mt-4 space-y-5">
                {groupByCategory(biz.services, biz.tradeSlug).map((g, gi) => (
                  <section key={g.category} aria-labelledby={`menu-${gi}`}>
                    <h3 id={`menu-${gi}`} className="font-semibold">
                      {g.category}
                    </h3>
                    <ul className="mt-1 divide-y divide-[var(--rule)] rounded-xl border border-[var(--rule)] bg-white">
                      {g.items.map((s) => (
                        <li key={s.id} className="flex items-start justify-between gap-4 p-4">
                          <div className="min-w-0">
                            <p className="font-medium [overflow-wrap:anywhere]">{s.name}</p>
                            <p className="text-sm">{formatTimeRange(s.durationMinMinutes, s.durationMinutes)}</p>
                            {s.description ? <p className="mt-1 text-sm [overflow-wrap:anywhere]">{s.description}</p> : null}
                          </div>
                          <p className="shrink-0 font-semibold tabular-nums">{formatPrice(s.pricing, s.priceFrom)}</p>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </>
          ) : (
            <ul className="mt-3 space-y-3">
              {biz.services.map((s) => (
                <li key={s.id} className="rounded-xl border border-[var(--rule)] bg-white p-4">
                  <p className="text-lg font-semibold [overflow-wrap:anywhere]">{s.name}</p>
                  {s.description ? <p className="mt-1 [overflow-wrap:anywhere]">{s.description}</p> : null}
                  <p className="mt-2 text-sm">
                    <strong>{formatPrice(s.pricing, s.priceFrom)}</strong> · {formatTimeRange(s.durationMinMinutes, s.durationMinutes)}
                  </p>
                  {s.needsSiteVisit ? <p className="mt-1 text-sm">The business visits first to check the job, then sends the final price.</p> : null}
                  <div className="mt-3">
                    {verified ? (
                      <Link href={`/book/${s.id}`} className={bookLink}>
                        Book this service<span className="sr-only">: {s.name}</span>
                      </Link>
                    ) : (
                      <span className="text-sm">{phoneWrong ? "Update your number in Profile to book." : "Verify your ID to book."}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div>
          <Card title="Policies">
            <PolicyFacts policies={biz.policies} />
          </Card>
        </div>
      </div>
    </CustomerShell>
  );
}

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <BusinessPage params={props.params} />
    </Suspense>
  );
}