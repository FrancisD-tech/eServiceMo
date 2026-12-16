// Read-only pieces of a booking page, shared by the customer and business views.
// Plain server components (no browser code).
import Link from "next/link";
import { formatDuration, formatPeso } from "@/lib/business/format";
import type { BookingDetail, BookingListItem, BookingPayment } from "@/lib/bookings/data";
import { describeJobDetails } from "@/lib/bookings/job-fields";
import { formatWorkingDays, type Policies } from "@/lib/bookings/policies";
import {
  EVENT_LABEL,
  STATUS_INFO,
  TONE_CLASS,
  formatDateLong,
  formatDateTime,
  formatRef,
  formatTime12 as fmtTime,
  type BookingStatus,
} from "@/lib/bookings/status";
import { paymentMethodLabel } from "@/lib/bookings/validation";
import { formatBarangayLabel } from "@/lib/locations";

export function StatusBadge({ status, side }: { status: BookingStatus; side: "customer" | "business" }) {
  const info = STATUS_INFO[status];
  const tone = side === "customer" ? info.customerTone : info.businessTone;
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium ${TONE_CLASS[tone]}`}>
      {info.label}
    </span>
  );
}

export function Card({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  const hid = id ?? title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <section aria-labelledby={`${hid}-h`} className="rounded-xl border border-[var(--rule)] bg-white p-5">
      <h2 id={`${hid}-h`} className="text-lg font-bold tracking-tight">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-2 [overflow-wrap:anywhere]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-medium">{k}</dt>
          <dd className="min-w-0">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function BookingListCard({ item, href, side, position }: { item: BookingListItem; href: string; side: "customer" | "business"; position?: number }) {
  return (
    <li>
      <Link
        href={href}
        className="block rounded-xl border border-[var(--rule)] bg-white p-4 hover:border-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
      >
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            <p className="text-sm">
              {formatRef(item.refNo)}
              {position ? ` · No. ${position} in line` : ""}
            </p>
            <p className="text-lg font-semibold [overflow-wrap:anywhere]">{item.serviceName}</p>
            <p className="[overflow-wrap:anywhere]">{item.otherParty}</p>
          </div>
          <StatusBadge status={item.status} side={side} />
        </div>
        <p className="mt-2 text-sm">
          Preferred: {formatDateLong(item.preferredDate)}, {fmtTime(item.preferredTime)} · Brgy. {item.barangay}
          {item.quoteTotal !== null ? ` · ${formatPeso(item.quoteTotal)}` : ""}
        </p>
      </Link>
    </li>
  );
}

export function NextStep({ status, side }: { status: BookingStatus; side: "customer" | "business" }) {
  const info = STATUS_INFO[status];
  return <p className="mt-2 max-w-2xl">{side === "customer" ? info.customerNext : info.businessNext}</p>;
}

export function RequestDetails({ b, tradeSlug }: { b: BookingDetail; tradeSlug: string | null }) {
  const extra = describeJobDetails(tradeSlug, b.jobDetails);
  return (
    <Card title="Request">
      <Facts
        rows={[
          ["Service", b.serviceName],
          ["Preferred", `${formatDateLong(b.preferredDate)}, ${fmtTime(b.preferredTime)}`],
          ["Address", `${b.addressLine}, ${formatBarangayLabel(b.barangay)}`],
          ...(b.landmark ? ([["Landmark", b.landmark]] as [string, string][]) : []),
          ...extra,
          ...(b.siteNotes ? ([["Site access", b.siteNotes]] as [string, string][]) : []),
        ]}
      />
      <p className="mt-4 font-medium">Description</p>
      <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{b.details}</p>
      {b.photoUrls.length ? (
        <>
          <p className="mt-4 font-medium">Photos</p>
          <ul className="mt-2 grid grid-cols-3 gap-2">
            {b.photoUrls.map((u, i) => (
              <li key={u}>
                <a
                  href={u}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt={`Photo ${i + 1} of the job`} className="aspect-square w-full rounded-md border border-[var(--rule)] bg-[var(--glass)] object-cover" />
                  <span className="sr-only">(opens full size in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Card>
  );
}

export function SurveyDetails({ b }: { b: BookingDetail }) {
  if (!b.surveyAt) return null;
  return (
    <Card title="Site visit">
      <Facts rows={[["When", formatDateTime(b.surveyAt)], ...(b.surveyNote ? ([["Note", b.surveyNote]] as [string, string][]) : [])]} />
      <p className="mt-2 text-sm">{b.surveyPassed ? "The visit time has passed." : "The business will come to check the job at this time."}</p>
    </Card>
  );
}

export function QuoteDetails({ b }: { b: BookingDetail }) {
  if (!b.quotedAt || b.quoteTotal === null) return null;
  const pct = b.downPaymentPercent ?? 0;
  const dp = b.downPaymentAmount ?? 0;
  return (
    <Card title="Quotation">
      <table className="w-full text-left">
        <caption className="sr-only">Quotation lines</caption>
        <thead>
          <tr className="border-b border-[var(--rule)] text-sm">
            <th scope="col" className="py-2 pr-3 font-medium">
              Item
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {b.quoteItems.map((it, i) => (
            <tr key={i} className="border-b border-[var(--rule)]/60">
              <td className="py-2 pr-3 [overflow-wrap:anywhere]">{it.label}</td>
              <td className="py-2 text-right tabular-nums">{formatPeso(it.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="pt-3 pr-3 text-lg">
              Total
            </th>
            <td className="pt-3 text-right text-lg font-bold tabular-nums">{formatPeso(b.quoteTotal)}</td>
          </tr>
          <tr>
            <th scope="row" className="pt-1 pr-3 font-medium">
              {pct > 0 ? `Down payment (${pct}%)` : "Down payment"}
            </th>
            <td className="pt-1 text-right tabular-nums">{pct > 0 ? formatPeso(dp) : "None, pay after the job"}</td>
          </tr>
          {pct > 0 ? (
            <tr>
              <th scope="row" className="pt-1 pr-3 font-medium">
                Balance after the job
              </th>
              <td className="pt-1 text-right tabular-nums">{formatPeso(Math.round((b.quoteTotal - dp) * 100) / 100)}</td>
            </tr>
          ) : null}
        </tfoot>
      </table>
      <div className="mt-4">
        <Facts
          rows={[
            ...(b.quoteDurationMinutes ? ([["Work time", `About ${formatDuration(b.quoteDurationMinutes)}`]] as [string, string][]) : []),
            ...(b.quoteValidUntil ? ([["Valid until", formatDateLong(b.quoteValidUntil)]] as [string, string][]) : []),
            ...(b.quoteNote ? ([["Note", b.quoteNote]] as [string, string][]) : []),
          ]}
        />
      </div>
    </Card>
  );
}

const PAY_STATUS: Record<BookingPayment["status"], string> = {
  pending: "Being checked",
  approved: "Confirmed",
  rejected: "Not accepted",
};

export function PaymentList({ payments }: { payments: BookingPayment[] }) {
  if (payments.length === 0) return null;
  return (
    <Card title="Payments">
      <ul className="space-y-3">
        {payments.map((p) => (
          <li key={p.id} className="flex gap-3 rounded-lg border border-[var(--rule)] p-3">
            {p.receiptUrl ? (
              <a
                href={p.receiptUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.receiptUrl} alt={`Receipt, reference ${p.referenceNo}`} className="h-24 w-20 rounded-md border border-[var(--rule)] bg-[var(--glass)] object-cover" />
                <span className="sr-only">(opens full size in a new tab)</span>
              </a>
            ) : (
              <span className="flex h-24 w-20 shrink-0 items-center justify-center rounded-md bg-[var(--glass)] text-center text-xs">No preview</span>
            )}
            <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
              <p className="text-base font-semibold">
                {formatPeso(p.amount)} · {p.kind === "down_payment" ? "Down payment" : "Balance"}
              </p>
              <p>
                {paymentMethodLabel(p.method)}, ref. {p.referenceNo}
              </p>
              <p>Sent {formatDateTime(p.createdAt)}</p>
              <p className={`mt-1 font-medium ${p.status === "rejected" ? "text-[var(--danger)]" : p.status === "approved" ? "text-[var(--teal)]" : ""}`}>
                {PAY_STATUS[p.status]}
                {p.reviewNotes ? `: ${p.reviewNotes}` : ""}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function Timeline({ events }: { events: BookingDetail["events"] }) {
  if (events.length === 0) return null;
  return (
    <Card title="History">
      <ol className="space-y-3 border-l-2 border-[var(--rule)] pl-4">
        {events.map((e) => (
          <li key={e.id} className="relative">
            <span aria-hidden="true" className="absolute -left-[1.4rem] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-[var(--teal)]" />
            <p className="font-medium">{EVENT_LABEL[e.kind] ?? e.kind}</p>
            <p className="text-sm">
              {formatDateTime(e.createdAt)}
              {e.note ? ` · ${e.note}` : ""}
            </p>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function PolicyFacts({ policies }: { policies: Policies }) {
  const rows: [string, string][] = [
    ["Open", `${formatWorkingDays(policies.workingDays)}, ${fmtTime(policies.opensAt)} to ${fmtTime(policies.closesAt)}`],
    ["Down payment", policies.downPaymentPercent > 0 ? `${policies.downPaymentPercent}% of the quotation before the job` : "None, pay after the job"],
  ];
  if (policies.overtimePolicy) rows.push(["Longer jobs", policies.overtimePolicy]);
  if (policies.reschedulePolicy) rows.push(["Rescheduling", policies.reschedulePolicy]);
  if (policies.cancellationPolicy) rows.push(["Cancelling", policies.cancellationPolicy]);
  if (policies.otherPolicy) rows.push(["Other rules", policies.otherPolicy]);
  return <Facts rows={rows} />;
}