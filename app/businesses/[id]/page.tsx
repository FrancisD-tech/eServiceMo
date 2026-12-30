import { RatingComments } from "@/components/ratings/rating-parts";
import { RatingLine } from "@/components/ratings/stars";
import { loadBusinessRatings } from "@/lib/ratings";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { Card, PolicyFacts } from "@/components/bookings/booking-parts";
import { CustomerShell } from "@/components/customer/customer-shell";
import { BusinessLogo } from "@/components/business-logo";
import { TradeIcon } from "@/components/customer/trade-icon";
import { loadBusinessPublic } from "@/lib/bookings/data";
import { formatPeso, formatPrice, formatTimeRange, formatUnitPrice } from "@/lib/business/format";
import { groupByCategory } from "@/lib/business/menus";
import { openStatus } from "@/lib/business/open-now";
import { groupDishes, isUnpriced, sizeText } from "@/lib/catering";
import { loadCustomerHome } from "@/lib/customer/home";
import { requireCustomer } from "@/lib/customer/session";
import { TRADE_INFO } from "@/lib/customer/trade-info";
import { formatBarangayLabel } from "@/lib/locations";
import { bookingStyleOf } from "@/lib/trades";

export const metadata = { title: "Business | eServiceMo" };

// small line icons for the details of a service
function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
const CLOCK = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2";
const PIN = "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z";
const PHONE = "M6 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z";
const VISIT = "M3 11l9-7 9 7v9H3zM9 20v-6h6v6";
const TICK = "M4 12.5l5 5L20 6";

