"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldError, inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";
import { formatPeso } from "@/lib/business/format";
import { CATERING_DP_MAX, CATERING_DP_MIN, cateringDownPayment, cateringDownPaymentError } from "@/lib/catering-quote";

// The catering owner's quotation. Its own file, so changes to the other
// trades' quotation form (components/business/booking-actions.tsx) don't touch it.
// Down payment is always 1% to 100% here.

type Line = { label: string; amount: string };
type Existing = { items: { label: string; amount: number }[]; durationMinutes: number | null; note: string | null } | null;
type Suggested = { items: { label: string; amount: number | null }[]; durationMinutes: number } | null;

export function CateringQuoteForm({
  bookingId,
  downPaymentPercent,
  existing,
  suggested = null,
}: {
  bookingId: string;
  // the policy % (new quote) or the % of the quote being changed
  downPaymentPercent: number;
  existing: Existing;
  suggested?: Suggested;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const toHours = (m: number) => String(Math.round((m / 60) * 100) / 100);
  const [lines, setLines] = useState<Line[]>(
    existing?.items.length
      ? existing.items.map((i) => ({ label: i.label, amount: String(i.amount) }))
      : suggested?.items.length
        ? suggested.items.map((i) => ({ label: i.label, amount: i.amount === null ? "" : String(i.amount) }))
        : [{ label: "", amount: "" }]
  );
  const [hours, setHours] = useState(existing?.durationMinutes ? toHours(existing.durationMinutes) : suggested ? toHours(suggested.durationMinutes) : "4");
  // new quote with a 0% policy: start empty, so "no down payment" is never sent by accident
  const [dp, setDp] = useState(existing || downPaymentPercent > 0 ? String(downPaymentPercent) : "");
  const [validDays, setValidDays] = useState("7");
  const [note, setNote] = useState(existing?.note ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");

  const total = lines.reduce((sum, l) => {
    const n = Number(l.amount.replace(/[,\s\u20B1]/g, ""));
    return Number.isFinite(n) ? sum + n : sum;
  }, 0);
  const pct = cateringDownPayment(dp);
  const down = pct !== null ? Math.round(total * pct) / 100 : null;

  function clear(...keys: string[]) {
    setErrors((e) => {
      const next = { ...e };
      for (const k of keys) delete next[k];
      return next;
    });
    setFormError("");
  }
  function setLine(i: number, k: keyof Line, val: string) {
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: val } : l)));
    clear(`items.${i}.${k}`, "items");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    // checked here too, so the owner sees it before anything is sent
    if (pct === null) {
      setErrors({ downPaymentPercent: cateringDownPaymentError(dp) });
      setFormError("Please fix the highlighted fields.");
      document.getElementById("downPaymentPercent")?.focus();
      return;
    }
    setBusy(true);
    const { json } = await sendJson("POST", `/api/business/bookings/${bookingId}`, {
      action: "quote",
      items: lines,
      durationHours: hours,
      validDays: Number(validDays),
      note,
      downPaymentPercent: pct,
    });
    setBusy(false);
    if (json?.ok) {
      router.refresh();
      return;
    }
    setErrors(json?.error?.fields ?? {});
    setFormError(json?.error?.message ?? "Could not send. Please try again.");
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {suggested && !existing ? <p className="text-sm">We filled in what the customer ordered and the transport estimate. Check the amounts, then send.</p> : null}
      <fieldset>
        <legend className="text-sm font-medium">Lines (package, dishes, add-ons, transport)</legend>
        <ul className="mt-2 space-y-3">
          {lines.map((l, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_8rem] gap-2 sm:grid-cols-[minmax(0,1fr)_9rem_auto]">
              <div>
                <label htmlFor={`line-${i}-label`} className="sr-only">
                  Line {i + 1} description
                </label>
                <input id={`line-${i}-label`} value={l.label} maxLength={80} onChange={(e) => setLine(i, "label", e.target.value)} placeholder={i === 0 ? "e.g. Fiesta package, 50 guests" : "Description"} aria-invalid={errors[`items.${i}.label`] ? true : undefined} className={`${inputClass} !mt-0`} />
                <FieldError id={`line-${i}-label-error`} text={errors[`items.${i}.label`]} />
              </div>
              <div>
                <label htmlFor={`line-${i}-amount`} className="sr-only">
                  Line {i + 1} amount in pesos
                </label>
                <input id={`line-${i}-amount`} inputMode="decimal" value={l.amount} onChange={(e) => setLine(i, "amount", e.target.value)} placeholder={"\u20B1 0.00"} aria-invalid={errors[`items.${i}.amount`] ? true : undefined} className={`${inputClass} !mt-0 text-right tabular-nums`} />
                <FieldError id={`line-${i}-amount-error`} text={errors[`items.${i}.amount`]} />
              </div>
              {lines.length > 1 ? (
                <button type="button" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="col-span-2 min-h-11 justify-self-start text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)] sm:col-span-1">
                  Remove<span className="sr-only"> line {i + 1}</span>
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        <FieldError id="items-error" text={errors.items} />
        {lines.length < 20 ? (
          <button type="button" onClick={() => setLines((ls) => [...ls, { label: "", amount: "" }])} className={`${secondaryButton} mt-3`}>
            Add a line
          </button>
        ) : null}
      </fieldset>

      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-y-1 rounded-lg bg-[var(--glass)] p-4">
        <dt className="text-lg font-semibold">Total</dt>
        <dd className="text-right text-lg font-bold tabular-nums" aria-live="polite">
          {formatPeso(total)}
        </dd>
        <dt>{pct !== null ? `Down payment (${pct}%)` : "Down payment"}</dt>
        <dd className="text-right tabular-nums">{down === null ? "Enter the %" : pct === 0 ? "None" : formatPeso(down)}</dd>
        {down !== null ? (
          <>
            <dt>Balance after the event</dt>
            <dd className="text-right tabular-nums">{formatPeso(Math.round((total - down) * 100) / 100)}</dd>
          </>
        ) : null}
      </dl>

      <div className="max-w-xs">
        <label htmlFor="downPaymentPercent" className="text-sm font-medium">
          Down payment for this quotation (%)
        </label>
        <input
          id="downPaymentPercent"
          inputMode="numeric"
          value={dp}
          onChange={(e) => {
            // digits only, and never more than 100
            const digits = e.target.value.replace(/\D/g, "").slice(0, 3);
            setDp(digits !== "" && Number(digits) > CATERING_DP_MAX ? String(CATERING_DP_MAX) : digits);
            clear("downPaymentPercent");
            // 030 or 05: show the error right away instead of reading it as 30 or 5
            if (/^0\d/.test(digits)) setErrors((x) => ({ ...x, downPaymentPercent: cateringDownPaymentError(digits) }));
          }}
          placeholder="e.g. 30"
          aria-invalid={errors.downPaymentPercent ? true : undefined}
          aria-describedby={errors.downPaymentPercent ? "downPaymentPercent-hint downPaymentPercent-error" : "downPaymentPercent-hint"}
          className={inputClass}
        />
        <p id="downPaymentPercent-hint" className="mt-1 text-sm">
          {CATERING_DP_MIN} to {CATERING_DP_MAX}. The customer pays this to confirm the event, and the rest after. 0 = no down payment, they pay everything after the event.
          {!existing && downPaymentPercent > 0 ? ` Starts at your policy (${downPaymentPercent}%).` : ""}
        </p>
        <FieldError id="downPaymentPercent-error" text={errors.downPaymentPercent} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="durationHours" className="text-sm font-medium">
            Hours your staff are at the event
          </label>
          <input id="durationHours" inputMode="decimal" value={hours} onChange={(e) => { setHours(e.target.value); clear("durationHours"); }} placeholder="e.g. 4" aria-invalid={errors.durationHours ? true : undefined} aria-describedby={errors.durationHours ? "durationHours-hint durationHours-error" : "durationHours-hint"} className={inputClass} />
          <p id="durationHours-hint" className="mt-1 text-sm">
            From setting up to cleaning up. The customer sees it on the quotation, and it&apos;s used to plan your staff&apos;s schedule that day.
          </p>
          <FieldError id="durationHours-error" text={errors.durationHours} />
        </div>
        <div>
          <label htmlFor="validDays" className="text-sm font-medium">
            Customer must accept within (days)
          </label>
          <input id="validDays" inputMode="numeric" value={validDays} onChange={(e) => { setValidDays(e.target.value.replace(/\D/g, "").slice(0, 2)); clear("validDays"); }} aria-invalid={errors.validDays ? true : undefined} aria-describedby={errors.validDays ? "validDays-hint validDays-error" : "validDays-hint"} className={inputClass} />
          <p id="validDays-hint" className="mt-1 text-sm">
            1 to 30. The customer sees the last day as &quot;Valid until&quot;. After that they can&apos;t accept it, and you can send a new one.
          </p>
          <FieldError id="validDays-error" text={errors.validDays} />
        </div>
      </div>
      <div>
        <label htmlFor="quoteNote" className="text-sm font-medium">
          Note (optional)
        </label>
        <textarea id="quoteNote" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Price includes 4 serving staff and set-up." className={inputClass} />
        <FieldError id="note-error" text={errors.note} />
      </div>
      {formError ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {formError}
        </p>
      ) : null}
      <button type="submit" disabled={busy} className={`${primaryButton} w-full sm:w-auto`}>
        {busy ? "Sending..." : existing ? "Send updated quotation" : "Send quotation"}
      </button>
    </form>
  );
}