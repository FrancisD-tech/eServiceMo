import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PolicyFacts } from "@/components/bookings/booking-parts";
import { FormTop } from "@/components/customer/booking-form-parts";
import { BookingRequestForm } from "@/components/customer/booking-request-form";
import { CustomerShell } from "@/components/customer/customer-shell";
import { PageSkeleton } from "@/components/page-skeleton";
import { loadServiceForBooking } from "@/lib/bookings/data";
import { manilaToday } from "@/lib/bookings/status";
import { loadCustomerHome } from "@/lib/customer/home";
import { requireCustomer } from "@/lib/customer/session";
import { bookingStyleOf } from "@/lib/trades";

export const metadata = { title: "Book a service | eServiceMo" };

async function BookPage({ params }: { params: Promise<{ serviceId: string }> }) {
  const user = await requireCustomer();
  const { serviceId } = await params;
  const [found, home] = await Promise.all([loadServiceForBooking(serviceId), loadCustomerHome(user.id, { includePartners: false })]);
  if (!found) notFound();
  if (home?.verification.status !== "approved") redirect("/profile");
  // the reason is shown at the top of the home page
  if (home.profile.suspended) redirect("/dashboard");
  // a business couldn't reach their number: fix it first
  if (home.profile.phoneStatus === "wrong") redirect("/profile#details");
  const { service, business } = found;
  // beauty and catering book from their own menu page
  const style = bookingStyleOf(business.tradeSlug);
  if (style === "menu" || style === "event") redirect(`/businesses/${business.id}/book`);

  return (
    <CustomerShell
      name={user.fullName}
      email={user.email}
      band={
        <FormTop
          business={{ id: business.id, name: business.name, logoPath: business.logoPath, tradeSlug: business.tradeSlug }}
          title={`Book: ${service.name}`}
          note={service.needsSiteVisit ? "Send a request. The business visits to check the job, then sends you a quotation." : "Send a request. The business sends you a quotation to accept."}
        />
      }
    >
      <BookingRequestForm
        service={service}
        businessPin={business.pin}
        tradeSlug={business.tradeSlug}
        policies={business.policies}
        today={manilaToday()}
        defaults={{
          addressLine: home.profile.addressLine ?? "",
          barangay: home.profile.barangay ?? "",
          municipality: home.profile.municipality ?? "",
          province: home.profile.province ?? "",
          pin: home.profile.pin,
        }}
        policyNode={<PolicyFacts policies={business.policies} />}
      />
    </CustomerShell>
  );
}

export default function Page(props: { params: Promise<{ serviceId: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton kind="business" />}>
      <BookPage params={props.params} />
    </Suspense>
  );
}