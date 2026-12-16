import { Suspense } from "react";
import { CustomerShell } from "@/components/customer/customer-shell";
import { ProfileView } from "@/components/customer/profile-view";
import { loadCustomerHome } from "@/lib/customer/home";
import { requireCustomer } from "@/lib/customer/session";

export const metadata = { title: "Profile | eServiceMo" };

async function Profile() {
  const user = await requireCustomer();
  const data = await loadCustomerHome(user.id, { includePartners: false });
  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={data?.profile.barangay ?? null}>
      <div className="mx-auto max-w-2xl">
        {data ? (
          <ProfileView data={data} email={user.email} />
        ) : (
          <p role="alert" className="font-medium text-[var(--danger)]">
            Your profile could not be loaded. Refresh to try again.
          </p>
        )}
      </div>
    </CustomerShell>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <Profile />
    </Suspense>
  );
}