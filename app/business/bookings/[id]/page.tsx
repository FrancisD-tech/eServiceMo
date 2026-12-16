import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BusinessBookingActions } from "@/components/business/booking-actions";
import { Card, Facts, NextStep, PaymentList, QuoteDetails, RequestDetails, StatusBadge, SurveyDetails, Timeline } from "@/components/bookings/booking-parts";
import { CustomerShell } from "@/components/customer/customer-shell";
import { loadBooking } from "@/lib/bookings/data";
import { formatRef, manilaToday } from "@/lib/bookings/status";
import { requireOwner } from "@/lib/business/session";
import { BUSINESS_NAV } from "@/lib/nav";

export const metadata = { title: "Booking | eServiceMo" };

async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwner();
  const { id } = await params;
  const b = await loadBooking(id, { establishmentId: user.establishmentId });
  if (!b) notFound();
  const pending = b.payments.find((p) => p.status === "pending") ?? null;

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={null} navItems={[...BUSINESS_NAV]} profileHref="/dashboard#details" profileLabel="Business details">
      <Link href="/business/bookings" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
        All bookings
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm">{formatRef(b.refNo)}</p>
          <h1 className="text-3xl font-bold tracking-tight [overflow-wrap:anywhere]">{b.serviceName}</h1>
        </div>
        <StatusBadge status={b.status} side="business" />
      </div>
      <NextStep status={b.status} side="business" />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="space-y-6">
          <BusinessBookingActions
            bookingId={b.id}
            status={b.status}
            needsSiteVisit={b.needsSiteVisit}
            surveyAt={b.surveyAt}
            surveyDone={b.surveyPassed}
            downPaymentPercent={b.status === "quoted" ? (b.downPaymentPercent ?? b.policies.downPaymentPercent) : b.policies.downPaymentPercent}
            existingQuote={b.quotedAt ? { items: b.quoteItems, durationMinutes: b.quoteDurationMinutes, note: b.quoteNote } : null}
            pendingPayment={pending ? { id: pending.id, amount: pending.amount, referenceNo: pending.referenceNo } : null}
            today={manilaToday()}
            opensAt={b.policies.opensAt}
            closesAt={b.policies.closesAt}
          />
          <RequestDetails b={b} tradeSlug={b.business?.tradeSlug ?? null} />
          <SurveyDetails b={b} />
          <QuoteDetails b={b} />
          <PaymentList payments={b.payments} />
        </div>
        <div className="space-y-6">
          <Card title="Customer">
            <Facts
              rows={[
                ["Name", b.customerName],
                [
                  "Mobile",
                  b.customerPhone ? (
                    <a href={`tel:${b.customerPhone}`} className="font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
                      {b.customerPhone}
                    </a>
                  ) : (
                    "Not given"
                  ),
                ],
              ]}
            />
          </Card>
          {b.declineReason ? <Card title="Declined">{b.declineReason}</Card> : null}
          {b.cancelReason ? <Card title="Cancel reason">{b.cancelReason}</Card> : null}
          <Timeline events={b.events} />
        </div>
      </div>
    </CustomerShell>
  );
}

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <BookingPage params={props.params} />
    </Suspense>
  );
}