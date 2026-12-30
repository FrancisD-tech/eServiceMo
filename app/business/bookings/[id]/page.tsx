import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card, Facts, PaymentList, QuoteDetails, RequestDetails, SurveyDetails, Timeline } from "@/components/bookings/booking-parts";
import { cateringLineDetail, cateringLineLabel, toBePriced } from "@/components/bookings/catering-summary";
import { JobBill, JobProgress } from "@/components/bookings/job-parts";
import { BusinessBookingActions } from "@/components/business/booking-actions";
import { CustomerAnswer, OwnerBookingBand, nextText, waitingText } from "@/components/business/booking-head";
import { BookingTabs } from "@/components/business/booking-tabs";
import { CostsCard } from "@/components/business/costs-card";
import { CrewPanel } from "@/components/business/crew-panel";
import { JobPanel } from "@/components/business/job-panel";
import { PhoneCheck } from "@/components/business/phone-check";
import { CustomerShell } from "@/components/customer/customer-shell";
import { PageSkeleton } from "@/components/page-skeleton";
import { CustomerRatingCard } from "@/components/ratings/rating-parts";
import { loadBooking } from "@/lib/bookings/data";
import { OPEN_STATUSES, STATUS_INFO, formatRef, isOnHold, manilaToday } from "@/lib/bookings/status";
import { loadBusinessHome } from "@/lib/business/home";
import { requireOwner } from "@/lib/business/session";
import { BUSINESS_NAV } from "@/lib/nav";
import { loadCosts } from "@/lib/reports";
import { loadStaff } from "@/lib/staff";
import { bookingStyleOf } from "@/lib/trades";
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

  const waiting = onHold ? "This booking is on hold while your business is suspended." : waitingText(b);
  const crewDay = !!b.scheduledAt && ["scheduled", "on_the_way", "in_progress"].includes(b.status);
  const crewPanel =
    crewDay && b.scheduledAt ? (
      <CrewPanel
        // start fresh when the date or the saved crew changes
        key={`crew-${b.scheduledAt}-${b.noCrew}-${b.crew.map((c) => c.staffId + c.label).join()}`}
        need={need}
        data={staffData}
        at={b.scheduledAt}
        now={now}
        saved={b.crew}
        skills={skillsOf(b.business?.tradeSlug, home?.services ?? [])}
      />
    ) : null;
  // choose the crew first; once it is saved, the job comes first
  const crewFirst = !b.crew.length && !b.noCrew;

  const todo = (
    <div className="space-y-5">
      {OPEN_STATUSES.includes(b.status) ? <CustomerAnswer events={b.events} /> : null}
      {waiting ? (
        <div className="rounded bg-white p-5">
          <p>{waiting}</p>
          {b.declineReason ? <p className="mt-2 [overflow-wrap:anywhere]">Reason: {b.declineReason}</p> : null}
          {b.cancelReason ? <p className="mt-2 [overflow-wrap:anywhere]">Reason: {b.cancelReason}</p> : null}
        </div>
      ) : null}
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
      {/* the receipt stays beside its Confirm button; the other payments are in Money */}
      {pending ? <PaymentList payments={[pending]} /> : null}
      {crewFirst ? crewPanel : null}
      <JobPanel
        // start the forms fresh after each step
        key={`job-${b.status}-${b.offerAt}-${b.scheduledAt}`}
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
      {crewFirst ? null : crewPanel}
      <CustomerRatingCard bookingId={b.id} status={b.status} />
    </div>
  );

  const request = (
    <div className="plain-cards space-y-5">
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
      <RequestDetails b={b} tradeSlug={b.business?.tradeSlug ?? null} />
      <SurveyDetails b={b} />
    </div>
  );

  const others = b.payments.filter((p) => p.id !== pending?.id);
  const money = (
    <div className="plain-cards space-y-5">
      {b.quotedAt ? null : <p className="rounded bg-white p-5">No quotation yet. After you send it, the prices, payments and the final bill show here.</p>}
      {pending ? <p className="rounded bg-[var(--carbon)] p-5">There is a payment to check in To do.</p> : null}
      <JobBill b={b} />
      <QuoteDetails b={b} />
      <PaymentList payments={others} />
      {spent && !spent.error ? <CostsCard bookingId={b.id} costs={spent.costs} bill={b.finalTotal} paid={b.status === "completed"} /> : null}
    </div>
  );

  const history = (
    <div className="plain-cards space-y-5">
      <JobProgress b={b} side="business" />
      {/* the newest first */}
      <Timeline events={[...b.events].reverse()} />
    </div>
  );

  return (
    <CustomerShell
      name={user.fullName}
      email={user.email}
      navItems={[...BUSINESS_NAV]}
      profileHref="/dashboard#details"
      profileLabel="Business details"
      band={<OwnerBookingBand b={b} next={nextText(b, { onHold, catering, delivery: isDelivery(b) })} act={!onHold && STATUS_INFO[b.status].businessTone === "action"} />}
    >
      <BookingTabs todo={todo} request={request} money={money} history={history} />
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