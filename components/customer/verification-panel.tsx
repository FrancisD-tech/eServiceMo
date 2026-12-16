import { IdUploadForm } from "@/components/customer/id-upload-form";
import type { CustomerHomeData } from "@/lib/customer/home";

function formatDate(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" }).format(new Date(iso));
}

export function VerificationBadge({ status }: { status: CustomerHomeData["verification"]["status"] }) {
  const map = {
    approved: { text: "ID verified", cls: "bg-[var(--teal)] text-white" },
    pending: { text: "ID under review", cls: "bg-[var(--carbon)] text-[var(--ink)]" },
    rejected: { text: "ID not accepted", cls: "bg-[var(--pink)] text-[var(--ink)]" },
    none: { text: "ID not verified", cls: "bg-[var(--glass)] text-[var(--ink)] border border-[var(--rule)]" },
  } as const;
  const b = map[status];
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${b.cls}`}>{b.text}</span>;
}

// ID verification: shows the current state, and the upload form when needed.
export function VerificationPanel({ v }: { v: CustomerHomeData["verification"] }) {
  if (v.status === "approved") {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-[var(--teal)] bg-white p-4">
        <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--teal)]" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div>
          <p className="font-semibold">Your ID is verified</p>
          <p className="mt-1 text-sm">
            {v.idType ? `${v.idType}, sent on ${formatDate(v.submittedAt)}. ` : ""}You can book services.
          </p>
        </div>
      </div>
    );
  }

  if (v.status === "pending") {
    return (
      <div className="rounded-lg border border-[#d9b94a] bg-[var(--carbon)] p-4">
        <p className="font-semibold">Your ID is being checked</p>
        <p className="mt-1">
          You sent your {v.idType} on {formatDate(v.submittedAt)}. The administrator will verify it
          before you can book. Check back here for the result.
        </p>
      </div>
    );
  }

  if (v.status === "rejected") {
    return (
      <div className="rounded-lg border border-[#e3a9a3] bg-[var(--pink)] p-4">
        <p className="font-semibold">Your ID was not accepted</p>
        {v.reviewNotes ? (
          <p className="mt-1">
            <span className="font-medium">Reason:</span> {v.reviewNotes}
          </p>
        ) : null}
        <p className="mt-1">Upload a clearer photo or a different valid ID.</p>
        <IdUploadForm submitLabel="Submit new ID" />
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[var(--rule)] bg-white p-4 sm:p-5">
      <p className="font-semibold">Verify your ID to start booking</p>
      <p className="mt-1">
        Upload one valid ID. The administrator checks it once, and then you can book any partner
        business.
      </p>
      <IdUploadForm />
    </div>
  );
}