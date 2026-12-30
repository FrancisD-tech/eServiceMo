import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { Card, PolicyFacts } from "@/components/bookings/booking-parts";
import { BookingRequestForm } from "@/components/customer/booking-request-form";
import { CustomerShell } from "@/components/customer/customer-shell";
import { loadServiceForBooking } from "@/lib/bookings/data";
import { manilaToday } from "@/lib/bookings/status";
import { formatDuration, formatPeso } from "@/lib/business/format";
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
  if (home.profile.suspended) redirect("/dashboard")
  // a business couldn't reach their number: fix it first
  if (home.profile.phoneStatus === "wrong") redirect("/profile#details");
  const { service, business } = found;
  // beauty and catering book from their own menu page
  const style = bookingStyleOf(business.tradeSlug);
  if (style === "menu" || style === "event") redirect(`/businesses/${business.id}/book`);

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={home.profile.barangay} town={home.profile.municipality}>
      <Link href={`/businesses/${business.id}`} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
        Back to {business.name}
      </Link>
      <h1 className="mt-2 text-3xl font-bold tracking-tight [overflow-wrap:anywhere]">Book: {service.name}</h1>
      <p className="mt-1">
        {business.name} · From {formatPeso(service.priceFrom)} · About {formatDuration(service.durationMinutes)}
      </p>
      <p className="mt-2 max-w-2xl">
        {service.needsSiteVisit
          ? "This is a request, not a payment. The business will visit to check the job, then send you a quotation."
          : "This is a request, not a payment. The business will send you a quotation to accept."}
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <BookingRequestForm
          serviceId={service.id}
          tradeSlug={business.tradeSlug}
          policies={business.policies}
          today={manilaToday()}
          defaults={{
            barangay: home.profile.barangay ?? "",
            addressLine: home.profile.addressLine ?? "",
            municipality: home.profile.municipality ?? "",
            province: home.profile.province ?? "",
            pin: home.profile.pin,
          }}
        />
        <div className="lg:order-first lg:col-start-2 lg:row-start-1">
          <Card title={`${business.name} policies`} id="biz-policies">
            <PolicyFacts policies={business.policies} />
          </Card>
        </div>
      </div>
    </CustomerShell>
  );
}

export default function Page(props: { params: Promise<{ serviceId: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BookPage params={props.params} />
    </Suspense>
  );
}