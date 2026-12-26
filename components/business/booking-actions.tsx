"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CateringQuoteForm } from "@/components/business/catering-quote-form";
import { FieldError, dangerButton, inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";
import { formatPeso } from "@/lib/business/format";
import { formatDateTime, type BookingStatus } from "@/lib/bookings/status";

type Props = {
  bookingId: string;
  status: BookingStatus;
  // the business is suspended and no payment was sent yet
  onHold: boolean;
  needsSiteVisit: boolean;
  surveyAt: string | null;
  surveyDone: boolean;
  downPaymentPercent: number;
  existingQuote: { items: { label: string; amount: number }[]; durationMinutes: number | null; note: string | null } | null;
  // menu bookings: lines filled in from what the customer picked, plus transport
  suggestedQuote: { items: { label: string; amount: number | null }[]; durationMinutes: number } | null;
  pendingPayment: { id: string; amount: number; referenceNo: string } | null;
  today: string;
  opensAt: string;
  closesAt: string;
  // catering uses its own quotation form (components/business/catering-quote-form.tsx)
  catering?: boolean;
  // the customer wants a decorator: the owner may visit the venue first
  decor?: boolean;
};

type Result = { errors: Record<string, string>; message: string } | null;

function useAction(bookingId: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run(body: Record<string, unknown>): Promise<Result> {
    setBusy(true);
    const { json } = await sendJson("POST", `/api/business/bookings/${bookingId}`, body);
    setBusy(false);
    if (json?.ok) {
      router.refresh();
      return null;
    }
    return { errors: json?.error?.fields ?? {}, message: json?.error?.message ?? "Could not save. Please try again." };
  }
  return { busy, run };
}

function Panel({ title, children, tone = "plain" }: { title: string; children: React.ReactNode; tone?: "plain" | "action" }) {
  return (
    <section
      aria-label={title}
      className={`rounded-xl border p-5 ${tone === "action" ? "border-[var(--ink)] bg-white shadow-[0_0_0_3px_var(--carbon)]" : "border-[var(--rule)] bg-white"}`}
    >
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function FormError({ text }: { text: string }) {
  return text ? (
    <p role="alert" className="font-medium text-[var(--danger)]">
      {text}
    </p>
  ) : null;
}

// ---------- Site visit ----------
function SurveyForm({ bookingId, today, opensAt, closesAt, moving, catering = false }: { bookingId: string; today: string; opensAt: string; closesAt: string; moving: boolean; catering?: boolean }) {
  const { busy, run } = useAction(bookingId);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const r = await run({ action: "survey", date, time, note });
    setErrors(r?.errors ?? {});
    // a problem with one field is shown next to that field only
    setFormError(r && Object.keys(r.errors).length === 0 ? r.message : "");
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="surveyDate" className="text-sm font-medium">
            Visit date
          </label>
          <input id="surveyDate" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={errors.surveyDate ? true : undefined} aria-describedby={errors.surveyDate ? "surveyDate-error" : undefined} className={inputClass} />
          <FieldError id="surveyDate-error" text={errors.surveyDate} />
        </div>
        <div>
          <label htmlFor="surveyTime" className="text-sm font-medium">
            Visit time
          </label>
          <input id="surveyTime" type="time" min={opensAt} max={closesAt} step={1800} value={time} onChange={(e) => setTime(e.target.value)} aria-invalid={errors.surveyTime ? true : undefined} aria-describedby={errors.surveyTime ? "surveyTime-error" : undefined} className={inputClass} />
          <FieldError id="surveyTime-error" text={errors.surveyTime} />
        </div>
      </div>
      <div>
        <label htmlFor="surveyNote" className="text-sm font-medium">
          Note for the customer (optional)
        </label>
        <input id="surveyNote" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={catering ? "e.g. We will measure the venue for the decoration." : "e.g. We will measure the windows; please be home."} aria-invalid={errors.surveyNote ? true : undefined} className={inputClass} />
        <FieldError id="surveyNote-error" text={errors.surveyNote} />
      </div>
      <FormError text={formError} />
      <button type="submit" disabled={busy} className={`${primaryButton} w-full sm:w-auto`}>
        {busy ? "Saving..." : moving ? "Move the visit" : "Schedule the visit"}
      </button>
    </form>
  );
}

// ---------- Quotation ----------
type Line = { label: string; amount: string };

function QuoteForm({
  bookingId,
  downPaymentPercent,
  existing,
  suggested = null,
}: {
  bookingId: string;
  downPaymentPercent: number;
  existing: Props["existingQuote"];
  suggested?: Props["suggestedQuote"];
}) {
  const { busy, run } = useAction(bookingId);
  const toHours = (m: number) => String(Math.round((m / 60) * 100) / 100);
  const [lines, setLines] = useState<Line[]>(
    existing?.items.length
      ? existing.items.map((i) => ({ label: i.label, amount: String(i.amount) }))
      : suggested?.items.length
        ? suggested.items.map((i) => ({ label: i.label, amount: i.amount === null ? "" : String(i.amount) }))
        : [{ label: "", amount: "" }]
  );
  const [hours, setHours] = useState(existing?.durationMinutes ? toHours(existing.durationMinutes) : suggested ? toHours(suggested.durationMinutes) : "");
  // starts at the policy %, can be changed for this quote only
  const [dp, setDp] = useState(String(downPaymentPercent));
  const [validDays, setValidDays] = useState("7");
  const [note, setNote] = useState(existing?.note ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");

  const total = lines.reduce((sum, l) => {
    const n = Number(l.amount.replace(/[,\s₱]/g, ""));
    return Number.isFinite(n) ? sum + n : sum;
  }, 0);
  const dpNum = Number(dp);
  const dpOk = dp !== "" && Number.isInteger(dpNum) && dpNum >= 0 && dpNum <= 100;
  const down = dpOk ? Math.round(total * dpNum) / 100 : 0;

  function setLine(i: number, k: keyof Line, val: string) {
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: val } : l)));
    setErrors((e) => ({ ...e, [`items.${i}.${k}`]: "", items: "" }));
    setFormError("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const r = await run({ action: "quote", items: lines, durationHours: hours, validDays: Number(validDays), note, downPaymentPercent: dp === "" ? "" : Number(dp) });
    setErrors(r?.errors ?? {});
    setFormError(r?.message ?? "");
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {suggested && !existing ? <p className="text-sm">We filled in the services the customer picked and the transport estimate. Check the amounts, then send.</p> : null}
      <fieldset>
        <legend className="text-sm font-medium">Lines (services, materials, labor, transport)</legend>
        <ul className="mt-2 space-y-3">
          {lines.map((l, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_8rem] gap-2 sm:grid-cols-[minmax(0,1fr)_9rem_auto]">
              <div>
                <label htmlFor={`line-${i}-label`} className="sr-only">
                  Line {i + 1} description
                </label>
                <input id={`line-${i}-label`} value={l.label} maxLength={80} onChange={(e) => setLine(i, "label", e.target.value)} placeholder={i === 0 ? "e.g. 6mm clear glass, 36 x 48 in" : "Description"} aria-invalid={errors[`items.${i}.label`] ? true : undefined} className={`${inputClass} !mt-0`} />
                <FieldError id={`line-${i}-label-error`} text={errors[`items.${i}.label`]} />
              </div>
              <div>
                <label htmlFor={`line-${i}-amount`} className="sr-only">
                  Line {i + 1} amount in pesos
                </label>
                <input id={`line-${i}-amount`} inputMode="decimal" value={l.amount} onChange={(e) => setLine(i, "amount", e.target.value)} placeholder="₱ 0.00" aria-invalid={errors[`items.${i}.amount`] ? true : undefined} className={`${inputClass} !mt-0 text-right tabular-nums`} />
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
        <dt>{dpOk && dpNum > 0 ? `Down payment (${dpNum}%)` : "Down payment"}</dt>
        <dd className="text-right tabular-nums">{dpOk && dpNum > 0 ? formatPeso(down) : "None, pays after"}</dd>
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
            setDp(e.target.value.replace(/\D/g, "").slice(0, 3));
            setErrors((x) => ({ ...x, downPaymentPercent: "" }));
            setFormError("");
          }}
          aria-invalid={errors.downPaymentPercent ? true : undefined}
          aria-describedby={errors.downPaymentPercent ? "downPaymentPercent-error" : "downPaymentPercent-hint"}
          className={inputClass}
        />
        <p id="downPaymentPercent-hint" className="mt-1 text-sm">
          Starts at your policy ({downPaymentPercent}%). 0 = the customer pays after the job.
        </p>
        <FieldError id="downPaymentPercent-error" text={errors.downPaymentPercent} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="durationHours" className="text-sm font-medium">
            Hours of work
          </label>
          <input id="durationHours" inputMode="decimal" value={hours} onChange={(e) => { setHours(e.target.value); setErrors((x) => ({ ...x, durationHours: "" })); setFormError(""); }} placeholder="e.g. 3" aria-invalid={errors.durationHours ? true : undefined} aria-describedby={errors.durationHours ? "durationHours-error" : "durationHours-hint"} className={inputClass} />
          <p id="durationHours-hint" className="mt-1 text-sm">
            How long the job takes your crew. The customer sees it on the quotation, and it&apos;s used to plan your crew&apos;s schedule.
          </p>
          <FieldError id="durationHours-error" text={errors.durationHours} />
        </div>
        <div>
          <label htmlFor="validDays" className="text-sm font-medium">
            Customer must accept within (days)
          </label>
          <input id="validDays" inputMode="numeric" value={validDays} onChange={(e) => { setValidDays(e.target.value.replace(/\D/g, "").slice(0, 2)); setErrors((x) => ({ ...x, validDays: "" })); }} aria-invalid={errors.validDays ? true : undefined} aria-describedby={errors.validDays ? "validDays-hint validDays-error" : "validDays-hint"} className={inputClass} />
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
        <textarea id="quoteNote" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Price includes sealant and installation." className={inputClass} />
        <FieldError id="note-error" text={errors.note} />
      </div>
      <FormError text={formError} />
      <button type="submit" disabled={busy} className={`${primaryButton} w-full sm:w-auto`}>
        {busy ? "Sending..." : existing ? "Send updated quotation" : "Send quotation"}
      </button>
    </form>
  );
}

