import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { CateringManager } from "@/components/business/catering-manager";
import { ServicesManager } from "@/components/business/services-manager";
import { BUSINESS_NAV } from "@/lib/nav";
import { CustomerShell } from "@/components/customer/customer-shell";
import { loadBusinessHome } from "@/lib/business/home";
import { requireOwner } from "@/lib/business/session";

export const metadata = { title: "Services | eServiceMo" };

async function Services() {
  const user = await requireOwner();
  const data = await loadBusinessHome(user.establishmentId);
  return (
    <CustomerShell
      name={user.fullName}
      email={user.email}
      barangay={data?.establishment.barangay ?? null}
      navItems={[...BUSINESS_NAV]}
      profileHref="/dashboard#details"
      profileLabel="Business details"
    >
      {data ? (
        data.establishment.tradeSlug === "catering" ? (
          // catering has its own menu: packages, dishes, add-ons
          <CateringManager services={data.services} />
        ) : (
          <ServicesManager services={data.services} tradeSlug={data.establishment.tradeSlug} />
        )
      ) : (
        <p role="alert" className="font-medium text-[var(--danger)]">
          Your services could not be loaded. Refresh to try again.
        </p>
      )}
    </CustomerShell>
  );
}

export default function ServicesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Services />
    </Suspense>
  );
}