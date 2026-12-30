import { MyRatingCard, RatingPrompt } from "@/components/ratings/rating-parts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { Card, Facts, NextStep, PaymentList, PolicyFacts, QuoteDetails, RequestDetails, StatusBadge, SurveyDetails, Timeline } from "@/components/bookings/booking-parts";
import { CrewCard } from "@/components/bookings/crew-list";
import { JobBill, JobProgress } from "@/components/bookings/job-parts";
import { CustomerBookingActions } from "@/components/customer/booking-customer-actions";
import { JobAnswers } from "@/components/customer/job-answers";
import { PhoneCodeCard } from "@/components/customer/phone-code";
import { CustomerShell } from "@/components/customer/customer-shell";
import { loadBooking } from "@/lib/bookings/data";
import { OPEN_STATUSES, formatRef, isOnHold, manilaToday } from "@/lib/bookings/status";
import { loadCustomerHome } from "@/lib/customer/home";
import { loadPhoneCode } from "@/lib/customer/phone-code";
import { requireCustomer } from "@/lib/customer/session";
import { formatBarangayLabel } from "@/lib/locations";

export const metadata = { title: "Booking | eServiceMo" };

async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireCustomer();
  const { id } = await params;
  const [b, home] = await Promise.all([loadBooking(id, { customerId: user.id }), loadCustomerHome(user.id, { includePartners: false })]);
  if (!b) notFound();
  const onHold = isOnHold(b.status, !!b.business?.suspended);

  // ask for the code only while the booking is open and the number is not confirmed
  const phone = home?.profile.phoneStatus === "unconfirmed" && OPEN_STATUSES.includes(b.status) ? home.profile.phone : null;
  const phoneCode = phone ? await loadPhoneCode() : null;

  const lastRejected = [...b.payments].reverse().find((p) => p.status === "rejected") ?? null;

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={null}>
      <Link href="/bookings" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
        All bookings
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm">{formatRef(b.refNo)}</p>
          <h1 className="text-3xl font-bold tracking-tight [overflow-wrap:anywhere]">{b.serviceName}</h1>
          <p className="[overflow-wrap:anywhere]">{b.business?.name ?? b.otherParty}</p>
        </div>
        <StatusBadge status={b.status} side="customer" />
      </div>
      {onHold ? null : <NextStep status={b.status} side="customer" />}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="space-y-6">
          <CustomerBookingActions
            bookingId={b.id}
            status={b.status}
            onHold={onHold}
            suspended={!!home?.profile.suspended}
            quoteTotal={b.quoteTotal}
            downPaymentAmount={b.downPaymentAmount}
            quoteExpired={!!b.quoteValidUntil && b.quoteValidUntil < manilaToday()}
            paymentInstructions={b.policies.paymentInstructions}
            balance={b.balance}
            lastRejectedNote={b.status === "awaiting_down_payment" || (b.status === "balance_due" && lastRejected?.kind === "balance") ? (lastRejected?.reviewNotes ?? null) : null}
          />
          <JobAnswers bookingId={b.id} offerAt={b.offerAt} offerNote={b.offerNote} currentAt={b.scheduledAt} charges={b.charges.filter((c) => c.status === "pending")} />
            {phone && phoneCode ? <PhoneCodeCard phone={phone} state={phoneCode} /> : null}
          <MyRatingCard bookingId={b.id} status={b.status} />
          <RatingPrompt bookingId={b.id} />
          <JobProgress b={b} side="customer" />
          <CrewCard b={b} />
          <JobBill b={b} />
          {b.declineReason ? <Card title="Reason from the business">{b.declineReason}</Card> : null}
          <QuoteDetails b={b} />
          <SurveyDetails b={b} />
          <RequestDetails b={b} tradeSlug={b.business?.tradeSlug ?? null} />
          <PaymentList payments={b.payments} />
        </div>
        <div className="space-y-6">
          {b.business ? (
            <Card title="Business">
              <Facts
                rows={[
                  [
                    "Name",
                    // a suspended business has no page
                    b.business.suspended ? (
                      b.business.name
                    ) : (
                      <Link key="n" href={`/businesses/${b.business.id}`} className="font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
                        {b.business.name}
                      </Link>
                    ),
                  ],
                  ...(b.business.phone
                    ? ([
                        [
                          "Phone",
                          <a key="p" href={`tel:${b.business.phone}`} className="font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
                            {b.business.phone}
                          </a>,
                        ],
                      ] as [string, React.ReactNode][])
                    : []),
                  ...(b.business.barangay ? ([["Address", [b.business.address, formatBarangayLabel(b.business.barangay)].filter(Boolean).join(", ")]] as [string, string][]) : []),
                ]}
              />
            </Card>
          ) : null}
          <Card title="Policies">
            <PolicyFacts policies={b.policies} />
          </Card>
          <Timeline events={b.events} />
        </div>
      </div>
    </CustomerShell>
  );
}

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BookingPage params={props.params} />
    </Suspense>
  );
}