"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldError, dangerButton, inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";

// Approve, or reject with a reason, one pending ID or permit.
export function ReviewActions({ kind, id, label }: { kind: "id" | "permit"; id: string; label: string }) {
  const router = useRouter();
  const [rejecting, setRejecting] = useState(false);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [notesError, setNotesError] = useState("");
  const [busy, setBusy] = useState<"approved" | "rejected" | null>(null);

  async function review(decision: "approved" | "rejected") {
    if (decision === "rejected" && !notes.trim()) {
      setNotesError("Write the reason, so the person knows what to fix.");
      return;
    }
    setBusy(decision);
    setError("");
    const { status, json } = await sendJson("POST", "/api/admin/review", { kind, id, decision, notes });
    setBusy(null);
    if (status === 200 && json?.ok) {
      router.refresh();
      return;
    }
    if (json?.error?.fields?.notes) setNotesError(json.error.fields.notes);
    setError(json?.error?.message ?? "Could not save the review. Please try again.");
  }

  const notesId = `notes-${id}`;
  return (
    <div className="mt-4">
      {rejecting ? (
        <div>
          <label htmlFor={notesId} className="text-sm font-medium">
            Reason for rejecting {label}
          </label>
          <textarea
            id={notesId}
            rows={2}
            maxLength={300}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              setNotesError("");
            }}
            placeholder="Example: The photo is blurry. Please upload a clearer one."
            aria-invalid={notesError ? true : undefined}
            aria-describedby={notesError ? `${notesId}-e` : undefined}
            className={inputClass}
          />
          <FieldError id={`${notesId}-e`} text={notesError} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => review("rejected")} disabled={busy !== null} className={dangerButton}>
              {busy === "rejected" ? "Rejecting..." : "Reject"}
            </button>
            <button type="button" onClick={() => setRejecting(false)} disabled={busy !== null} className={secondaryButton}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => review("approved")} disabled={busy !== null} className={primaryButton}>
            {busy === "approved" ? "Approving..." : "Approve"}
          </button>
          <button type="button" onClick={() => setRejecting(true)} disabled={busy !== null} className={dangerButton}>
            Reject...
          </button>
        </div>
      )}
      {error ? (
        <p role="alert" className="mt-2 text-sm font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}