// ---------- Reason forms (decline request, reject payment) ----------
function ReasonForm({ bookingId, label, button, body, placeholder }: { bookingId: string; label: string; button: string; body: Record<string, unknown>; placeholder: string }) {
  const { busy, run } = useAction(bookingId);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const fid = `${String(body.action)}-reason`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const r = await run({ ...body, reason });
    setError(r?.errors.reason || r?.message || "");
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div>
        <label htmlFor={fid} className="text-sm font-medium">
          {label}
        </label>
        <textarea id={fid} rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={placeholder} aria-invalid={error ? true : undefined} aria-describedby={error ? `${fid}-error` : undefined} className={inputClass} />
        <FieldError id={`${fid}-error`} text={error} />
      </div>
      <button type="submit" disabled={busy} className={`${dangerButton} w-full sm:w-auto`}>
        {busy ? "Saving..." : button}
      </button>
    </form>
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

function ConfirmPayment({ bookingId, payment }: { bookingId: string; payment: NonNullable<Props["pendingPayment"]> }) {
  const { busy, run } = useAction(bookingId);
  const [error, setError] = useState("");
  return (
    <div className="space-y-4">
      <p>
        The customer sent <strong>{formatPeso(payment.amount)}</strong>, reference <strong>{payment.referenceNo}</strong>. Check that this amount arrived in your account, then confirm it. The receipt is under Payments below.
      </p>
      <FormError text={error} />
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          const r = await run({ action: "review_payment", paymentId: payment.id, decision: "approved" });
          setError(r?.message ?? "");
        }}
        className={`${primaryButton} w-full sm:w-auto`}
      >
        {busy ? "Saving..." : "Confirm payment received"}
      </button>
      <More summary="Payment not received?">
        <ReasonForm
          bookingId={bookingId}
          label="Reason (the customer sees this)"
          button="Reject payment"
          body={{ action: "review_payment", paymentId: payment.id, decision: "rejected" }}
          placeholder="e.g. No GCash payment with this reference arrived."
        />
      </More>
    </div>
  );
}

