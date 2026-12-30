import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { Card } from "@/components/bookings/booking-parts";
import { PermitUploadForm } from "@/components/business/permit-upload-form";
import { CustomerShell } from "@/components/customer/customer-shell";
import { ReviewRequestForm } from "@/components/review-request-form";
import { loadAccountNotice } from "@/lib/account-notice";
import { getCurrentUser } from "@/lib/auth/service";
import { formatDateTime, manilaToday } from "@/lib/bookings/status";
import { loadBusinessHome } from "@/lib/business/home";
import { ADMIN_EMAIL } from "@/lib/contact";
import { BUSINESS_NAV, CUSTOMER_NAV } from "@/lib/nav";

export const metadata = { title: "Suspended | eServiceMo" };

const link = "font-medium underline underline-offset-4 [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";

// Why the account is suspended, and the ways to come back.
async function Suspended() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { suspension: s } = await loadAccountNotice();
  if (!s) redirect("/dashboard");

  const owner = user.role === "owner" && user.establishmentId;
  const home = owner ? await loadBusinessHome(user.establishmentId!) : null;
  const forPermit = s.cause === "permit" && home;
  const permitWaiting = home?.permit.renewal === "pending" || home?.permit.status === "pending";
  const subject = encodeURIComponent(`Suspended: ${home?.establishment.name ?? user.fullName ?? "my account"}`);

  return (
    <CustomerShell
      name={user.fullName}
      email={user.email}
      barangay={null}
      notice={false}
      navItems={[...(owner ? BUSINESS_NAV : CUSTOMER_NAV)]}
      profileHref={owner ? "/dashboard#details" : "/profile"}
      profileLabel={owner ? "Business details" : undefined}
    >
      <h1 className="text-3xl font-bold tracking-tight">{s.isBusiness ? "Your business is suspended" : "Your account is suspended"}</h1>
      <p className="mt-2 max-w-2xl [overflow-wrap:anywhere]">
        <span className="font-medium">Reason:</span> {s.reason}
      </p>
      <p className="mt-1 text-sm">Since {formatDateTime(s.at)}</p>

      <div className="mt-6 max-w-2xl space-y-6">
        {forPermit ? (
          <Card title="Upload the renewed permit">
            {permitWaiting ? (
              <p>We received your permit and are checking it. When it is approved, your business comes back by itself.</p>
            ) : (
              <>
                <p>When it is approved, your business comes back by itself.</p>
                {home.permit.renewal === "rejected" && home.permit.renewalNotes ? (
                  <p className="mt-3 rounded-md border border-[var(--danger)] p-3 text-[var(--danger)]">
                    <strong>The last one was not accepted:</strong> {home.permit.renewalNotes}
                  </p>
                ) : null}
                <PermitUploadForm permitNumber={null} today={manilaToday()} submitLabel="Send the renewed permit" />
              </>
            )}
          </Card>
        ) : null}

        <Card title={forPermit ? "Something else to explain?" : "Explain and ask to come back"}>
          {s.request?.status === "pending" ? (
            <>
              <p className="font-medium">You sent this on {formatDateTime(s.request.at)}. We will notify you of the answer.</p>
              <p className="mt-2 whitespace-pre-line [overflow-wrap:anywhere]">{s.request.message}</p>
            </>
          ) : (
            <>
              {s.request?.status === "refused" ? (
                <p className="mb-4 rounded-md border border-[var(--danger)] p-3 text-[var(--danger)]">
                  <strong>Not yet:</strong> {s.request.answer} You can fix it and ask again.
                </p>
              ) : null}
              <ReviewRequestForm />
            </>
          )}
        </Card>

        <Card title="Contact the administrator">
          <p>
            Email{" "}
            <a href={`mailto:${ADMIN_EMAIL}?subject=${subject}`} className={link}>
              {ADMIN_EMAIL}
            </a>{" "}
            if you have a question.
          </p>
        </Card>
      </div>
    </CustomerShell>
  );
}

export default function SuspendedPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Suspended />
    </Suspense>
  );
}