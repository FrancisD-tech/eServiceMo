import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card, PaymentList, PolicyFacts, QuoteDetails, RequestDetails, SurveyDetails } from "@/components/bookings/booking-parts";
import { CrewCard } from "@/components/bookings/crew-list";
import { JobBill, JobProgress } from "@/components/bookings/job-parts";
import { CustomerBookingActions } from "@/components/customer/booking-customer-actions";
import { BookingBand, BookingHistory, BusinessBox, DelayNote, Fold } from "@/components/customer/booking-top";
import { JobAnswers } from "@/components/customer/job-answers";
import { PhoneCodeCard } from "@/components/customer/phone-code";
import { CustomerShell } from "@/components/customer/customer-shell";
import { PageSkeleton } from "@/components/page-skeleton";
import { MyRatingCard, RatingPrompt } from "@/components/ratings/rating-parts";
import { loadBooking } from "@/lib/bookings/data";
import { OPEN_STATUSES, isOnHold, manilaToday } from "@/lib/bookings/status";
import { loadCustomerHome } from "@/lib/customer/home";
import { loadPhoneCode } from "@/lib/customer/phone-code";
import { requireCustomer } from "@/lib/customer/session";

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

  const quoted = b.status === "quoted";
  const visiting = b.status === "survey_scheduled";
  // something to accept or pay goes on top; "Cancel this booking" alone goes to the end
  const actionsFirst = onHold || quoted || b.status === "awaiting_down_payment" || b.status === "balance_due";
  const actions = (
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
  );

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={null} band={<BookingBand b={b} onHold={onHold} />}>
      <RatingPrompt bookingId={b.id} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:items-start">
        <div className="min-w-0 space-y-6">
          {OPEN_STATUSES.includes(b.status) ? <DelayNote events={b.events} /> : null}
          <JobAnswers bookingId={b.id} offerAt={b.offerAt} offerNote={b.offerNote} currentAt={b.scheduledAt} charges={b.charges.filter((c) => c.status === "pending")} />
          {/* read the quotation first, then accept it */}
          {quoted ? (
            <div className="plain-cards">
              <QuoteDetails b={b} />
            </div>
          ) : null}
          {actionsFirst ? actions : null}
          <div className="plain-cards space-y-6 empty:hidden">
            {b.declineReason ? <Card title="Reason from the business">{b.declineReason}</Card> : null}
            {visiting ? <SurveyDetails b={b} /> : null}
            {phone && phoneCode ? <PhoneCodeCard phone={phone} state={phoneCode} /> : null}
            <MyRatingCard bookingId={b.id} status={b.status} />
            <JobProgress b={b} side="customer" />
            <CrewCard b={b} />
            <JobBill b={b} />
            {quoted ? null : <QuoteDetails b={b} />}
            <PaymentList payments={b.payments} />
            {visiting ? null : <SurveyDetails b={b} />}
            <RequestDetails b={b} tradeSlug={b.business?.tradeSlug ?? null} />
          </div>
          {actionsFirst ? null : actions}
        </div>
        <div className="min-w-0 space-y-4">
          {b.business ? <BusinessBox business={b.business} /> : null}
          <Fold title="Policies" note="Hours, payment, moving or cancelling">
            <PolicyFacts policies={b.policies} />
          </Fold>
          <BookingHistory events={b.events} />
        </div>
      </div>
    </CustomerShell>
  );
}

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton kind="booking" />}>
      <BookingPage params={props.params} />
    </Suspense>
  );
}