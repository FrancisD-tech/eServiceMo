import { PermitUploadForm } from "@/components/business/permit-upload-form";
import { formatDate, formatDateLong, manilaToday } from "@/lib/bookings/status";
import type { BusinessHomeData } from "@/lib/business/home";

const pinkBox = "rounded-lg border border-[#e3a9a3] bg-[var(--pink)] p-4";
const yellowBox = "rounded-lg border border-[#d9b94a] bg-[var(--carbon)] p-4";

// The permit in use, and the renewed one the owner sends every year.
export function PermitCard({ permit, permitNumber }: { permit: BusinessHomeData["permit"]; permitNumber: string | null }) {
  const today = manilaToday();

  if (permit.status === "approved") {
    // open the form when it expires in 30 days or less
    const days = permit.expiresOn ? (new Date(permit.expiresOn).getTime() - new Date(today).getTime()) / 86_400_000 : null;
    return (
      <div className="space-y-4">
        <p className="flex items-start gap-2">
          <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--teal)]" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>
            Permit {permitNumber ? <span className="font-semibold">{permitNumber}</span> : null} approved.
            {permit.expiresOn ? (
              <span className={`block ${days !== null && days < 0 ? "font-medium text-[var(--danger)]" : ""}`}>
                {days !== null && days < 0 ? "Expired on" : "Valid until"} {formatDateLong(permit.expiresOn)}
              </span>
            ) : null}
          </span>
        </p>
        {permit.renewal === "pending" ? (
          <div className={yellowBox}>
            <p className="font-semibold">Your renewed permit is being checked</p>
            <p className="mt-1">Sent on {permit.renewalSentAt ? formatDate(permit.renewalSentAt) : "a recent date"}. You&apos;ll see the result here.</p>
          </div>
        ) : (
          <>
            {permit.renewal === "rejected" ? (
              <div className={pinkBox}>
                <p className="font-semibold">Your renewed permit was not accepted</p>
                {permit.renewalNotes ? (
                  <p className="mt-1">
                    <span className="font-medium">Reason:</span> {permit.renewalNotes}
                  </p>
                ) : null}
              </div>
            ) : null}
            <details open={(days !== null && days <= 30) || permit.renewal === "rejected"} className="rounded-lg border border-[var(--rule)] px-4 pb-1">
              <summary className="flex min-h-11 cursor-pointer items-center font-medium focus-visible:outline-2 focus-visible:outline-[var(--teal)]">Upload a renewed permit</summary>
              <div className="pb-3">
                <p>Your services, staff and bookings stay the same.</p>
                <PermitUploadForm permitNumber={null} today={today} submitLabel="Send the renewed permit" />
              </div>
            </details>
          </>
        )}
      </div>
    );
  }

  if (permit.status === "pending") {
    return (
      <div className={yellowBox}>
        <p className="font-semibold">Your permit is being checked</p>
        <p className="mt-1">Sent on {permit.submittedAt ? formatDate(permit.submittedAt) : "a recent date"}. You&apos;ll see the result here.</p>
      </div>
    );
  }

  return (
    <>
      {permit.status === "rejected" ? (
        <div className={pinkBox}>
          <p className="font-semibold">Your permit was not accepted</p>
          {permit.reviewNotes ? (
            <p className="mt-1">
              <span className="font-medium">Reason:</span> {permit.reviewNotes}
            </p>
          ) : null}
        </div>
      ) : (
        <p>Upload your Mayor&apos;s or business permit so the administrator can approve your business.</p>
      )}
      <PermitUploadForm permitNumber={permitNumber} today={today} submitLabel={permit.status === "rejected" ? "Submit again" : "Submit permit"} />
    </>
  );
}