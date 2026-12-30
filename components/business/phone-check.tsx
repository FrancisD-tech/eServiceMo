"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhoneStatusBadge } from "@/components/customer/phone-form";
import { sendJson } from "@/components/ui";
import { formatPhMobile, type PhoneStatus } from "@/lib/phone";

// The customer's number on the owner's booking page.
// A confirmed number needs nothing more. If the customer has not used the code
// yet, the owner can call or text and mark whether the number works.

const smallBtn =
  "inline-flex min-h-11 items-center justify-center rounded-md border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] disabled:opacity-50";

export function PhoneCheck({ bookingId, phone, status, canMark }: { bookingId: string; phone: string | null; status: PhoneStatus; canMark: boolean }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function mark(result: "confirmed" | "wrong") {
    setBusy(true);
    setError("");
    const { json } = await sendJson("POST", `/api/business/bookings/${bookingId}`, { action: "phone", result });
    setBusy(false);
    if (json?.ok) {
      setAsking(false);
      router.refresh();
      return;
    }
    setError(json?.error?.message ?? "Could not save. Please try again.");
  }

  if (!phone) return <span>Not given</span>;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <a href={`tel:${phone}`} className="font-medium tabular-nums underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
          {formatPhMobile(phone)}
        </a>
        <PhoneStatusBadge status={status} />
      </div>

      {canMark && status !== "confirmed" ? (
        asking ? (
          <div className="mt-3 rounded-lg border border-[var(--danger)] p-3">
            <p className="text-sm">The customer will have to change their number before booking again. Decline this request too if you can&apos;t do the job.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => mark("wrong")} className={`${smallBtn} border-[var(--danger)] bg-[var(--danger)] text-white`}>
                {busy ? "Saving..." : "Yes, mark it wrong"}
              </button>
              <button type="button" disabled={busy} onClick={() => setAsking(false)} className={`${smallBtn} border-[var(--ink)] bg-white`}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-2">
            {status === "unconfirmed" ? <p className="text-sm">Call or text the customer first, then mark the number.</p> : null}
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => mark("confirmed")} className={`${smallBtn} border-[var(--ink)] bg-white`}>
                {busy ? "Saving..." : "Number works"}
              </button>
              {status !== "wrong" ? (
                <button type="button" disabled={busy} onClick={() => setAsking(true)} className={`${smallBtn} border-[var(--rule)] bg-white`}>
                  Wrong number
                </button>
              ) : null}
            </div>
          </div>
        )
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-sm font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}