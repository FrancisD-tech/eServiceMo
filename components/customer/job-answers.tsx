"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";
import type { BookingCharge } from "@/lib/bookings/data";
import { formatDateTime } from "@/lib/bookings/status";
import { formatPeso } from "@/lib/business/format";

// What the customer has to answer during the job: a new date, or an extra charge.
export function JobAnswers({ bookingId, offerAt, offerNote, currentAt, charges }: { bookingId: string; offerAt: string | null; offerNote: string | null; currentAt: string | null; charges: BookingCharge[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState("");

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    const { json } = await sendJson("POST", `/api/bookings/${bookingId}/job`, body);
    setBusy(false);
    if (json?.ok) {
      setRefusing(false);
      router.refresh();
    } else setError(json?.error?.message ?? "Could not save. Please try again.");
  }

  const box = "rounded-xl border border-[var(--ink)] bg-white p-5 shadow-[0_0_0_3px_var(--carbon)]";
  if (!offerAt && !charges.length) return null;
  return (
    <div className="space-y-3">
      {error ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      {offerAt ? (
        <section aria-label="New date offered" className={box}>
          <h2 className="text-lg font-bold tracking-tight">The business offers a new date</h2>
          <p className="mt-3 text-lg font-semibold">{formatDateTime(offerAt)}</p>
          {currentAt ? <p className="text-sm">Instead of {formatDateTime(currentAt)}</p> : null}
          {offerNote ? <p className="mt-2 [overflow-wrap:anywhere]">Reason: {offerNote}</p> : null}
          {refusing ? (
            <div className="mt-4">
              <label htmlFor="refuse-reason" className="text-sm font-medium">
                What date works for you? <span className="font-normal">(optional)</span>
              </label>
              <input id="refuse-reason" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} />
            </div>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-3">
            {refusing ? null : (
              <button type="button" disabled={busy} onClick={() => send({ action: "date", offerAt, accept: true })} className={primaryButton}>
                Accept this date
              </button>
            )}
            <button type="button" disabled={busy} onClick={() => (refusing ? send({ action: "date", offerAt, accept: false, reason }) : setRefusing(true))} className={secondaryButton}>
              {refusing ? "Send" : "I can't on this date"}
            </button>
            {refusing ? (
              <button type="button" onClick={() => setRefusing(false)} className={secondaryButton}>
                Back
              </button>
            ) : null}
          </div>
        </section>
      ) : null}
      {charges.map((c) => (
        <section key={c.id} aria-label={`Extra charge: ${c.label}`} className={box}>
          <h2 className="text-lg font-bold tracking-tight">Do you agree to this extra charge?</h2>
          <p className="mt-3 flex justify-between gap-4 text-lg font-semibold">
            <span className="min-w-0 [overflow-wrap:anywhere]">{c.label}</span>
            <span className="shrink-0 tabular-nums">{formatPeso(c.amount)}</span>
          </p>
          <p className="[overflow-wrap:anywhere]">{c.reason}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={() => send({ action: "charge", chargeId: c.id, agree: true })} className={primaryButton}>
              Agree
            </button>
            <button type="button" disabled={busy} onClick={() => send({ action: "charge", chargeId: c.id, agree: false })} className={secondaryButton}>
              No, don&apos;t add it
            </button>
          </div>
        </section>
      ))}
    </div>
  );
}