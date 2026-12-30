import Link from "next/link";
import { Facts } from "@/components/bookings/booking-parts";
import { BusinessLogo } from "@/components/business-logo";
import { BOOKING_STYLE } from "@/components/customer/booking-top";
import { RatingLine } from "@/components/ratings/stars";
import type { BusinessPublic } from "@/lib/bookings/data";
import { DAY_SHORT, formatWorkingDays, type Policies } from "@/lib/bookings/policies";
import { formatTime12 } from "@/lib/bookings/status";
import { formatPeso } from "@/lib/business/format";
import { openStatus } from "@/lib/business/open-now";
import { formatBarangayLabel } from "@/lib/locations";
import type { RatingSummary } from "@/lib/ratings";

const onDark = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--carbon)]";
const WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first

function transportText(p: Policies): string | null {
  const parts = [p.transportBaseFee > 0 ? formatPeso(p.transportBaseFee) : "", p.transportPerKm > 0 ? `${formatPeso(p.transportPerKm)} per km` : ""].filter(Boolean);
  return parts.length ? parts.join(" + ") : null;
}

// The paper beside the name: open days, hours and what to pay first.
function BeforeYouBook({ policies, now }: { policies: Policies; now: Date }) {
  const today = new Date(now.getTime() + 8 * 3_600_000).getUTCDay(); // Manila time
  const transport = transportText(policies);
  return (
    <div className="top-paper relative mb-3 mr-4 text-[var(--ink)]">
      <div aria-hidden="true" className="absolute inset-0 translate-x-4 translate-y-3 rotate-[2deg] rounded bg-[var(--pink)]" />
      <div aria-hidden="true" className="absolute inset-0 translate-x-2 translate-y-1.5 rotate-1 rounded bg-[var(--carbon)]" />
      <section aria-labelledby="before-h" className="relative rounded bg-white p-5 sm:p-6">
        <h2 id="before-h" className="text-lg font-bold tracking-tight">
          Before you book
        </h2>
        <p className="sr-only">Open {formatWorkingDays(policies.workingDays)}</p>
        <div aria-hidden="true" className="mt-3 grid grid-cols-7 gap-1 text-center text-sm">
          {WEEK.map((d) => {
            const open = policies.workingDays.includes(d);
            return (
              <div key={d}>
                <span className={`block rounded py-2 ${open ? "bg-[var(--teal)] font-medium text-white" : "bg-[#eef3f3] text-[var(--ink)]/70 line-through"}`}>{DAY_SHORT[d]}</span>
                {d === today ? <span className="mt-1 block text-xs font-medium">Today</span> : null}
              </div>
            );
          })}
        </div>
        <dl className="mt-3 divide-y divide-[var(--rule)] border-t border-[var(--rule)]">
          <div className="flex flex-wrap justify-between gap-x-4 py-2.5">
            <dt>Hours</dt>
            <dd className="font-medium tabular-nums">
              {formatTime12(policies.opensAt)} to {formatTime12(policies.closesAt)}
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-x-4 py-2.5">
            <dt>Down payment</dt>
            <dd className="font-medium">{policies.downPaymentPercent > 0 ? `${policies.downPaymentPercent}% of the quotation` : "None, pay after the job"}</dd>
          </div>
          {transport ? (
            <div className="flex flex-wrap justify-between gap-x-4 pt-2.5">
              <dt>Transport</dt>
              <dd className="font-medium tabular-nums">{transport}</dd>
              <dd className="w-full text-sm">The business confirms it in the quotation.</dd>
            </div>
          ) : null}
        </dl>
      </section>
    </div>
  );
}

