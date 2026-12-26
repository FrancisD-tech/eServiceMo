"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { FieldError, dangerButton, inputClass, primaryButton, sendJson } from "@/components/ui";
import { formatPeso } from "@/lib/business/format";
import type { BookingStatus } from "@/lib/bookings/status";
import { PAYMENT_METHODS, validatePaymentFields } from "@/lib/bookings/validation";

type Props = {
  bookingId: string;
  status: BookingStatus;
  // the business is suspended and no payment was sent yet
  onHold: boolean;
  // the customer's own account is suspended
  suspended: boolean;
  quoteTotal: number | null;
  downPaymentAmount: number | null;
  quoteExpired: boolean;
  paymentInstructions: string | null;
  lastRejectedNote: string | null;
  // what is left to pay after the job
  balance: number;
};

const CANCELLABLE: BookingStatus[] = ["requested", "survey_scheduled", "quoted", "awaiting_down_payment"];

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="rounded-xl border border-[var(--ink)] bg-white p-5 shadow-[0_0_0_3px_var(--carbon)]">
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function More({ summary, children }: { summary: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-lg border border-[var(--rule)] bg-white">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] [&::-webkit-details-marker]:hidden">
        {summary}
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="border-t border-[var(--rule)] p-4">{children}</div>
    </details>
  );
}

function useAction(bookingId: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    const { json } = await sendJson("POST", `/api/bookings/${bookingId}`, body);
    setBusy(false);
    if (json?.ok) router.refresh();
    else setError(json?.error?.fields?.reason ?? json?.error?.message ?? "Could not save. Please try again.");
  }
  return { busy, error, run };
}

function ReasonAction({ bookingId, action, label, button }: { bookingId: string; action: string; label: string; button: string }) {
  const { busy, error, run } = useAction(bookingId);
  const [reason, setReason] = useState("");
  const fid = `${action}-reason`;
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) run({ action, reason });
      }}
      className="space-y-3"
    >
      <div>
        <label htmlFor={fid} className="text-sm font-medium">
          {label}
        </label>
        <textarea id={fid} rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? `${fid}-error` : undefined} className={inputClass} />
        <FieldError id={`${fid}-error`} text={error} />
      </div>
      <button type="submit" disabled={busy} className={`${dangerButton} w-full sm:w-auto`}>
        {busy ? "Saving..." : button}
      </button>
    </form>
  );
}

