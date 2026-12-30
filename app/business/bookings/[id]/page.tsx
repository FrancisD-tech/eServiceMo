import { CustomerRatingCard } from "@/components/ratings/rating-parts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { BusinessBookingActions } from "@/components/business/booking-actions";
import { CrewPanel } from "@/components/business/crew-panel";
import { JobPanel } from "@/components/business/job-panel";
import { cateringLineDetail, cateringLineLabel, toBePriced } from "@/components/bookings/catering-summary";
import { JobBill, JobProgress } from "@/components/bookings/job-parts";
import { PhoneCheck } from "@/components/business/phone-check";
import { Card, Facts, NextStep, PaymentList, QuoteDetails, RequestDetails, StatusBadge, SurveyDetails, Timeline } from "@/components/bookings/booking-parts";
import { CostsCard } from "@/components/business/costs-card";
import { CustomerShell } from "@/components/customer/customer-shell";
import { loadBooking } from "@/lib/bookings/data";
import { formatRef, isOnHold, manilaToday } from "@/lib/bookings/status";
import { bookingStyleOf } from "@/lib/trades";
import { loadBusinessHome } from "@/lib/business/home";
import { requireOwner } from "@/lib/business/session";
import { BUSINESS_NAV } from "@/lib/nav";
import { loadCosts } from "@/lib/reports";
import { loadStaff } from "@/lib/staff";
import { isDelivery, isJob, isStepLocked, needsOf, skillsOf, workflowOf } from "@/lib/workflow";
import { loadScheduledTimes } from "@/lib/workflow/jobs";

export const metadata = { title: "Booking | eServiceMo" };