// The dark area under the top bar. bookLabel: one Book button for the whole menu (catering and beauty).
export function BusinessTop({ biz, rating, bookLabel, now }: { biz: BusinessPublic; rating: RatingSummary | null; bookLabel: string | null; now: Date }) {
  const status = openStatus(biz.policies, now);
  // many owners also type the town in the address, so don't show it twice
  const street = biz.address?.replace(/[,\s]*\bIpil\b[,\s]*(Zamboanga Sibugay)?[,\s]*$/i, "").trim();
  const address = [street, biz.barangay ? formatBarangayLabel(biz.barangay) : null].filter(Boolean).join(", ");
  return (
    <div className="mx-auto max-w-5xl px-4 pb-9 pt-3 sm:px-6 sm:pb-12">
      <style>{BOOKING_STYLE}</style>
      <Link href="/dashboard" className={`inline-flex min-h-11 items-center gap-1.5 font-medium text-white/90 underline-offset-4 hover:underline ${onDark}`}>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 4l-6 6 6 6" />
        </svg>
        All businesses
      </Link>
      <div className="mt-3 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-center lg:gap-12">
        <div className="min-w-0">
          <div className="flex items-center gap-4">
            <BusinessLogo path={biz.logoPath} tradeSlug={biz.tradeSlug} className="h-20 w-20 rounded-lg sm:h-24 sm:w-24" />
            <div className="min-w-0">
              <p>{biz.tradeName}</p>
              <RatingLine rating={rating} className="mt-0.5" />
              <p className="mt-1 flex items-center gap-2 font-medium">
                <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${status.open ? "bg-[#6fd3a0]" : "border-2 border-white/70"}`} />
                {status.text}
              </p>
            </div>
          </div>
          <h1 className="mt-5 text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] [overflow-wrap:anywhere] sm:text-5xl">{biz.name}</h1>
          {address ? <p className="mt-3 max-w-[32rem] text-white/85 [overflow-wrap:anywhere]">{address}</p> : null}
          <div className="mt-6 flex flex-wrap gap-3 empty:hidden">
            {bookLabel ? (
              <Link href={`/businesses/${biz.id}/book`} className={`inline-flex min-h-12 items-center justify-center rounded-md bg-[var(--carbon)] px-6 font-semibold text-[var(--ink)] transition-colors hover:bg-white ${onDark}`}>
                {bookLabel}
              </Link>
            ) : null}
            {biz.phone ? (
              <a href={`tel:${biz.phone}`} className={`inline-flex min-h-12 items-center gap-2 rounded-md border border-white/50 px-5 font-medium transition-colors hover:bg-white hover:text-[var(--ink)] ${onDark}`}>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                  <path d="M5 4h4l1.5 5L8 10.5a12 12 0 0 0 5.5 5.5L15 13.5l5 1.5v4a1.5 1.5 0 0 1-1.5 1.5A15.5 15.5 0 0 1 3.5 5.5 1.5 1.5 0 0 1 5 4z" />
                </svg>
                Call {biz.phone}
              </a>
            ) : null}
          </div>
        </div>
        <BeforeYouBook policies={biz.policies} now={now} />
      </div>
    </div>
  );
}

// The rules that are not on the paper above. Nothing is shown when the owner wrote none.
export function BusinessRules({ policies: p }: { policies: Policies }) {
  const rows: [string, string][] = [];
  if (p.overtimeAmount !== null && p.overtimeUnit) rows.push(["Overtime", p.overtimeUnit === "hour" ? `${formatPeso(p.overtimeAmount)} per hour` : `${formatPeso(p.overtimeAmount)} (fixed)`]);
  if (p.overtimePolicy) rows.push(["Longer jobs", p.overtimePolicy]);
  if (p.reschedulePolicy) rows.push(["Rescheduling", p.reschedulePolicy]);
  if (p.cancellationPolicy) rows.push(["Cancelling", p.cancellationPolicy]);
  if (p.otherPolicy) rows.push(["Other rules", p.otherPolicy]);
  if (!rows.length) return null;
  return (
    <section aria-labelledby="rules-h">
      <h2 id="rules-h" className="text-2xl font-extrabold tracking-tight">
        Policies
      </h2>
      <div className="mt-4 rounded bg-white p-5">
        <Facts rows={rows} />
      </div>
    </section>
  );
}