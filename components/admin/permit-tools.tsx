"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FieldError, inputClass, secondaryButton, sendJson } from "@/components/ui";

// Saves, then shows the fresh page.
function useSave() {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  async function save(body: Record<string, unknown>) {
    setSending(true);
    setError("");
    setSaved(false);
    const { json } = await sendJson("POST", "/api/admin/permits", body);
    setSending(false);
    if (!json?.ok) return setError(json?.error?.message ?? "Could not save. Please try again.");
    setSaved(true);
    startRefresh(() => router.refresh());
  }
  return { busy: sending || refreshing, error, saved, setError, setSaved, save };
}

// The date on the approved permit of one business.
export function PermitDateForm({ id, name, expiresOn }: { id: string; name: string; expiresOn: string | null }) {
  const [date, setDate] = useState(expiresOn ?? "");
  const s = useSave();
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!date) return s.setError("Enter the date on the permit.");
        s.save({ action: "expiry", id, expiresOn: date });
      }}
    >
      <label htmlFor={`exp-${id}`} className="text-sm font-medium">
        Valid until<span className="sr-only">, {name}</span>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={`exp-${id}`}
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            s.setError("");
            s.setSaved(false);
          }}
          aria-invalid={s.error ? true : undefined}
          aria-describedby={s.error ? `exp-${id}-e` : undefined}
          className={`${inputClass} !mt-1 !w-44`}
        />
        <button type="submit" disabled={s.busy || date === (expiresOn ?? "")} className={`${secondaryButton} mt-1`}>
          {s.busy ? "Saving..." : "Save date"}
        </button>
        {s.saved && !s.busy ? <span role="status">Saved</span> : null}
      </div>
      <FieldError id={`exp-${id}-e`} text={s.error} />
    </form>
  );
}

export function GraceDaysForm({ days }: { days: number }) {
  const [value, setValue] = useState(String(days));
  const s = useSave();
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        s.save({ action: "grace", days: value });
      }}
    >
      <label htmlFor="grace" className="text-sm font-medium">
        Days to renew after a permit expires
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id="grace"
          inputMode="numeric"
          maxLength={2}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            s.setError("");
            s.setSaved(false);
          }}
          aria-invalid={s.error ? true : undefined}
          aria-describedby={s.error ? "grace-hint grace-e" : "grace-hint"}
          className={`${inputClass} !mt-1 !w-20 tabular-nums`}
        />
        <button type="submit" disabled={s.busy || value.trim() === String(days)} className={`${secondaryButton} mt-1`}>
          {s.busy ? "Saving..." : "Save"}
        </button>
        {s.saved && !s.busy ? <span role="status">Saved</span> : null}
      </div>
      <p id="grace-hint" className="mt-1 text-sm">
        20 days after December 31 is January 20. Add days if the municipal hall moves the deadline.
      </p>
      <FieldError id="grace-e" text={s.error} />
    </form>
  );
}