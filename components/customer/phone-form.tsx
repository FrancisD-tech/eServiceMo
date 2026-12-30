"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FieldError, inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";
import { PH_MOBILE_HINT, checkPhMobile, formatPhMobile, type PhoneStatus } from "@/lib/phone";

// The customer's mobile number in Profile: its status, and a form to change it.

const STATUS: Record<PhoneStatus, { text: string; cls: string }> = {
  confirmed: { text: "Number confirmed", cls: "bg-[var(--teal)] text-white" },
  unconfirmed: { text: "Not confirmed yet", cls: "border border-[var(--rule)]" },
  wrong: { text: "A business couldn't reach it", cls: "bg-[var(--danger)] text-white" },
};

export function PhoneStatusBadge({ status }: { status: PhoneStatus }) {
  const s = STATUS[status];
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-medium ${s.cls}`}>{s.text}</span>;
}

// children: the "send code" part. It is about the saved number, so it hides while they type a new one.
export function PhoneForm({ phone, status, children }: { phone: string | null; status: PhoneStatus; children?: React.ReactNode }) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [open, setOpen] = useState(status === "wrong");
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const checked = checkPhMobile(value);
    if (!checked.ok) return setError(checked.error);
    setBusy(true);
    setError("");
    const { json } = await sendJson("POST", "/api/customer/phone", { phone: value });
    setBusy(false);
    if (json?.ok) {
      setSaved("Saved. Businesses will see your new number.");
      setOpen(false);
      setValue("");
      startRefresh(() => router.refresh());
      return;
    }
    setError(json?.error?.fields?.phone ?? json?.error?.message ?? "Could not save. Please try again.");
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="tabular-nums">{formatPhMobile(phone) || "Not set"}</span>
        {phone ? <PhoneStatusBadge status={status} /> : null}
      </div>
      {status === "wrong" ? (
        <p role="alert" className="mt-2 text-sm font-medium text-[var(--danger)]">
          A business called or texted this number and couldn&apos;t reach you. Enter your correct number to book again.
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="mt-2 text-sm font-medium text-[var(--teal)]">
          {saved}
        </p>
      ) : null}

      {open ? (
        <form onSubmit={submit} noValidate className="mt-3 space-y-3">
          <div className="max-w-xs">
            <label htmlFor="newPhone" className="text-sm font-medium">
              New mobile number
            </label>
            <input
              id="newPhone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0917 123 4567"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError("");
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "newPhone-error" : "newPhone-hint"}
              className={inputClass}
            />
            <p id="newPhone-hint" className="mt-1 text-sm">
              {PH_MOBILE_HINT}
            </p>
            <FieldError id="newPhone-error" text={error} />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? "Saving..." : "Save number"}
            </button>
            {status !== "wrong" ? (
              <button type="button" onClick={() => { setOpen(false); setError(""); }} className={secondaryButton}>
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => { setOpen(true); setSaved(""); }} className="mt-1 min-h-11 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
          Change number
        </button>
      )}
      {/* only hidden, so a code they already sent is still there after Cancel */}
      {children ? <div hidden={open || refreshing}>{children}</div> : null}
    </div>
  );
}