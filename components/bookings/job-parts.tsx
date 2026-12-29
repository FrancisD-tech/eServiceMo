// The job after a booking is confirmed: progress and bill. Read-only,
// shown to both the customer and the business.
import { Card } from "@/components/bookings/booking-parts";
import type { BookingDetail } from "@/lib/bookings/data";
import { formatDateTime, type BookingStatus } from "@/lib/bookings/status";
import { formatPeso } from "@/lib/business/format";
import { isDelivery, isJob, isStepLocked, workflowOf } from "@/lib/workflow";

type Stage = { label: string; from: BookingStatus[]; events: string[] };

function stagesOf(b: BookingDetail, side: "customer" | "business"): Stage[] {
  const delivery = isDelivery(b);
  return [
    { label: "Date set", from: ["scheduled"], events: ["job_scheduled", "date_accepted"] },
    { label: side === "customer" ? "Crew on the way to you" : "Crew on the way to the customer", from: ["on_the_way"], events: ["job_on_the_way"] },
    ...(delivery ? [] : [{ label: "Crew arrived, work started", from: ["in_progress", "paused"] as BookingStatus[], events: ["job_in_progress"] }]),
    { label: delivery ? "Food delivered" : "Work finished", from: ["done", "balance_due", "balance_review"], events: ["job_done", "job_delivered"] },
    { label: "Fully paid", from: ["completed"], events: ["job_completed"] },
  ];
}

export function JobProgress({ b, side }: { b: BookingDetail; side: "customer" | "business" }) {
  if (!isJob(b.status)) return null;
  const stages = stagesOf(b, side);
  const now = stages.findIndex((s) => s.from.includes(b.status)); // -1 while only confirmed
  // a step ticked too early doesn't count as done
  const steps = workflowOf(b.business?.tradeSlug).steps(b).map((s) => ({ ...s, doneAt: isStepLocked(s, b.status) ? undefined : b.checklist[s.key] }));
  const when = (kinds: string[]) => b.events.findLast((e) => kinds.includes(e.kind))?.createdAt;
  const stageNow = now < 0 ? "" : ` (now: ${b.status === "paused" ? "paused" : stages[now].label.toLowerCase()})`;
  const details = (
    <>
      <ol className={`space-y-3 ${side === "customer" ? "mt-2" : "mt-4"}`}>
        {stages.map((s, i) => {
          const reached = i <= now;
          const at = reached ? when(s.events) : undefined;
          return (
            <li key={s.label} className="flex items-start gap-3" aria-current={i === now ? "step" : undefined}>
              <span aria-hidden="true" className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-xs ${reached ? "border-[var(--teal)] bg-[var(--teal)] text-white" : "border-[var(--rule)] bg-white"}`}>
                {reached ? "\u2713" : ""}
              </span>
              <span className={reached ? "font-medium" : ""}>
                {s.label}
                {i === now && b.status === "paused" ? " (paused)" : ""}
                <span className="sr-only">{reached ? ", done" : ", not yet"}</span>
                {at ? <span className="block text-sm font-normal">{formatDateTime(at)}</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
      {/* the business ticks these in its own panel while the job is open */}
      {steps.length && (side === "customer" || ["done", "balance_due", "balance_review", "completed"].includes(b.status)) ? (
        <div className="mt-5 border-t border-[var(--rule)] pt-4">
          <h3 className="text-sm font-semibold">Steps</h3>
          <ul className="mt-2 space-y-1">
            {steps.map((s) => (
              <li key={s.key} className="flex flex-wrap justify-between gap-x-4">
                <span className="[overflow-wrap:anywhere]">{s.label}</span>
                <span className={`text-sm ${s.doneAt ? "text-[var(--teal)]" : ""}`}>{s.doneAt ? `Done, ${formatDateTime(s.doneAt)}` : "Not yet"}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
  return (
    <Card title="Progress">
      {b.scheduledAt ? (
        <p>
          Schedule: <strong>{formatDateTime(b.scheduledAt)}</strong>
        </p>
      ) : (
        <p>No date yet.</p>
      )}
      {side === "customer" ? (
        // open at first; the date and the latest step stay visible when it is hidden
        <details open className="group mt-2">
          <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Show progress{stageNow}</span>
            <span className="hidden group-open:inline">Hide progress</span>
          </summary>
          {details}
        </details>
      ) : (
        details
      )}
    </Card>
  );
}

// quotation + agreed extras - confirmed payments = balance
export function JobBill({ b }: { b: BookingDetail }) {
  if (!isJob(b.status) || b.quoteTotal === null) return null;
  const agreed = b.charges.filter((c) => c.status === "agreed");
  if (b.finalTotal === null && b.charges.length === 0 && b.paid === 0) return null;
  const row = "flex justify-between gap-4";
  return (
    <Card title={b.finalTotal === null ? "Bill so far" : "Final bill"}>
      <dl className="space-y-1.5">
        <div className={row}>
          <dt>Quotation</dt>
          <dd className="tabular-nums">{formatPeso(b.quoteTotal)}</dd>
        </div>
        {agreed.map((c) => (
          <div key={c.id} className={row}>
            <dt className="min-w-0 [overflow-wrap:anywhere]">
              {c.label}
              <span className="block text-sm text-[var(--ink)]/70">{c.reason}</span>
            </dt>
            <dd className="shrink-0 tabular-nums">{formatPeso(c.amount)}</dd>
          </div>
        ))}
        <div className={`${row} border-t border-[var(--rule)] pt-2 font-semibold`}>
          <dt>Total</dt>
          <dd className="tabular-nums">{formatPeso(b.finalTotal ?? agreed.reduce((t, c) => t + c.amount, b.quoteTotal))}</dd>
        </div>
        <div className={row}>
          <dt>Paid</dt>
          <dd className="tabular-nums">{formatPeso(b.paid)}</dd>
        </div>
        <div className={`${row} text-lg font-bold`}>
          <dt>Balance</dt>
          <dd className="tabular-nums">{formatPeso(b.balance)}</dd>
        </div>
      </dl>
      {b.charges.some((c) => c.status !== "agreed") ? (
        <ul className="mt-3 space-y-1 border-t border-[var(--rule)] pt-3 text-sm">
          {b.charges
            .filter((c) => c.status !== "agreed")
            .map((c) => (
              <li key={c.id} className={row}>
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {c.label}: {c.status === "pending" ? "waiting for the customer's answer" : "refused, not added"}
                </span>
                <span className="shrink-0 tabular-nums">{formatPeso(c.amount)}</span>
              </li>
            ))}
        </ul>
      ) : null}
    </Card>
  );
}