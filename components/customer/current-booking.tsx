import Link from "next/link";
import { StatusBadge } from "@/components/bookings/booking-parts";
import type { BookingListItem } from "@/lib/bookings/data";
import { STATUS_INFO, formatDateLong, formatDateTime, formatRef, formatTime12, type BookingStatus } from "@/lib/bookings/status";

export const STAGES = ["Request", "Quotation", "Confirmed", "Job", "Paid"];

// how many of the 5 stages are reached
export function stageOf(status: BookingStatus): number {
  if (status === "requested" || status === "survey_scheduled") return 1;
  if (status === "quoted" || status === "awaiting_down_payment" || status === "down_payment_review") return 2;
  if (status === "ready_to_schedule" || status === "scheduled") return 3;
  if (status === "completed") return 5;
  return 4;
}

// the button says what to do next
export const BUTTON: Partial<Record<BookingStatus, string>> = {
  quoted: "Check the quotation",
  awaiting_down_payment: "Pay the down payment",
  balance_due: "Pay the balance",
};

// The booking that matters most now, as a job order at the top of Home.
export function CurrentBooking({ item, needYou }: { item: BookingListItem; needYou: number }) {
  const stage = stageOf(item.status);
  const action = BUTTON[item.status];
  return (
    <section aria-labelledby="current-h" className="home-paper w-full max-w-md lg:justify-self-end">
      <div className="relative mb-3 mr-4">
        <div aria-hidden="true" className="absolute inset-0 translate-x-4 translate-y-3 rotate-[2.5deg] rounded bg-[var(--pink)]" />
        <div aria-hidden="true" className="absolute inset-0 translate-x-2 translate-y-1.5 rotate-[1.2deg] rounded bg-[var(--carbon)]" />
        <div className="relative rounded bg-white p-5 text-[var(--ink)]">
          <div className="flex items-baseline justify-between gap-3 border-b-2 border-[var(--ink)] pb-2">
            <h2 id="current-h" className="text-lg font-bold">
              Your booking
            </h2>
            <p className="text-sm">{formatRef(item.refNo)}</p>
          </div>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
            <div className="min-w-0">
              <p className="text-xl font-bold leading-snug [overflow-wrap:anywhere]">{item.serviceName}</p>
              <p className="[overflow-wrap:anywhere]">{item.otherParty}</p>
              <p className="text-sm">
                {item.scheduledAt ? formatDateTime(item.scheduledAt) : `Preferred: ${formatDateLong(item.preferredDate)}, ${formatTime12(item.preferredTime)}`}
              </p>
            </div>
            <StatusBadge status={item.status} side="customer" />
          </div>
          <div className="mt-4 grid grid-cols-5 gap-1" role="img" aria-label={`Step ${stage} of 5: ${STAGES[stage - 1]}`}>
            {STAGES.map((s, i) => (
              <div key={s} aria-hidden="true">
                <span className="block h-1.5 overflow-hidden rounded-full bg-[var(--rule)]/60">
                  {i < stage ? <span className="home-bar block h-full rounded-full bg-[var(--teal)]" style={{ animationDelay: `${300 + i * 120}ms` }} /> : null}
                </span>
                <span className={`mt-1 hidden text-xs sm:block ${i === stage - 1 ? "font-bold" : ""}`}>{s}</span>
              </div>
            ))}
          </div>
          <p className="mt-3">{STATUS_INFO[item.status].customerNext}</p>
          <Link
            href={`/bookings/${item.id}`}
            className={`mt-4 flex min-h-12 items-center justify-center rounded-md px-5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] ${
              action ? "bg-[var(--ink)] text-white hover:bg-[var(--teal)]" : "border border-[var(--ink)] hover:bg-[var(--glass)]"
            }`}
          >
            {action ?? "Open booking"}
          </Link>
        </div>
      </div>
      <p className="mt-5 text-sm">
        {needYou > 1 ? `${needYou} bookings need you. ` : ""}
        <Link href="/bookings" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--carbon)]">
          See all bookings
        </Link>
      </p>
    </section>
  );
}