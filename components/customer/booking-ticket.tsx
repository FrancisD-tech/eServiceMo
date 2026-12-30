import Link from "next/link";
import { StatusBadge } from "@/components/bookings/booking-parts";
import { BUTTON, STAGES, stageOf } from "@/components/customer/current-booking";
import type { BookingListItem } from "@/lib/bookings/data";
import { STATUS_INFO, formatDateLong, formatRef, formatTime12 } from "@/lib/bookings/status";
import { formatPeso } from "@/lib/business/format";

const MANILA = "Asia/Manila";
const part = (d: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-PH", { ...options, timeZone: MANILA }).format(d);

// The agreed date, or the date the customer asked for.
function dateOf(item: BookingListItem): Date {
  return new Date(item.scheduledAt ?? `${item.preferredDate}T${item.preferredTime}:00+08:00`);
}

// Small animations for this page. They stop for people who turned on "reduce motion".
export const TICKET_STYLE = `
  @keyframes ticket-in { from { opacity: 0; transform: translateY(14px); } }
  @keyframes ticket-bar { from { transform: scaleX(0); } }
  .ticket-bar { transform-origin: left; }
  @media (prefers-reduced-motion: no-preference) {
    .ticket-in { animation: ticket-in 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
    .ticket-bar { animation: ticket-bar 0.4s ease-out both; }
  }
`;

// The two half circles where the date part tears off.
function Perforation() {
  return (
    <span aria-hidden="true" className="absolute inset-y-0 right-0 border-r-2 border-dashed border-[var(--ink)]/30">
      <span className="absolute -right-[11px] -top-2.5 h-5 w-5 rounded-full bg-[var(--glass)]" />
      <span className="absolute -bottom-2.5 -right-[11px] h-5 w-5 rounded-full bg-[var(--glass)]" />
    </span>
  );
}

// One booking that is still open, as a job order with a tear-off date.
export function BookingTicket({ item, index = 0 }: { item: BookingListItem; index?: number }) {
  const action = BUTTON[item.status];
  const stage = stageOf(item.status);
  const when = dateOf(item);
  return (
    <li className="ticket-in relative" style={{ animationDelay: `${Math.min(index, 5) * 70}ms` }}>
      {/* the copy behind the paper: only for a booking that needs the customer */}
      {action ? <span aria-hidden="true" className="absolute inset-0 translate-x-1.5 translate-y-2 rotate-[0.5deg] rounded bg-[var(--pink)]" /> : null}
      <article aria-labelledby={`b-${item.id}`} className="group relative grid grid-cols-[5.25rem_minmax(0,1fr)] overflow-hidden rounded bg-white transition-shadow hover:shadow-[0_0_0_2px_var(--ink)] sm:grid-cols-[8.5rem_minmax(0,1fr)]">
        <div className={`relative flex flex-col items-center px-2 py-5 text-center sm:justify-center ${action ? "bg-[var(--carbon)]" : "bg-[#f4f8f8]"}`}>
          <p className="text-sm">{item.scheduledAt ? "Date set" : "Preferred"}</p>
          <p className="mt-1 text-4xl font-extrabold leading-none tracking-tight tabular-nums sm:text-6xl">{part(when, { day: "numeric" })}</p>
          <p className="mt-1 font-bold sm:text-lg">{part(when, { month: "short" })}</p>
          <p className="mt-1 text-sm">{part(when, { weekday: "short" })}</p>
          <p className="text-sm tabular-nums">{part(when, { hour: "numeric", minute: "2-digit" }).toUpperCase()}</p>
          <Perforation />
        </div>

        <div className="grid min-w-0 gap-x-8 gap-y-4 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="min-w-0">
            {/* long labels may wrap on very small phones */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 [&>span]:whitespace-normal">
              <StatusBadge status={item.status} side="customer" />
              <span className="text-sm tabular-nums">{formatRef(item.refNo)}</span>
            </div>
            <h3 id={`b-${item.id}`} className="mt-2.5 text-xl font-bold leading-snug tracking-tight [overflow-wrap:anywhere] sm:text-2xl">
              {item.serviceName}
            </h3>
            <p className="[overflow-wrap:anywhere]">{item.otherParty}</p>
            <p className="mt-3 max-w-[34rem]">{STATUS_INFO[item.status].customerNext}</p>
          </div>

          <div className="flex min-w-0 flex-col gap-4 lg:justify-between">
            {item.quoteTotal !== null ? (
              <p className="lg:text-right">
                <span className="block text-sm">Quotation</span>
                <span className="text-xl font-bold tabular-nums">{formatPeso(item.quoteTotal)}</span>
              </p>
            ) : (
              <p className="text-sm lg:text-right">No price yet</p>
            )}
            {/* the link covers the whole ticket */}
            <Link
              href={`/bookings/${item.id}`}
              className={`flex min-h-12 items-center justify-center rounded-md px-4 py-2 text-center leading-snug font-medium transition-colors after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] ${
                action ? "bg-[var(--ink)] text-white group-hover:bg-[var(--teal)]" : "border border-[var(--ink)] group-hover:bg-[var(--glass)]"
              }`}
            >
              {action ?? "Open booking"}
              <span className="sr-only">, {item.serviceName}</span>
            </Link>
          </div>

          <div className="lg:col-span-2">
            <div className="grid grid-cols-5 gap-1" role="img" aria-label={`Step ${stage} of 5: ${STAGES[stage - 1]}`}>
              {STAGES.map((s, i) => (
                <div key={s} aria-hidden="true">
                  <span className="block h-1.5 overflow-hidden rounded-full bg-[var(--rule)]/60">
                    {i < stage ? <span className="ticket-bar block h-full rounded-full bg-[var(--teal)]" style={{ animationDelay: `${250 + i * 90}ms` }} /> : null}
                  </span>
                  <span className={`mt-1 hidden text-sm sm:block ${i === stage - 1 ? "font-bold" : ""}`}>{s}</span>
                </div>
              ))}
            </div>
            <p aria-hidden="true" className="mt-1.5 text-sm sm:hidden">
              Step {stage} of 5: <strong>{STAGES[stage - 1]}</strong>
            </p>
          </div>
        </div>
      </article>
    </li>
  );
}

// Finished, declined and cancelled bookings: one line each.
export function PastBookings({ items }: { items: BookingListItem[] }) {
  return (
    <ul className="divide-y divide-dashed divide-[var(--ink)]/25 rounded bg-white px-4 sm:px-6">
      {items.map((b) => {
        const paid = b.status === "completed";
        return (
          <li key={b.id} className="group relative grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0">
              <Link
                href={`/bookings/${b.id}`}
                className="text-lg font-bold leading-snug [overflow-wrap:anywhere] after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-[var(--teal)]"
              >
                {b.serviceName}
              </Link>
              <p className="[overflow-wrap:anywhere]">{b.otherParty}</p>
              <p className="text-sm">
                {b.scheduledAt ? part(dateOf(b), { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : `Preferred: ${formatDateLong(b.preferredDate)}, ${formatTime12(b.preferredTime)}`}
                <span className="ml-3 tabular-nums">{formatRef(b.refNo)}</span>
              </p>
            </div>
            <div className="mt-1 sm:mt-0">
              {paid ? (
                <span className="inline-block -rotate-3 rounded border-2 border-[var(--teal)] px-2.5 py-0.5 font-bold text-[var(--teal)]">Fully paid</span>
              ) : (
                <StatusBadge status={b.status} side="customer" />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// Shown before the first booking: a blank job order.
export function EmptyTicket() {
  return (
    <div className="ticket-in relative grid grid-cols-[5.25rem_minmax(0,1fr)] overflow-hidden rounded bg-white sm:grid-cols-[8.5rem_minmax(0,1fr)]">
      <div aria-hidden="true" className="relative flex items-center justify-center bg-[var(--carbon)] px-2 py-10">
        <svg viewBox="0 0 24 24" className="h-10 w-10 sm:h-14 sm:w-14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 5h16v15H4zM4 9.5h16M8 3v4M16 3v4M12 12.5v4.5M9.75 14.75h4.5" />
        </svg>
        <Perforation />
      </div>
      <div className="p-5 sm:p-8">
        <h2 className="text-2xl font-extrabold tracking-tight">No bookings yet</h2>
        <p className="mt-2 max-w-md">Choose a business and send a request. Your job order shows here, with its date, its price and what to do next.</p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex min-h-12 items-center justify-center rounded-md bg-[var(--ink)] px-6 font-medium text-white transition-colors hover:bg-[var(--teal)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
        >
          Choose a service
        </Link>
      </div>
    </div>
  );
}