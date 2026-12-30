import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { CustomerShell } from "@/components/customer/customer-shell";
import { ProfileBand, ProfileView } from "@/components/customer/profile-view";
import { loadCustomerHome } from "@/lib/customer/home";
import { loadPhoneCode } from "@/lib/customer/phone-code";
import { requireCustomer } from "@/lib/customer/session";

export const metadata = { title: "Profile | eServiceMo" };

async function Profile() {
  const user = await requireCustomer();
  const [data, phoneCode] = await Promise.all([loadCustomerHome(user.id, { includePartners: false }), loadPhoneCode()]);
  return (
    <CustomerShell
      name={user.fullName}
      email={user.email}
      barangay={data?.profile.barangay ?? null}
      town={data?.profile.municipality}
      band={data ? <ProfileBand data={data} email={user.email} phoneCode={phoneCode} /> : null}
    >
      {data ? (
        <ProfileView data={data} />
      ) : (
        <p role="alert" className="font-medium text-[var(--danger)]">
          Your profile could not be loaded. Refresh to try again.
        </p>
      )}
    </CustomerShell>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Profile />
    </Suspense>
  );
}