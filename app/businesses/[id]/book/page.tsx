import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { PolicyFacts } from "@/components/bookings/booking-parts";
import { CustomerShell } from "@/components/customer/customer-shell";
import { CateringBookingForm } from "@/components/customer/catering-booking-form";
import { MenuBookingForm } from "@/components/customer/menu-booking-form";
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

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={home.profile.barangay} town={home.profile.municipality}>
      <Link href={`/businesses/${biz.id}`} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
        Back to {biz.name}
      </Link>
      <h1 className="mt-2 text-3xl font-bold tracking-tight [overflow-wrap:anywhere]">Book {biz.name}</h1>
      <p className="mt-1 max-w-2xl text-[var(--ink)]/70">{style === "event" ? "Catering at your venue. Tell us about the event and what to serve." : "Home service. Staff come to you."}</p>

      {(style === "event" ? !biz.services.some((s) => s.kind === "package" || s.kind === "dish") : biz.services.length === 0) ? (
        <p className="mt-6 rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">This business hasn&apos;t listed its {style === "event" ? "menu" : "services"} yet.</p>
      ) : style === "event" ? (
        <div className="mt-6">
          <CateringBookingForm
            business={{ id: biz.id, pin: biz.pin }}
            services={biz.services}
            policies={biz.policies}
            today={manilaToday()}
            defaults={{
              addressLine: home.profile.addressLine ?? "",
              barangay: home.profile.barangay ?? "",
              municipality: home.profile.municipality ?? "",
              province: home.profile.province ?? "",
              pin: home.profile.pin,
            }}
            policyNode={<PolicyFacts policies={biz.policies} />}
          />
        </div>
      ) : (
        <div className="mt-6">
          <MenuBookingForm
            business={{ id: biz.id, pin: biz.pin }}
            services={biz.services}
            tradeSlug={biz.tradeSlug}
            policies={biz.policies}
            today={manilaToday()}
            defaults={{
              addressLine: home.profile.addressLine ?? "",
              barangay: home.profile.barangay ?? "",
              municipality: home.profile.municipality ?? "",
              province: home.profile.province ?? "",
              pin: home.profile.pin,
            }}
            policyNode={<PolicyFacts policies={biz.policies} />}
          />
        </div>
      )}
    </CustomerShell>
  );
}

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BookMenuPage params={props.params} />
    </Suspense>
  );
}