async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwner();
  const { id } = await params;
  const b = await loadBooking(id, { establishmentId: user.establishmentId });
  if (!b) notFound();
  const onHold = isOnHold(b.status, !!b.business?.suspended);
  const pending = b.payments.find((p) => p.status === "pending") ?? null;

  const catering = b.business?.tradeSlug === "catering";
  const workflow = workflowOf(b.business?.tradeSlug);
  // the decision support: staff, leave and other jobs
  const [staffData, home] = await Promise.all([loadStaff(user.establishmentId), loadBusinessHome(user.establishmentId)]);
  const need = needsOf(b);
  const now = new Date().toISOString();
  const otherJobs = ["ready_to_schedule", "scheduled", "paused"].includes(b.status) ? await loadScheduledTimes(user.establishmentId, b.id) : [];

  // the owner's private costs, from Confirmed until the end
  const spent = isJob(b.status) ? await loadCosts(b.id) : null;
  // menu and catering bookings: start the quotation from what the customer picked
  const many = b.persons.length > 1;
  const cateringItems = b.persons.flatMap((p) => p.items).filter((i) => i.kind !== "service");
  const transportLine = { label: b.distanceKm !== null ? `Transport (about ${b.distanceKm} km)` : "Transport", amount: b.transportEstimate };
  const suggestedQuote = cateringItems.length
    ? {
        // "Fiesta package (₱350.00 × 50 guests)"
        items: [
          ...cateringItems.map((i) => {
            const d = cateringLineDetail(i);
            return { label: (d ? `${cateringLineLabel(i)} (${d})` : cateringLineLabel(i)).slice(0, 80), amount: toBePriced(i) ? null : i.lineTotal };
          }),
          transportLine,
        ],
        // catering: set the real event time in the quotation
        durationMinutes: isDelivery(b) ? 60 : 240,
      }
    : bookingStyleOf(b.business?.tradeSlug) === "menu"
      ? {
          items: [
            ...b.persons.flatMap((p) => p.items.map((i) => ({ label: (many ? `${i.serviceName} (${p.label?.trim() || `Person ${p.position}`})` : i.serviceName).slice(0, 80), amount: i.price }))),
            transportLine,
          ],
          // one staff doing everything; lower it if you send more staff
          durationMinutes: b.persons.reduce((sum, p) => sum + p.items.reduce((m, i) => m + i.maxMinutes, 0), 0),
        }
      : null;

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
      {onHold ? (
        <p className="mt-2 max-w-2xl">On hold while your business is suspended, because no payment was sent yet. You can continue when your business is back.</p>
      ) : catering && b.status === "requested" && !b.needsSiteVisit ? (

        <p className="mt-2 max-w-2xl">
          {b.wantsDecor
            ? "New request with decoration. Call the customer about the design, then send the quotation or visit the venue first."
            : isDelivery(b)
              ? "New request, food delivery only. Send a quotation or decline it."
              : "New request. Send a quotation or decline it."}
        </p>
      ) : (
        <NextStep status={b.status} side="business" />
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="space-y-6">
          <BusinessBookingActions
            bookingId={b.id}
            status={b.status}
            onHold={onHold}
            needsSiteVisit={b.needsSiteVisit}
            surveyAt={b.surveyAt}
            surveyDone={b.surveyPassed}
            downPaymentPercent={b.status === "quoted" ? (b.downPaymentPercent ?? b.policies.downPaymentPercent) : b.policies.downPaymentPercent}
            existingQuote={b.quotedAt ? { items: b.quoteItems, durationMinutes: b.quoteDurationMinutes, note: b.quoteNote } : null}
            suggestedQuote={suggestedQuote}
            pendingPayment={pending ? { id: pending.id, amount: pending.amount, referenceNo: pending.referenceNo } : null}
            today={manilaToday()}
            opensAt={b.policies.opensAt}
            closesAt={b.policies.closesAt}
            catering={catering}
            decor={!!b.wantsDecor}
          />
          {b.scheduledAt && ["scheduled", "on_the_way", "in_progress"].includes(b.status) ? (
            <CrewPanel
              // start fresh when the date or the saved crew changes
              key={`${b.scheduledAt}-${b.noCrew}-${b.crew.map((c) => c.staffId + c.label).join()}`}
              need={need}
              data={staffData}
              at={b.scheduledAt}
              now={now}
              saved={b.crew}
              skills={skillsOf(b.business?.tradeSlug, home?.services ?? [])}
            />
          ) : null}
          <JobPanel
            // start the forms fresh after each step
            key={`${b.status}-${b.offerAt}-${b.scheduledAt}`}
            bookingId={b.id}
            status={b.status}
            preferred={{ date: b.preferredDate, time: b.preferredTime }}
            scheduledAt={b.scheduledAt}
            offerAt={b.offerAt}
            offerNote={b.offerNote}
            minutes={b.quoteDurationMinutes ?? 60}
            otherJobs={otherJobs.map((j) => ({ ...j, refNo: formatRef(j.refNo) }))}
            today={manilaToday()}
            delivery={isDelivery(b)}
            canPause={workflow.canPause}
            steps={isJob(b.status) ? workflow.steps(b).map((s) => ({ ...s, done: !!b.checklist[s.key], locked: isStepLocked(s, b.status) })) : []}
            charges={b.charges}
            balance={b.balance}
            need={need}
            staffData={staffData}
            now={now}
          />
          <CustomerRatingCard bookingId={b.id} status={b.status} />
          <JobProgress b={b} side="business" />
          <JobBill b={b} />
          {spent && !spent.error ? <CostsCard bookingId={b.id} costs={spent.costs} bill={b.finalTotal} paid={b.status === "completed"} /> : null}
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
                  <PhoneCheck
                    key="phone"
                    bookingId={b.id}
                    phone={b.customerPhone}
                    status={b.customerPhoneStatus}
                    // the number can be marked while the booking is still open
                    canMark={!["declined", "cancelled"].includes(b.status)}
                  />,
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
    <Suspense fallback={<PageSkeleton />}>
      <BookingPage params={props.params} />
    </Suspense>
  );
}