function AcceptQuote({ bookingId, total, down }: { bookingId: string; total: number; down: number }) {
  const { busy, error, run } = useAction(bookingId);
  return (
    <div className="space-y-3">
      <p>
        Total <strong>{formatPeso(total)}</strong>.{" "}
        {down > 0 ? (
          <>
            After you accept, pay the down payment of <strong>{formatPeso(down)}</strong> to confirm the booking.
          </>
        ) : (
          <>No down payment: you pay after the job.</>
        )}
      </p>
      {error ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      <button type="button" disabled={busy} onClick={() => run({ action: "accept" })} className={`${primaryButton} w-full sm:w-auto`}>
        {busy ? "Saving..." : "Accept quotation"}
      </button>
    </div>
  );
}

// the down payment, or the balance after the job (always the full balance)
function PayForm({ bookingId, down, total, instructions, rejectedNote, balance = false }: { bookingId: string; down: number; total: number; instructions: string | null; rejectedNote: string | null; balance?: boolean }) {
  const router = useRouter();
  const [method, setMethod] = useState("gcash");
  const [referenceNo, setReferenceNo] = useState("");
  const [amount, setAmount] = useState(down.toFixed(2));
  const [receipt, setReceipt] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const checked = validatePaymentFields({ method, referenceNo, amount }, down, total, balance);
    const errs = { ...checked.errors };
    if (!receipt) errs.receipt = "Add a photo or screenshot of the receipt.";
    setErrors(errs);
    setFormError("");
    if (Object.keys(errs).length || !receipt) return;

    setBusy(true);
    try {
      const body = new FormData();
      body.append("method", method);
      body.append("referenceNo", referenceNo);
      body.append("amount", amount);
      body.append("receipt", receipt);
      const res = await fetch(`/api/bookings/${bookingId}/payment`, { method: "POST", body });
      let json: { ok?: boolean; error?: { message?: string; fields?: Record<string, string> } } | null = null;
      try {
        json = await res.json();
      } catch {}
      if (res.ok && json?.ok) {
        router.refresh();
        return;
      }
      setErrors(json?.error?.fields ?? {});
      setFormError(json?.error?.message ?? `Could not send (server answered ${res.status}).`);
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {rejectedNote ? (
        <p className="rounded-md border border-[var(--danger)] p-3 text-[var(--danger)]">
          <strong>Your last payment was not accepted:</strong> {rejectedNote}
        </p>
      ) : null}
      <p>
        Send <strong>{formatPeso(down)}</strong>
        {instructions ? (
          <>
            {" "}
            to: <strong className="[overflow-wrap:anywhere]">{instructions}</strong>
          </>
        ) : (
          " using the payment details the business gives you"
        )}
        . Then upload the receipt here.{balance ? " If you pay in cash, give it to the business and they will record it." : ""}
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="method" className="text-sm font-medium">
            Paid with
          </label>
          <select id="method" value={method} onChange={(e) => setMethod(e.target.value)} aria-invalid={errors.method ? true : undefined} className={inputClass}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <FieldError id="method-error" text={errors.method} />
        </div>
        <div>
          <label htmlFor="referenceNo" className="text-sm font-medium">
            Reference no.
          </label>
          <input id="referenceNo" value={referenceNo} maxLength={45} autoComplete="off" onChange={(e) => { setReferenceNo(e.target.value); setErrors((x) => ({ ...x, referenceNo: "" })); }} aria-invalid={errors.referenceNo ? true : undefined} aria-describedby={errors.referenceNo ? "referenceNo-error" : undefined} className={inputClass} />
          <FieldError id="referenceNo-error" text={errors.referenceNo} />
        </div>
        <div>
          <label htmlFor="amount" className="text-sm font-medium">
            Amount paid (₱)
          </label>
          <input id="amount" inputMode="decimal" readOnly={balance} value={amount} onChange={(e) => { setAmount(e.target.value); setErrors((x) => ({ ...x, amount: "" })); }} aria-invalid={errors.amount ? true : undefined} aria-describedby={errors.amount ? "amount-error" : undefined} className={`${inputClass} tabular-nums`} />
          <FieldError id="amount-error" text={errors.amount} />
        </div>
      </div>
      <PhotoPicker
        id="receipt"
        label="Receipt photo or screenshot"
        hint="The reference number and amount must be readable."
        value={receipt}
        guide="document"
        error={errors.receipt}
        onChange={(f) => {
          setReceipt(f);
          setErrors((x) => ({ ...x, receipt: "" }));
        }}
      />
      {formError ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {formError}
        </p>
      ) : null}
      <button type="submit" disabled={busy} className={`${primaryButton} w-full sm:w-auto`}>
        {busy ? "Sending..." : "Send payment receipt"}
      </button>
    </form>
  );
}

export function CustomerBookingActions(p: Props) {
  const cancel = CANCELLABLE.includes(p.status) ? (
    <More summary="Cancel this booking">
      <ReasonAction bookingId={p.bookingId} action="cancel" label="Reason (optional, the business sees this)" button="Cancel booking" />
    </More>
  ) : null;

   if (p.onHold) {
    return (
      <div className="space-y-3">
        <Panel title="On hold">
          <p>This business is suspended for now, so your booking can&apos;t continue yet. Please don&apos;t send any payment. You can wait, or cancel the booking. We will notify you when the business is back.</p>
        </Panel>
        {cancel}
      </div>
    );
  }

  if (p.status === "quoted" && p.quoteTotal !== null) {
    return (
      <div className="space-y-3">
        <Panel title="Your quotation is ready">
          {p.quoteExpired ? (
            <p>This quotation has expired. Ask the business for a new one, or decline it.</p>
            ) : p.suspended ? (
            <p>You can&apos;t accept it while your account is suspended.</p>
          ) : (
            <AcceptQuote bookingId={p.bookingId} total={p.quoteTotal} down={p.downPaymentAmount ?? 0} />
          )}
        </Panel>
        <More summary="Decline the quotation">
          <ReasonAction bookingId={p.bookingId} action="decline_quote" label="Reason (optional, the business sees this)" button="Decline quotation" />
        </More>
      </div>
    );
  }

  if (p.status === "awaiting_down_payment" && p.downPaymentAmount !== null && p.quoteTotal !== null) {
    return (
      <div className="space-y-3">
        <Panel title="Pay the down payment">
          <PayForm bookingId={p.bookingId} down={p.downPaymentAmount} total={p.quoteTotal} instructions={p.paymentInstructions} rejectedNote={p.lastRejectedNote} />
        </Panel>
        {cancel}
      </div>
    );
  }

  if (p.status === "balance_due" && p.balance > 0) {
    return (
      <Panel title="Pay the balance">
        <PayForm bookingId={p.bookingId} down={p.balance} total={p.balance} instructions={p.paymentInstructions} rejectedNote={p.lastRejectedNote} balance />
      </Panel>
    );
  }

  return cancel;
}