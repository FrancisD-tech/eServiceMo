import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { PoliciesForm } from "@/components/business/policies-form";
import { CustomerShell } from "@/components/customer/customer-shell";
import { loadOwnPolicies } from "@/lib/bookings/data";
import { loadTradeSlug } from "@/lib/business/home";
import { requireOwner } from "@/lib/business/session";
import { bookingStyleOf } from "@/lib/trades";
import { BUSINESS_NAV } from "@/lib/nav";

export const metadata = { title: "Policies | eServiceMo" };

async function Policies() {
  const user = await requireOwner();
  const [{ policies, error }, tradeSlug] = await Promise.all([loadOwnPolicies(user.establishmentId), loadTradeSlug(user.establishmentId)]);
  return (
    <CustomerShell
      name={user.fullName}
      email={user.email}
      barangay={null}
      navItems={[...BUSINESS_NAV]}
      profileHref="/dashboard#details"
      profileLabel="Business details"
    >
      <h1 className="text-3xl font-bold tracking-tight">Policies</h1>
      <p className="mt-1 max-w-2xl">Your own rules for bookings. Customers read them before they send a request, and the down payment is worked out from them.</p>
      {error ? (
        <p role="alert" className="mt-4 font-medium text-[var(--danger)]">
          Your policies could not be loaded. Were migrations 008 and 011 run?
        </p>
      ) : (
        <div className="mt-6">
          <PoliciesForm initial={policies} style={bookingStyleOf(tradeSlug)} />
        </div>
      )}
    </CustomerShell>
  );
}

export default function PoliciesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Policies />
    </Suspense>
  );
}