async function BusinessPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireCustomer();
  const { id } = await params;
  const [biz, home] = await Promise.all([loadBusinessPublic(id), loadCustomerHome(user.id, { includePartners: false })]);
  if (!biz) notFound();
  const ratings = await loadBusinessRatings(biz.id);
  const phoneWrong = home?.profile.phoneStatus === "wrong";
  const suspended = !!home?.profile.suspended;
  const verified = home?.verification.status === "approved" && !phoneWrong && !suspended;
  const menu = bookingStyleOf(biz.tradeSlug) === "menu";
  const catering = bookingStyleOf(biz.tradeSlug) === "event";
  // catering shows only its menu (packages, dishes, add-ons)
  const shown = catering ? biz.services.filter((s) => s.kind !== "service") : biz.services;
  const ofKind = (k: string) => shown.filter((s) => s.kind === k);
  const status = openStatus(biz.policies, new Date());
  // many owners also type the town in the address, so don't show it twice
  const street = biz.address?.replace(/[,\s]*\bIpil\b[,\s]*(Zamboanga Sibugay)?[,\s]*$/i, "").trim();
  const address = [street, biz.barangay ? formatBarangayLabel(biz.barangay) : null].filter(Boolean).join(", ");
  const photo = biz.tradeSlug ? TRADE_INFO[biz.tradeSlug]?.image : undefined;
  const bookLink =
    "inline-flex min-h-11 w-full items-center justify-center rounded-md bg-[var(--ink)] px-5 font-medium text-white hover:bg-[var(--ink-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] sm:w-auto";
  // on the dark top part
  const onDark = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--carbon)]";

  const band = (
    <div className="relative isolate overflow-hidden">
      {/* the trade's icon, covered by its photo when public/trades has one */}
      <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 hidden w-1/2 items-center justify-end pr-10 text-white/10 md:flex">
        <TradeIcon slug={biz.tradeSlug ?? ""} className="h-56 w-56" />
      </div>
      {photo ? <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 hidden w-1/2 bg-cover bg-center lg:block" style={{ backgroundImage: `linear-gradient(to right, var(--ink) 35%, transparent), url(${photo})` }} /> : null}
      <div className="mx-auto max-w-5xl px-4 pb-8 pt-2 sm:px-6 sm:pb-10">
        <Link href="/dashboard" className={`inline-flex min-h-11 items-center gap-1.5 rounded-md text-white/85 hover:text-white ${onDark}`}>
          <Icon d="M15 5l-7 7 7 7" />
          All businesses
        </Link>
        <div className="mt-3 flex items-start gap-4 sm:items-center sm:gap-6">
          <BusinessLogo path={biz.logoPath} tradeSlug={biz.tradeSlug} className="h-20 w-20 rounded-2xl sm:h-32 sm:w-32" />
          <div className="min-w-0 md:max-w-xl">
            <h1 className="text-2xl font-bold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-4xl">{biz.name}</h1>
            <p className="mt-1 text-white/85">{biz.tradeName}</p>
            <RatingLine rating={ratings.summary} className="mt-1" />
            <p className="mt-3 flex items-center gap-2 font-medium">
              <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${status.open ? "bg-[#6fd3a0]" : "border-2 border-white/70"}`} />
              {status.text}
            </p>
            {address ? (
              <p className="mt-1.5 flex items-start gap-1.5 text-sm text-white/85 [overflow-wrap:anywhere]">
                <Icon d={PIN} />
                {address}
              </p>
            ) : null}
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {verified && (menu || catering) && shown.length ? (
            <Link href={`/businesses/${biz.id}/book`} className={`inline-flex min-h-12 items-center justify-center rounded-md bg-[var(--carbon)] px-6 font-semibold text-[var(--ink)] hover:brightness-95 ${onDark}`}>
              {catering ? "Book catering" : "Book services"}
            </Link>
          ) : null}
          {biz.phone ? (
            <a href={`tel:${biz.phone}`} className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-white/40 bg-[var(--ink)] px-5 font-medium hover:border-white ${onDark}`}>
              <Icon d={PHONE} />
              Call {biz.phone}
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={home?.profile.barangay ?? null} town={home?.profile.municipality} band={band}>
      {biz.description ? <p className="max-w-2xl whitespace-pre-line text-lg leading-relaxed [overflow-wrap:anywhere]">{biz.description}</p> : null}

      {/* the notice at the top already says why */}
      {suspended ? null : phoneWrong ? (
        <p role="alert" className="mt-6 rounded-xl border border-[var(--danger)] bg-white p-4 first:mt-0">
          A business couldn&apos;t reach your mobile number.{" "}
          <Link href="/profile#details" className="font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
            Update it in Profile
          </Link>{" "}
          to book again.
        </p>
      ) : !verified ? (
        <p className="mt-6 rounded-xl border border-[var(--ink)] bg-white p-4 first:mt-0">
          You can book once your ID is verified.{" "}
          <Link href="/profile" className="font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
            Go to Profile to upload your ID
          </Link>
          .
        </p>
      ) : null}

      <div className="mt-8 grid items-start gap-8 first:mt-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <section aria-labelledby="svc-h">
          <h2 id="svc-h" className="text-2xl font-bold tracking-tight">
            {catering ? "Menu" : "Services"}
          </h2>
          {shown.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">This business hasn&apos;t listed its {catering ? "menu" : "services"} yet.</p>
          ) : catering ? (
            // catering: packages, dishes, add-ons, one Book button for the event
            <>
              <p className="mt-1">Catering at your venue. Pick a package, dishes, or both. You get an estimate now and the final price in the quotation.</p>
              {ofKind("package").length ? (
                <section aria-labelledby="pk-h" className="mt-7">
                  <h3 id="pk-h" className="text-lg font-semibold">
                    Packages
                  </h3>
                  <ul className="mt-1 space-y-2">
                    {ofKind("package").map((p) => (
                      <li key={p.id} className="rounded-xl border border-[var(--rule)] bg-white p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                          <p className="text-lg font-semibold [overflow-wrap:anywhere]">{p.name}</p>
                          <p className="text-lg font-bold tabular-nums">{formatUnitPrice(p.priceFrom, "per_guest")}</p>
                        </div>
                        {p.includes ? (
                          <ul className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
                            {p.includes.split("\n").filter((x) => x.trim()).map((x, n) => (
                              <li key={n} className="flex items-start gap-1.5 [overflow-wrap:anywhere]">
                                <Icon d={TICK} />
                                {x}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {p.minGuests ? <p className="mt-2 text-sm text-[var(--ink)]/70">For at least {p.minGuests} guests</p> : null}
                        {p.description ? <p className="mt-1 text-sm [overflow-wrap:anywhere]">{p.description}</p> : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
              {ofKind("dish").length ? (
                <section aria-labelledby="dh-h" className="mt-7">
                  <h3 id="dh-h" className="text-lg font-semibold">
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
                <section aria-labelledby="ad-h" className="mt-7">
                  <h3 id="ad-h" className="text-lg font-semibold">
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
              <div className="mt-4 space-y-5">
                {groupByCategory(biz.services, biz.tradeSlug).map((g, gi) => (
                  <section key={g.category} aria-labelledby={`menu-${gi}`}>
                    <h3 id={`menu-${gi}`} className="text-lg font-semibold">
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
            // one Book button per service, the price is the first thing to compare
            <ul className="mt-3 divide-y divide-[var(--rule)] rounded-xl border border-[var(--rule)] bg-white">
              {biz.services.map((s) => (
                <li key={s.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold [overflow-wrap:anywhere]">{s.name}</h3>
                    {s.description ? <p className="mt-0.5 [overflow-wrap:anywhere]">{s.description}</p> : null}
                    <ul className="mt-2 space-y-1 text-sm">
                      <li className="flex items-start gap-1.5">
                        <Icon d={CLOCK} />
                        {formatTimeRange(s.durationMinMinutes, s.durationMinutes)}
                      </li>
                      {s.needsSiteVisit ? (
                        <li className="flex items-start gap-1.5">
                          <Icon d={VISIT} />
                          Visits first, then sends the final price
                        </li>
                      ) : null}
                    </ul>
                  </div>
                  <div className="shrink-0 sm:text-right">
                    <p className="text-xl font-bold tabular-nums">{formatPrice(s.pricing, s.priceFrom)}</p>
                    <div className="mt-2">
                      {verified ? (
                        <Link href={`/book/${s.id}`} className={bookLink}>
                          Book this service<span className="sr-only">: {s.name}</span>
                        </Link>
                      ) : (
                        <span className="text-sm">{suspended ? "You can't book for now." : phoneWrong ? "Update your number in Profile to book." : "Verify your ID to book."}</span>
                      )}
                    </div>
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
      {ratings.comments.length ? (
        <section aria-labelledby="rate-h" className="mt-10 max-w-2xl">
          <h2 id="rate-h" className="text-2xl font-bold tracking-tight">
            What customers say
          </h2>
          <div className="mt-3 rounded-xl border border-[var(--rule)] bg-white p-5">
            <RatingComments comments={ratings.comments} />
          </div>
        </section>
      ) : null}
    </CustomerShell>
  );
}

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BusinessPage params={props.params} />
    </Suspense>
  );
}