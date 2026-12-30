import Link from "next/link";
import { StatusBadge } from "@/components/bookings/booking-parts";
import { STAGES, stageOf } from "@/components/customer/current-booking";
import type { BookingDetail } from "@/lib/bookings/data";
import { EVENT_LABEL, OPEN_STATUSES, STATUS_INFO, formatDateTime, formatRef } from "@/lib/bookings/status";
import { formatPeso } from "@/lib/business/format";
import { formatBarangayLabel } from "@/lib/locations";
import { isJob } from "@/lib/workflow";

const part = (d: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-PH", { ...options, timeZone: "Asia/Manila" }).format(d);

// Small animations for this page. They stop for people who turned on "reduce motion".
// .plain-cards: the shared cards, without a border on this page.
export const BOOKING_STYLE = `
  .plain-cards > section { border-color: transparent; border-radius: 4px; }
  .paid-stamp { transform: rotate(-6deg); }
  @keyframes top-paper { from { opacity: 0; transform: translateY(24px) rotate(-1.5deg); } }
  @keyframes top-bar { from { transform: scaleX(0); } }
  .top-bar { transform-origin: left; }
  @media (prefers-reduced-motion: no-preference) {
    .top-paper { animation: top-paper 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
    .top-bar { animation: top-bar 0.4s ease-out both; }
  }
`;

// the date that matters now
function dateOf(b: BookingDetail): { label: string; at: Date } {
  if (b.scheduledAt) return { label: "Date set", at: new Date(b.scheduledAt) };
  if (b.status === "survey_scheduled" && b.surveyAt) return { label: "Site visit", at: new Date(b.surveyAt) };
  return { label: "Preferred date", at: new Date(`${b.preferredDate}T${b.preferredTime}:00+08:00`) };
}

// the amount that matters now
function moneyOf(b: BookingDetail): { label: string; amount: number } | null {
  if (b.status === "completed") return { label: "Paid", amount: b.paid };
  if (b.status === "awaiting_down_payment" && b.downPaymentAmount !== null) return { label: "Down payment to pay now", amount: b.downPaymentAmount };
  if (b.status === "balance_due") return { label: "Balance to pay now", amount: b.balance };
  if (b.quoteTotal === null || !OPEN_STATUSES.includes(b.status)) return null;
  return isJob(b.status) ? { label: "Still to pay", amount: b.balance } : { label: "Quotation", amount: b.quoteTotal };
}

// The dark area under the top bar: what it is, what happens next, the date and the money.
export function BookingBand({ b, onHold }: { b: BookingDetail; onHold: boolean }) {
  const open = OPEN_STATUSES.includes(b.status);
  const stage = stageOf(b.status);
  const date = dateOf(b);
  const money = moneyOf(b);
  const act = STATUS_INFO[b.status].customerTone === "action" && !onHold;
  return (
    <div className="mx-auto max-w-5xl px-4 pb-9 pt-3 sm:px-6 sm:pb-12">
      <style>{BOOKING_STYLE}</style>
      <Link href="/bookings" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-white/90 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--carbon)]">
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 4l-6 6 6 6" />
        </svg>
        All bookings
      </Link>
      <div className="mt-3 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-center lg:gap-12">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <StatusBadge status={b.status} side="customer" />
            <span className="text-sm tabular-nums">{formatRef(b.refNo)}</span>
          </div>
          <h1 className="mt-3 text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] [overflow-wrap:anywhere] sm:text-5xl">{b.serviceName}</h1>
          <p className="mt-2 text-lg [overflow-wrap:anywhere]">{b.business?.name ?? b.otherParty}</p>
          {onHold ? null : <p className="mt-4 max-w-[32rem] text-lg text-white/85">{STATUS_INFO[b.status].customerNext}</p>}
          {b.business?.phone && open ? (
            <a
              href={`tel:${b.business.phone}`}
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-md border border-white/50 px-4 font-medium transition-colors hover:bg-white hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--carbon)]"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                <path d="M5 4h4l1.5 5L8 10.5a12 12 0 0 0 5.5 5.5L15 13.5l5 1.5v4a1.5 1.5 0 0 1-1.5 1.5A15.5 15.5 0 0 1 3.5 5.5 1.5 1.5 0 0 1 5 4z" />
              </svg>
              Call {b.business.phone}
            </a>
          ) : null}
        </div>

        <div className="top-paper relative mb-3 mr-4 text-[var(--ink)]">
          <div aria-hidden="true" className="absolute inset-0 translate-x-4 translate-y-3 rotate-[2deg] rounded bg-[var(--pink)]" />
          <div aria-hidden="true" className="absolute inset-0 translate-x-2 translate-y-1.5 rotate-1 rounded bg-[var(--carbon)]" />
          <div className="relative grid grid-cols-[6.5rem_minmax(0,1fr)] overflow-hidden rounded bg-white sm:grid-cols-[9rem_minmax(0,1fr)]">
            <div className={`relative flex flex-col items-center justify-center border-r-2 border-dashed border-[var(--ink)]/30 px-2 py-6 text-center ${act ? "bg-[var(--carbon)]" : "bg-[#f4f8f8]"}`}>
              <p className="text-sm">{date.label}</p>
              <p className="mt-1 text-5xl font-extrabold leading-none tracking-tight tabular-nums sm:text-6xl">{part(date.at, { day: "numeric" })}</p>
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
                <p className="font-medium">{open ? "No price yet. It comes with the quotation." : "This booking is closed."}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {b.status === "declined" || b.status === "cancelled" ? null : (
        <div className="mt-9">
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

// The business reported a delay or paused the job, and nothing happened after that.
export function DelayNote({ events }: { events: BookingDetail["events"] }) {
  const last = events.at(-1);
  if (!last || (last.kind !== "job_delayed" && last.kind !== "job_paused")) return null;
  return (
    <section aria-labelledby="delay-h" className="rounded bg-[var(--carbon)] p-5">
      <h2 id="delay-h" className="text-lg font-bold tracking-tight">
        {last.kind === "job_paused" ? "The job is paused" : "There is a delay"}
      </h2>
      {last.note ? <p className="mt-1 [overflow-wrap:anywhere]">{last.note}</p> : null}
      <p className="mt-1 text-sm">{formatDateTime(last.createdAt)}</p>
    </section>
  );
}

// A part that stays closed until it is needed.
export function Fold({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <details className="group rounded bg-white">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-lg font-bold tracking-tight">{title}</span>
          {note ? <span className="block text-sm [overflow-wrap:anywhere]">{note}</span> : null}
        </span>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="px-5 pb-5 pt-1">{children}</div>
    </details>
  );
}

// Everything that happened, the newest first.
export function BookingHistory({ events }: { events: BookingDetail["events"] }) {
  if (!events.length) return null;
  const list = [...events].reverse();
  return (
    <Fold title="History" note={`Last: ${EVENT_LABEL[list[0].kind] ?? list[0].kind}`}>
      <ol className="space-y-3 border-l-2 border-[var(--rule)] pl-4">
        {list.map((e) => (
          <li key={e.id} className="relative">
            <span aria-hidden="true" className="absolute -left-[1.4rem] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-[var(--teal)]" />
            <p className="font-medium">{EVENT_LABEL[e.kind] ?? e.kind}</p>
            <p className="text-sm">{formatDateTime(e.createdAt)}</p>
            {e.note ? <p className="text-sm [overflow-wrap:anywhere]">{e.note}</p> : null}
          </li>
        ))}
      </ol>
    </Fold>
  );
}

export function BusinessBox({ business }: { business: NonNullable<BookingDetail["business"]> }) {
  const address = [business.address, business.barangay ? formatBarangayLabel(business.barangay) : null].filter(Boolean).join(", ");
  return (
    <section aria-labelledby="business-h" className="rounded bg-white p-5">
      <h2 id="business-h" className="text-lg font-bold tracking-tight">
        Business
      </h2>
      <p className="mt-2 font-medium [overflow-wrap:anywhere]">{business.name}</p>
      {address ? <p className="[overflow-wrap:anywhere]">{address}</p> : null}
      {business.phone ? (
        <p>
          <a href={`tel:${business.phone}`} className="inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
            {business.phone}
          </a>
        </p>
      ) : null}
      {/* a suspended business has no page */}
      {business.suspended ? null : (
        <Link href={`/businesses/${business.id}`} className="mt-2 flex min-h-11 items-center justify-center rounded-md border border-[var(--ink)] px-4 font-medium transition-colors hover:bg-[var(--glass)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]">
          See their services
        </Link>
      )}
    </section>
  );
}