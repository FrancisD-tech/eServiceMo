import Link from "next/link";
import { StatusBadge } from "@/components/bookings/booking-parts";
import { BOOKING_STYLE } from "@/components/customer/booking-top";
import { STAGES, stageOf } from "@/components/customer/current-booking";
import type { BookingDetail } from "@/lib/bookings/data";
import { OPEN_STATUSES, STATUS_INFO, formatDateTime, formatRef } from "@/lib/bookings/status";
import { formatPeso } from "@/lib/business/format";
import { formatPhMobile } from "@/lib/phone";
import { isJob } from "@/lib/workflow";

const part = (d: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-PH", { ...options, timeZone: "Asia/Manila" }).format(d);

// the date that matters now
function dateOf(b: BookingDetail): { label: string; at: Date } {
  if (b.scheduledAt) return { label: "Date set", at: new Date(b.scheduledAt) };
  if (b.status === "survey_scheduled" && b.surveyAt) return { label: "Your visit", at: new Date(b.surveyAt) };
  return { label: "They asked for", at: new Date(`${b.preferredDate}T${b.preferredTime}:00+08:00`) };
}

// the amount that matters now, for the owner
function moneyOf(b: BookingDetail): { label: string; amount: number } | null {
  const pending = b.payments.find((p) => p.status === "pending");
  if (b.status === "completed") return { label: "Received", amount: b.paid };
  if (!OPEN_STATUSES.includes(b.status)) return null;
  if (pending) return { label: "Payment to check", amount: pending.amount };
  if (b.status === "awaiting_down_payment" && b.downPaymentAmount !== null) return { label: "Down payment to receive", amount: b.downPaymentAmount };
  if (b.quoteTotal === null) return null;
  return isJob(b.status) ? { label: "Still to collect", amount: b.balance } : { label: "Quotation", amount: b.quoteTotal };
}

// The dark area of the owner's booking page: who, what happens next, the date and the money.
export function OwnerBookingBand({ b, next, act }: { b: BookingDetail; next: string; act: boolean }) {
  const open = OPEN_STATUSES.includes(b.status);
  const stage = stageOf(b.status);
  const date = dateOf(b);
  const money = moneyOf(b);
  return (
    <div className="mx-auto max-w-5xl px-4 pb-6 pt-3 sm:px-6 sm:pb-12">
      <style>{BOOKING_STYLE}</style>
      <Link href="/business/bookings" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-white/90 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--carbon)]">
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 4l-6 6 6 6" />
        </svg>
        All bookings
      </Link>
      <div className="mt-2 grid gap-6 sm:mt-3 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-center lg:gap-12">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <StatusBadge status={b.status} side="business" />
            <span className="text-sm tabular-nums">{formatRef(b.refNo)}</span>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] [overflow-wrap:anywhere] sm:text-5xl">{b.serviceName}</h1>
          <p className="mt-2 text-lg [overflow-wrap:anywhere]">For {b.customerName}</p>
          <p className="mt-3 max-w-[32rem] text-white/85 sm:mt-4 sm:text-lg">{next}</p>
          {b.customerPhone && open ? (
            <a
              href={`tel:${b.customerPhone}`}
              className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md border border-white/50 px-4 font-medium transition-colors hover:bg-white hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--carbon)]"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                <path d="M5 4h4l1.5 5L8 10.5a12 12 0 0 0 5.5 5.5L15 13.5l5 1.5v4a1.5 1.5 0 0 1-1.5 1.5A15.5 15.5 0 0 1 3.5 5.5 1.5 1.5 0 0 1 5 4z" />
              </svg>
              Call {formatPhMobile(b.customerPhone)}
            </a>
          ) : null}
        </div>

        <div className="top-paper relative mb-3 mr-4 text-[var(--ink)]">
          <div aria-hidden="true" className="absolute inset-0 translate-x-4 translate-y-3 rotate-[2deg] rounded bg-[var(--pink)]" />
          <div aria-hidden="true" className="absolute inset-0 translate-x-2 translate-y-1.5 rotate-1 rounded bg-[var(--carbon)]" />
          <div className="relative grid grid-cols-[6.5rem_minmax(0,1fr)] overflow-hidden rounded bg-white sm:grid-cols-[9rem_minmax(0,1fr)]">
            <div className={`flex flex-col items-center justify-center border-r-2 border-dashed border-[var(--ink)]/30 px-2 py-4 text-center sm:py-6 ${act ? "bg-[var(--carbon)]" : "bg-[#f4f8f8]"}`}>
              <p className="text-sm">{date.label}</p>
              <p className="mt-1 text-4xl font-extrabold leading-none tracking-tight tabular-nums sm:text-6xl">{part(date.at, { day: "numeric" })}</p>
              <p className="mt-1 text-lg font-bold">{part(date.at, { month: "short", year: "numeric" })}</p>
              <p className="mt-1 text-sm">{part(date.at, { weekday: "long" })}</p>
              <p className="text-sm tabular-nums">{part(date.at, { hour: "numeric", minute: "2-digit" }).toUpperCase()}</p>
            </div>
            <div className="flex min-w-0 flex-col justify-center p-4 sm:p-6">
              {money ? (
                <>
                  <p>{money.label}</p>
                  <p className="text-xl font-extrabold tracking-tight tabular-nums [overflow-wrap:anywhere] min-[380px]:text-2xl sm:text-3xl">{formatPeso(money.amount)}</p>
                  {b.status === "completed" ? <p className="paid-stamp mt-4 w-fit rounded border-[3px] border-[var(--teal)] px-3 py-0.5 text-lg font-bold text-[var(--teal)]">Fully paid</p> : null}
                </>
              ) : (
                <p className="font-medium">{open ? "No price yet. You set it in the quotation." : "This booking is closed."}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {b.status === "declined" || b.status === "cancelled" ? null : (
        <div className="mt-6 sm:mt-9">
          <div className="grid grid-cols-5 gap-1.5" role="img" aria-label={`Step ${stage} of 5: ${STAGES[stage - 1]}`}>
            {STAGES.map((s, i) => (
              <div key={s} aria-hidden="true">
                <span className="block h-2 overflow-hidden rounded-full bg-white/20">
                  {i < stage ? <span className="top-bar block h-full rounded-full bg-[var(--carbon)]" style={{ animationDelay: `${200 + i * 90}ms` }} /> : null}
                </span>
                <span className={`mt-1.5 hidden text-sm sm:block ${i === stage - 1 ? "font-bold" : "text-white/80"}`}>{s}</span>
              </div>
            ))}
          </div>
          <p aria-hidden="true" className="mt-2 text-sm sm:hidden">
            Step {stage} of 5: <strong>{STAGES[stage - 1]}</strong>
          </p>
        </div>
      )}
    </div>
  );
}