export function BusinessBookingActions(p: Props) {
  const declineForm = (
    <More summary="Decline this request">
      <ReasonForm
        bookingId={p.bookingId}
        label="Reason (the customer sees this)"
        button="Decline request"
        body={{ action: "decline" }}
        placeholder="e.g. We are fully booked on that date. / We don't offer this service."
      />
    </More>
  );

  // suspended: no quotation or visit, but it can still be declined
  if (p.onHold) return p.status === "awaiting_down_payment" ? null : declineForm;

  if (p.status === "requested" || p.status === "survey_scheduled") {
    const visitFirst = p.needsSiteVisit && !p.surveyDone;
    return (
      <div className="space-y-3">
        {visitFirst ? (
          <Panel title={p.catering ? (p.surveyAt ? "Venue visit scheduled" : "Schedule the venue visit") : p.surveyAt ? "Site visit scheduled" : "Schedule the site visit"} tone={p.surveyAt ? "plain" : "action"}>
            <p className="mb-4">
              {p.surveyAt
                ? `You will visit on ${formatDateTime(p.surveyAt)}. Send the quotation after the visit. You can move the visit below.`
                : p.catering
                  ? "The customer ordered decoration. Visit the venue to measure it, then send the quotation."
                  : "This service needs a visit to measure or check the job before you can quote."}
            </p>
            <SurveyForm bookingId={p.bookingId} today={p.today} opensAt={p.opensAt} closesAt={p.closesAt} moving={!!p.surveyAt} catering={p.catering} />
          </Panel>
        ) : (
          <>
            <Panel title="Send a quotation" tone="action">
              {p.catering ? (
                <CateringQuoteForm bookingId={p.bookingId} downPaymentPercent={p.downPaymentPercent} existing={null} suggested={p.suggestedQuote} />
              ) : (
                <QuoteForm bookingId={p.bookingId} downPaymentPercent={p.downPaymentPercent} existing={null} suggested={p.suggestedQuote} />
              )}
            </Panel>
            {/* catering only visits the venue when the customer wants decoration */}
            {(p.catering ? p.decor : p.status === "requested") ? (
              <More summary={!p.catering ? "Need to see the job first? Schedule a visit" : p.surveyAt ? `Venue visit: ${formatDateTime(p.surveyAt)}. Move it` : "Need to see the venue first? Schedule a visit"}>
                <SurveyForm bookingId={p.bookingId} today={p.today} opensAt={p.opensAt} closesAt={p.closesAt} moving={!!p.surveyAt} catering={p.catering} />
              </More>
            ) : null}
          </>
        )}
        {declineForm}
      </div>
    );
  }

  if (p.status === "quoted") {
    return (
      <div className="space-y-3">
        <More summary="Change the quotation">
          {p.catering ? (
            <CateringQuoteForm bookingId={p.bookingId} downPaymentPercent={p.downPaymentPercent} existing={p.existingQuote} />
          ) : (
            <QuoteForm bookingId={p.bookingId} downPaymentPercent={p.downPaymentPercent} existing={p.existingQuote} />
          )}
        </More>
        {declineForm}
      </div>
    );
  }

  if ((p.status === "down_payment_review" || p.status === "balance_review") && p.pendingPayment) {
    return (
      <Panel title={p.status === "balance_review" ? "Check the balance payment" : "Check the down payment"} tone="action">
        <ConfirmPayment bookingId={p.bookingId} payment={p.pendingPayment} />
      </Panel>
    );
  }

  // after that, the job panel takes over (components/business/job-panel.tsx)
  return null;
}