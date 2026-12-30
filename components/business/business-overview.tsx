import Link from "next/link";
import { DetailsCard } from "@/components/business/details-card";
import { heading, MoneyBox, NeedsYou, NextJobs, sheet, TodayPaper } from "@/components/business/owner-today";
import { PermitCard } from "@/components/business/permit-card";
import { BusinessLogo } from "@/components/business-logo";
import { BOOKING_STYLE } from "@/components/customer/booking-top";
import { OwnRatings } from "@/components/ratings/rating-parts";
import { formatDate, isOnHold } from "@/lib/bookings/status";
import type { BusinessHomeData } from "@/lib/business/home";
import type { OwnerDay } from "@/lib/business/today";

type Props = { data: BusinessHomeData; day: OwnerDay };

// Dark area: the business and whether it is live, with today's jobs on paper.
// A new business sees its steps to go live there.
export function BusinessBand({ data, day, now }: Props & { now: Date }) {
  const e = data.establishment;
  const live = e.status === "approved";
  return (
    <div className="mx-auto max-w-5xl px-4 pb-9 pt-6 sm:px-6 sm:pb-12 sm:pt-10">
      <style>{BOOKING_STYLE}</style>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-center lg:gap-12">
        <div className="min-w-0">
          <BusinessLogo path={e.logoPath} tradeSlug={e.tradeSlug} className="h-16 w-16 rounded-lg sm:h-20 sm:w-20" />
          <h1 className="mt-5 text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] [overflow-wrap:anywhere] sm:text-5xl">{e.name}</h1>
          <p className="mt-2 text-lg text-white/85">{e.tradeName ?? "Business"}</p>
          <p className="mt-5 flex items-center gap-2.5 font-medium">
            <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${e.suspended ? "bg-[#ff9d94]" : live ? "bg-[#6fd3a0]" : "bg-[var(--carbon)]"}`} />
            {e.suspended ? "Suspended: hidden from customers" : live ? "Live: customers can see your business" : "Not live yet: waiting for approval"}
          </p>
        </div>
        {live ? <TodayPaper day={day} now={now} /> : <StepsPaper data={data} />}
      </div>
    </div>
  );
}

function Step({ done, current, title, children }: { done: boolean; current: boolean; title: string; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${done ? "border-[var(--teal)] bg-[var(--teal)] text-white" : current ? "border-[var(--ink)] bg-[var(--carbon)]" : "border-[var(--rule)]"}`}
      >
        {done ? (
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6">
            <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : null}
      </span>
      <div>
        <p className="font-semibold">
          {title}
          <span className="sr-only">{done ? " (done)" : current ? " (to do now)" : " (later)"}</span>
        </p>
        {children ? <div className="text-sm">{children}</div> : null}
      </div>
    </li>
  );
}

function StepsPaper({ data }: { data: BusinessHomeData }) {
  const { permit } = data;
  const active = data.services.filter((s) => s.isActive).length;
  const permitSent = permit.status === "pending" || permit.status === "approved";
  return (
    <div className="top-paper relative mb-3 mr-4 text-[var(--ink)]">
      <div aria-hidden="true" className="absolute inset-0 translate-x-4 translate-y-3 rotate-[1.5deg] rounded bg-[var(--pink)]" />
      <div aria-hidden="true" className="absolute inset-0 translate-x-2 translate-y-1.5 rotate-[0.75deg] rounded bg-[var(--carbon)]" />
      <section id="steps" aria-labelledby="steps-h" className="relative rounded bg-white p-5">
        <h2 id="steps-h" className="border-b-2 border-[var(--ink)] pb-3 text-lg font-bold tracking-tight">
          Steps to go live
        </h2>
        <ol className="mt-4 space-y-4">
          <Step done={active > 0} current={active === 0} title="Add your services">
            {active ? `${active} service${active === 1 ? "" : "s"} listed. ` : "List what you offer, with a starting price. "}
            <Link href="/business/services" className="font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
              {active ? "Manage services" : "Add services"}
            </Link>
          </Step>
          <Step done={permitSent} current={active > 0 && !permitSent} title="Upload your business permit">
            {permit.status === "rejected" ? "Your permit was not accepted. Upload it again below." : permitSent ? (permit.submittedAt ? `Sent on ${formatDate(permit.submittedAt)}.` : "Sent.") : "A clear photo or scan. The form is below."}
          </Step>
          <Step done={false} current={active > 0 && permitSent} title="The administrator approves it">
            Customers can then find and book your business.
          </Step>
        </ol>
      </section>
    </div>
  );
}

export function BusinessOverview({ data, day }: Props) {
  const { establishment: e, permit } = data;
  const live = e.status === "approved";
  // a suspended business can't answer new requests
  const todos = day.todos.filter((t) => !isOnHold(t.status, e.suspended));

  return (
    <div className="space-y-12">
      {live ? (
        <div>
          {day.error ? (
            <p role="alert" className="mb-6 font-medium text-[var(--danger)]">
              Some of this could not be loaded. Refresh to try again.
            </p>
          ) : null}
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] lg:items-start lg:gap-8">
            <NeedsYou todos={todos} />
            <div className="min-w-0 space-y-10">
              <MoneyBox day={day} />
              <NextJobs jobs={day.next} />
            </div>
          </div>
        </div>
      ) : null}

      {/* not needed every day */}
      <div className={`grid gap-10 lg:grid-cols-2 lg:items-start lg:gap-8 ${live ? "border-t-2 border-dashed border-[var(--ink)]/20 pt-10" : ""}`}>
        <section id="details" aria-labelledby="details-h" className="min-w-0">
          <h2 id="details-h" className={heading}>
            Business details
          </h2>
          <div className={`mt-4 p-5 ${sheet}`}>
            <DetailsCard details={e} />
          </div>
        </section>
        <div className={`min-w-0 space-y-10 ${live ? "" : "lg:order-first"}`}>
          <section id="permit" aria-labelledby="permit-h">
            <h2 id="permit-h" className={heading}>
              Business permit
            </h2>
            <div className={`mt-4 p-5 ${sheet}`}>
              <PermitCard permit={permit} permitNumber={e.permitNumber} />
            </div>
          </section>
          {live ? (
            <section id="ratings" aria-labelledby="ratings-h">
              <h2 id="ratings-h" className={heading}>
                Ratings
              </h2>
              <div className={`mt-4 p-5 ${sheet}`}>
                <OwnRatings establishmentId={e.id} />
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}