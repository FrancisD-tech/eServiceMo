import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { BrandShell } from "@/components/brand-shell";
import { BusinessBand, BusinessOverview } from "@/components/business/business-overview";
import { CustomerHome, CustomerHomeBand } from "@/components/customer/customer-home";
import { BUSINESS_NAV } from "@/lib/nav";
import { CustomerShell } from "@/components/customer/customer-shell";
import { LogoutButton } from "@/components/logout-button";
import { getCurrentUser } from "@/lib/auth/service";
import { loadBusinessHome } from "@/lib/business/home";
import { loadCustomerHome } from "@/lib/customer/home";

const roleLabel: Record<string, string> = {
  customer: "Customer",
  owner: "Business owner",
  staff: "Staff",
  crew: "Crew",
  admin: "System administrator",
};

// Reads the login cookie, so it sits inside <Suspense> (required when
// Next's cacheComponents option is on, harmless when it is off).
async function Home() {
  // Wait for the real request before reading the session (the auth library
  // reads the clock, which Next does not allow while prerendering).
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.registrationCompleted) redirect("/register");

  if (user.role === "customer") {
    const data = await loadCustomerHome(user.id);
    if (!data) {
      return (
        <CustomerShell name={user.fullName} email={user.email} barangay={null}>
          <p role="alert" className="font-medium text-[var(--danger)]">
            Your page could not be loaded. Refresh to try again.
          </p>
        </CustomerShell>
      );
    }
    return (
      <CustomerShell
        name={user.fullName}
        email={user.email}
        barangay={data.profile.barangay}
        band={<CustomerHomeBand data={data} now={new Date()} />}
      >
        <CustomerHome data={data} />
      </CustomerShell>
    );
  }

  if (user.role === "admin") redirect("/admin");

  if (user.role === "owner" && user.establishmentId) {
    const data = await loadBusinessHome(user.establishmentId);
    const shellProps = {
      name: user.fullName,
      email: user.email,
      navItems: [...BUSINESS_NAV],
      profileHref: "/dashboard#details",
      profileLabel: "Business details",
    };
    if (!data) {
      return (
        <CustomerShell {...shellProps} barangay={null}>
          <p role="alert" className="font-medium text-[var(--danger)]">
            Your business could not be loaded. Refresh to try again.
          </p>
        </CustomerShell>
      );
    }
    return (
      <CustomerShell {...shellProps} barangay={data.establishment.barangay} band={<BusinessBand data={data} />}>
        <BusinessOverview data={data} />
      </CustomerShell>
    );
  }

  // Staff and crew get their own home pages later.
  return (
    <BrandShell nav={<LogoutButton />}>
      <main className="mx-auto max-w-2xl px-4 pb-16 pt-6 sm:px-8">
        <h1 className="text-3xl font-bold tracking-tight">Welcome, {user.fullName ?? user.email}</h1>
        <p className="mt-3 text-lg">You are signed in as {roleLabel[user.role] ?? user.role}.</p>
        {user.role === "owner" ? (
          <p className="mt-6 max-w-prose rounded-md border border-[var(--rule)] bg-white p-4">
            Your business is waiting for approval. The system administrator checks your business
            permit before it goes live.
          </p>
        ) : null}
      </main>
    </BrandShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Home />
    </Suspense>
  );
}