const ANSWERS: Record<string, string> = {
  date_refused: "The customer refused the new date",
  date_accepted: "The customer accepted the new date",
  charge_refused: "The customer refused the extra charge",
  charge_agreed: "The customer agreed to the extra charge",
};

// The customer's answer, on top of To do until something else happens.
export function CustomerAnswer({ events }: { events: BookingDetail["events"] }) {
  const last = events.at(-1);
  if (!last || !ANSWERS[last.kind]) return null;
  return (
    <section aria-labelledby="answer-h" className="rounded bg-[var(--carbon)] p-5">
      <h2 id="answer-h" className="text-lg font-bold tracking-tight">
        {ANSWERS[last.kind]}
      </h2>
      {last.note ? <p className="mt-1 [overflow-wrap:anywhere]">{last.note}</p> : null}
      <p className="mt-1 text-sm">{formatDateTime(last.createdAt)}</p>
    </section>
  );
}

// shown in To do when the owner has nothing to do now; empty = there is something to do
export function waitingText(b: BookingDetail): string {
  if (b.status === "awaiting_down_payment") return "Nothing to do until the customer sends the receipt. You get a notification when it arrives.";
  if (b.status === "quoted") return "Nothing to do until the customer answers. You get a notification.";
  if (b.status === "completed") return "Nothing left to do. The job is finished and fully paid.";
  if (b.status === "declined") return "Nothing left to do. This booking was declined.";
  if (b.status === "cancelled") return "Nothing left to do. This booking was cancelled.";
  return "";
}

// what happens now, for the top of the page
export function nextText(b: BookingDetail, o: { onHold: boolean; catering: boolean; delivery: boolean }): string {
  if (o.onHold) return "On hold while your business is suspended, because no payment was sent yet. You can continue when your business is back.";
  if (o.catering && b.status === "requested" && !b.needsSiteVisit) {
    if (b.wantsDecor) return "New request with decoration. Call the customer about the design, then send the quotation or visit the venue first.";
    return o.delivery ? "New request, food delivery only. Send a quotation or decline it." : "New request. Send a quotation or decline it.";
  }
  return STATUS_INFO[b.status].businessNext;
}