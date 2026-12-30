import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PolicyFacts } from "@/components/bookings/booking-parts";
import { FormTop } from "@/components/customer/booking-form-parts";
import { CateringBookingForm } from "@/components/customer/catering-booking-form";
import { CustomerShell } from "@/components/customer/customer-shell";
import { MenuBookingForm } from "@/components/customer/menu-booking-form";
import { PageSkeleton } from "@/components/page-skeleton";
import { loadBusinessPublic } from "@/lib/bookings/data";
import { manilaToday } from "@/lib/bookings/status";
import { loadCustomerHome } from "@/lib/customer/home";
import { requireCustomer } from "@/lib/customer/session";
import { bookingStyleOf } from "@/lib/trades";

export const metadata = { title: "Book | eServiceMo" };

// Booking pages that pick from a menu:
//   beauty   -> several services, for one or more persons
//   catering -> an event: guests, package and/or dishes, add-ons
async function BookMenuPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireCustomer();
  const { id } = await params;
  const [biz, home] = await Promise.all([loadBusinessPublic(id), loadCustomerHome(user.id, { includePartners: false })]);
  if (!biz) notFound();
  const style = bookingStyleOf(biz.tradeSlug);
  // other kinds of business book one service at a time
  if (style !== "menu" && style !== "event") redirect(`/businesses/${biz.id}`);
  if (home?.verification.status !== "approved") redirect("/profile");
  // the reason is shown at the top of the home page
  if (home.profile.suspended) redirect("/dashboard");
  // a business couldn't reach their number: fix it first
  if (home.profile.phoneStatus === "wrong") redirect("/profile#details");

  const event = style === "event";
  const empty = event ? !biz.services.some((s) => s.kind === "package" || s.kind === "dish") : biz.services.length === 0;
  // the same for both forms
  const shared = {
    business: { id: biz.id, pin: biz.pin },
    services: biz.services,
    policies: biz.policies,
    today: manilaToday(),
    defaults: {
      addressLine: home.profile.addressLine ?? "",
      barangay: home.profile.barangay ?? "",
      municipality: home.profile.municipality ?? "",
      province: home.profile.province ?? "",
      pin: home.profile.pin,
    },
    policyNode: <PolicyFacts policies={biz.policies} />,
  };

  return (
    <CustomerShell
      name={user.fullName}
      email={user.email}
      band={
        <FormTop
          business={{ id: biz.id, name: biz.name, logoPath: biz.logoPath, tradeSlug: biz.tradeSlug }}
          title={`Book ${biz.name}`}
          note={event ? "Catering at your venue. Tell us about the event and what to serve." : "Home service. Staff come to you."}
        />
      }
    >
      {empty ? (
        <p className="rounded bg-white p-5">This business hasn&apos;t listed its {event ? "menu" : "services"} yet.</p>
      ) : event ? (
        <CateringBookingForm {...shared} />
      ) : (
        <MenuBookingForm {...shared} tradeSlug={biz.tradeSlug} />
      )}
    </CustomerShell>
  );
}

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton kind="business" />}>
      <BookMenuPage params={props.params} />
    </Suspense>
  );
}