"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CrewPreview } from "@/components/business/crew-panel";
import { FieldError, dangerButton, inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";
import type { BookingCharge } from "@/lib/bookings/data";
import { formatDateTime, manilaToday, type BookingStatus } from "@/lib/bookings/status";
import { formatPeso } from "@/lib/business/format";
import type { JobNeeds, StaffData } from "@/lib/dss";
import { DELAY_REASONS } from "@/lib/workflow/reasons";

// Where the owner runs the job: set the date, tick the steps, move it along,
// add extra charges and send the final bill.

type Job = { refNo: string; name: string; at: string; minutes: number };
type Props = {
  bookingId: string;
  status: BookingStatus;
  // what the customer asked for, "YYYY-MM-DD" and "HH:MM"
  preferred: { date: string; time: string };
  scheduledAt: string | null;
  offerAt: string | null;
  offerNote: string | null;
  minutes: number;
  otherJobs: Job[];
  today: string;
  delivery: boolean;
  canPause: boolean;
  steps: { key: string; label: string; done: boolean; locked: boolean; before?: boolean }[];
  charges: BookingCharge[];
  balance: number;
  // for the staff check in the date form
  need: JobNeeds;
  staffData: StaffData;
  now: string;
};

type Run = (body: Record<string, unknown>) => Promise<Record<string, string> | null>;

function useJob(bookingId: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // returns null when saved, or the field errors
  const run: Run = async (body) => {
    setBusy(true);
    setError("");
    const { json } = await sendJson("POST", `/api/business/bookings/${bookingId}/job`, body);
    setBusy(false);
    if (json?.ok) {
      router.refresh();
      return null;
    }
    const fields = json?.error?.fields ?? {};
    if (!Object.keys(fields).length) setError(json?.error?.message ?? "Could not save. Please try again.");
    return fields;
  };
  return { busy, error, run };
}

const at = (date: string, time: string) => new Date(`${date}T${time}:00+08:00`);

function Alert({ text }: { text: string }) {
  return text ? (
    <p role="alert" className="font-medium text-[var(--danger)]">
      {text}
    </p>
  ) : null;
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

function Reason({ id, reason, note, error, onReason, onNote }: { id: string; reason: string; note: string; error?: string; onReason: (v: string) => void; onNote: (v: string) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor={`${id}-reason`} className="text-sm font-medium">
          Reason (the customer sees this)
        </label>
        <select id={`${id}-reason`} value={reason} onChange={(e) => onReason(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} className={inputClass}>
          <option value="">Choose one</option>
          {DELAY_REASONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <FieldError id={`${id}-error`} text={error} />
      </div>
      <div>
        <label htmlFor={`${id}-note`} className="text-sm font-medium">
          Details <span className="font-normal">(optional)</span>
        </label>
        <input id={`${id}-note`} maxLength={250} value={note} onChange={(e) => onNote(e.target.value)} className={inputClass} />
      </div>
    </div>
  );
}
const joinReason = (reason: string, note: string) => (reason ? [reason, note.trim()].filter(Boolean).join(": ") : "");

function ScheduleForm({ p, run, busy }: { p: Props; run: Run; busy: boolean }) {
  const first = p.status === "ready_to_schedule";
  const [date, setDate] = useState(first ? p.preferred.date : "");
  const [time, setTime] = useState(p.preferred.time);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const start = date && time ? at(date, time).getTime() : NaN;
  const same = first && date === p.preferred.date && time === p.preferred.time;
  // with staff added, the staff check below is the real warning
  const hasStaff = p.staffData.staff.some((x) => x.isActive);
  // same day jobs that touch this one; a warning only, some businesses split the crew
  const clashes = p.otherJobs.filter((j) => {
    const s = new Date(j.at).getTime();
    return start < s + j.minutes * 60000 && s < start + p.minutes * 60000;
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!date || !time) return setErrors({ date: "Choose the date and time." });
    if (!same && !reason) return setErrors({ note: "Tell the customer why the date is different." });
    setErrors((await run({ action: "schedule", at: at(date, time).toISOString(), note: same ? "" : joinReason(reason, note) })) ?? {});
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="job-date" className="text-sm font-medium">
            Date
          </label>
          <input id="job-date" type="date" min={p.today} value={date} onChange={(e) => { setDate(e.target.value); setErrors({}); }} aria-invalid={errors.date ? true : undefined} aria-describedby={errors.date ? "job-date-error" : undefined} className={inputClass} />
          <FieldError id="job-date-error" text={errors.date} />
        </div>
        <div>
          <label htmlFor="job-time" className="text-sm font-medium">
            Time
          </label>
          <input id="job-time" type="time" value={time} onChange={(e) => { setTime(e.target.value); setErrors({}); }} className={inputClass} />
        </div>
      </div>
      {same ? (
        <p className="text-sm">This is the date and time the customer asked for, so it is set right away.</p>
      ) : (
        <>
          <p className="text-sm">The customer has to accept this date before it is set.</p>
          <Reason id="job-move" reason={reason} note={note} error={errors.note} onReason={(v) => { setReason(v); setErrors({}); }} onNote={setNote} />
        </>
      )}
      {clashes.length ? (
        <div role="status" className={`rounded-lg p-3 text-sm ${hasStaff ? "bg-[var(--glass)]" : "border border-[var(--ink)] bg-[var(--carbon)]"}`}>
          <p className="font-medium">Same time as another job:</p>
          <ul>
            {clashes.map((j) => (
              <li key={j.refNo} className="[overflow-wrap:anywhere]">
                {j.refNo}, {j.name}, {formatDateTime(j.at)}
              </li>
            ))}
          </ul>
          {hasStaff ? null : <p>You can still use this time if you have enough staff.</p>}
        </div>
      ) : null}
      <CrewPreview need={p.need} data={p.staffData} atMs={start} nowMs={new Date(p.now).getTime()} onUse={(d, t) => { setDate(d); setTime(t); setErrors({}); }} />
      <button type="submit" disabled={busy} className={`${primaryButton} w-full sm:w-auto`}>
        {busy ? "Saving..." : same ? "Set this date" : "Offer this date"}
      </button>
    </form>
  );
}

function ReasonForm({ id, action, button, run, busy }: { id: string; action: string; button: string; run: Run; busy: boolean }) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        if (!reason) return setError("Choose a reason.");
        const errs = await run({ action, note: joinReason(reason, note) });
        if (!errs) {
          setReason("");
          setNote("");
        }
      }}
    >
      <Reason id={id} reason={reason} note={note} error={error} onReason={(v) => { setReason(v); setError(""); }} onNote={setNote} />
      <button type="submit" disabled={busy} className={secondaryButton}>
        {busy ? "Saving..." : button}
      </button>
    </form>
  );
}

function ChargeForm({ run, busy }: { run: Run; busy: boolean }) {
  const [v, setV] = useState({ label: "", amount: "", reason: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof typeof v, val: string) => {
    setV((x) => ({ ...x, [k]: val }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const errs = await run({ action: "add_charge", ...v });
        setErrors(errs ?? {});
        if (!errs) setV({ label: "", amount: "", reason: "" });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
        <div>
          <label htmlFor="charge-label" className="text-sm font-medium">
            What is it for?
          </label>
          <input id="charge-label" maxLength={80} value={v.label} onChange={(e) => set("label", e.target.value)} placeholder="e.g. Balloon arch, overtime" aria-invalid={errors.label ? true : undefined} aria-describedby={errors.label ? "charge-label-error" : undefined} className={inputClass} />
          <FieldError id="charge-label-error" text={errors.label} />
        </div>
        <div>
          <label htmlFor="charge-amount" className="text-sm font-medium">
            Amount ({"\u20B1"})
          </label>
          <input id="charge-amount" inputMode="decimal" value={v.amount} onChange={(e) => set("amount", e.target.value)} aria-invalid={errors.amount ? true : undefined} aria-describedby={errors.amount ? "charge-amount-error" : undefined} className={`${inputClass} text-right tabular-nums`} />
          <FieldError id="charge-amount-error" text={errors.amount} />
        </div>
      </div>
      <div>
        <label htmlFor="charge-reason" className="text-sm font-medium">
          Reason (the customer sees this)
        </label>
        <input id="charge-reason" maxLength={300} value={v.reason} onChange={(e) => set("reason", e.target.value)} placeholder="e.g. You asked for it during the visit" aria-invalid={errors.reason ? true : undefined} aria-describedby={errors.reason ? "charge-reason-error" : undefined} className={inputClass} />
        <FieldError id="charge-reason-error" text={errors.reason} />
      </div>
      <button type="submit" disabled={busy} className={secondaryButton}>
        {busy ? "Saving..." : "Send to the customer"}
      </button>
    </form>
  );
}

// "Our crew is leaving now". Asks first when it looks too early.
function LeaveButton({ p, run, busy }: { p: Props; run: Run; busy: boolean }) {
  const [asking, setAsking] = useState(false);
  const missing = p.steps.filter((s) => s.before && !s.done).map((s) => s.label);
  // is the job on a later day?
  const early = () => !!p.scheduledAt && manilaToday(new Date(p.scheduledAt)) > manilaToday();
  const leave = () => run({ action: "step", step: "on_the_way" });

  if (!asking) {
    return (
      <button type="button" disabled={busy} onClick={() => (missing.length || early() ? setAsking(true) : leave())} className={`${primaryButton} w-full sm:w-auto`}>
        {busy ? "Saving..." : "Our crew is leaving now"}
      </button>
    );
  }
  return (
    <div role="group" aria-labelledby="leave-title" aria-describedby="leave-text" className="rounded-lg bg-[var(--glass)] p-4">
      <p id="leave-title" className="font-semibold">
        Is your crew really leaving now?
      </p>
      <div id="leave-text" className="mt-1 space-y-1">
        {early() && p.scheduledAt ? (
          <p>
            The job is on <strong>{formatDateTime(p.scheduledAt)}</strong>, not today.
          </p>
        ) : null}
        {missing.length ? <p>Not ticked yet: {missing.join(", ")}.</p> : null}
        <p>The customer will be told that the crew is on the way. You can&apos;t undo this.</p>
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <button type="button" autoFocus disabled={busy} onClick={() => setAsking(false)} className={secondaryButton}>
          Not yet
        </button>
        <button type="button" disabled={busy} onClick={leave} className={primaryButton}>
          {busy ? "Saving..." : "Yes, they are leaving"}
        </button>
      </div>
    </div>
  );
}

export function JobPanel(p: Props) {
  const { busy, error, run } = useJob(p.bookingId);
  const step = (name: string, label: string) => (
    <button type="button" disabled={busy} onClick={() => run({ action: "step", step: name })} className={`${primaryButton} w-full sm:w-auto`}>
      {busy ? "Saving..." : label}
    </button>
  );
  const open = ["ready_to_schedule", "scheduled", "on_the_way", "in_progress", "paused"].includes(p.status);
  const waiting = p.charges.filter((c) => c.status === "pending");
  const undone = p.steps.filter((s) => !s.done).length;

  const offer = p.offerAt ? (
    <div className="rounded-lg bg-[var(--glass)] p-4">
      <p>
        Waiting for the customer to accept <strong>{formatDateTime(p.offerAt)}</strong>.
      </p>
      {p.offerNote ? <p className="text-sm [overflow-wrap:anywhere]">{p.offerNote}</p> : null}
    </div>
  ) : null;

  let title = "";
  let main: React.ReactNode = null;
  if (p.status === "ready_to_schedule" || p.status === "paused") {
    title = p.offerAt ? "New date offered" : p.status === "paused" ? "Set a date to continue" : "Set the date";
    main = offer ? (
      <div className="space-y-3">
        {offer}
        <More summary="Offer a different date">
          <ScheduleForm p={p} run={run} busy={busy} />
        </More>
      </div>
    ) : (
      <ScheduleForm p={p} run={run} busy={busy} />
    );
  } else if (p.status === "scheduled") {
    title = "Prepare for the job";
    main = (
      <div className="space-y-4">
        {offer ?? <p>Scheduled for {p.scheduledAt ? <strong>{formatDateTime(p.scheduledAt)}</strong> : "a date"}. Tap the button only when your crew leaves.</p>}
        {offer ? (
          <button type="button" disabled={busy} onClick={() => run({ action: "schedule", at: p.scheduledAt, note: "" })} className={`${secondaryButton} w-full sm:w-auto`}>
            Keep the current date{p.scheduledAt ? `, ${formatDateTime(p.scheduledAt)}` : ""}
          </button>
        ) : (
          <LeaveButton p={p} run={run} busy={busy} />
        )}
        <More summary={offer ? "Offer a different date" : "Move the date"}>
          <ScheduleForm p={p} run={run} busy={busy} />
        </More>
      </div>
    );
  } else if (p.status === "on_the_way") {
    title = "Crew on the way";
    main = p.delivery ? step("done", "Food delivered") : step("start", "Crew arrived, start the work");
  } else if (p.status === "in_progress") {
    title = "Work in progress";
    main = (
      <div className="space-y-4">
        {undone ? <p className="text-sm">{undone === 1 ? "1 step is" : `${undone} steps are`} not ticked yet.</p> : null}
        {step("done", "Work is finished")}
        {p.canPause ? (
          <More summary="Pause and continue another day">
            <ReasonForm id="pause" action="pause" button="Pause the job" run={run} busy={busy} />
          </More>
        ) : null}
      </div>
    );
  } else if (p.status === "done") {
    title = "Send the final bill";
    main = (
      <div className="space-y-4">
        <p>
          {p.balance > 0 ? (
            <>
              The customer still has to pay <strong>{formatPeso(p.balance)}</strong>. Add any extra charge below first.
            </>
          ) : (
            "Nothing is left to pay. Sending the bill completes this booking."
          )}
        </p>
        {waiting.length ? <p className="text-sm">Wait for the customer to answer the extra charge, or remove it, before you send the bill.</p> : null}
        <button type="button" disabled={busy || waiting.length > 0} onClick={() => run({ action: "bill" })} className={`${primaryButton} w-full sm:w-auto`}>
          {busy ? "Saving..." : "Send the final bill"}
        </button>
      </div>
    );
  } else if (p.status === "balance_due") {
    title = "Waiting for the balance";
    main = (
      <div className="space-y-4">
        <p>
          The customer can upload a receipt for <strong>{formatPeso(p.balance)}</strong>. If they paid you in cash, record it here.
        </p>
        <button type="button" disabled={busy} onClick={() => run({ action: "cash" })} className={`${primaryButton} w-full sm:w-auto`}>
          {busy ? "Saving..." : `I received ${formatPeso(p.balance)} in cash`}
        </button>
      </div>
    );
  }
  if (!main) return null;

  return (
    <div className="space-y-3">
      <section aria-label={title} className="rounded-xl border border-[var(--ink)] bg-white p-5 shadow-[0_0_0_3px_var(--carbon)]">
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        <div className="mt-3 space-y-3">
          <Alert text={error} />
          {main}
        </div>
        {open && p.steps.length ? (
          <fieldset className="mt-5 border-t border-[var(--rule)] pt-4">
            <legend className="sr-only">Steps</legend>
            <p aria-hidden="true" className="text-sm font-semibold">
              Steps (the customer sees these)
            </p>
            <ul className="mt-1">
              {p.steps.map((s) => (
                <li key={s.key}>
                  {/* a step ticked too early can still be unticked */}
                  <label className={`flex min-h-11 items-center gap-3 ${s.locked && !s.done ? "text-[var(--ink)]/70" : "cursor-pointer"}`}>
                    <input type="checkbox" checked={s.done} disabled={busy || (s.locked && !s.done)} aria-describedby={s.locked ? `${s.key}-lock` : undefined} onChange={() => run({ action: "check", item: s.key, done: !s.done })} className="h-5 w-5 shrink-0 accent-[var(--teal)]" />
                    <span className="[overflow-wrap:anywhere]">{s.label}</span>
                  </label>
                  {s.locked ? (
                    <p id={`${s.key}-lock`} className={`-mt-1 mb-2 pl-8 text-sm ${s.done ? "font-medium text-[var(--danger)]" : ""}`}>
                      {s.done ? "Ticked too early. Please untick it." : "You can tick this after the crew arrives"}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </fieldset>
        ) : null}
      </section>

      {["scheduled", "on_the_way", "in_progress"].includes(p.status) ? (
        <More summary="Report a delay">
          <ReasonForm id="delay" action="delay" button="Tell the customer" run={run} busy={busy} />
        </More>
      ) : null}

      {open || p.status === "done" ? (
        <More summary={waiting.length ? `Extra charges (${waiting.length} waiting)` : "Extra charges"}>
          {waiting.length ? (
            <ul className="mb-4 space-y-2">
              {waiting.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--glass)] p-3">
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {c.label}, {formatPeso(c.amount)}
                    <span className="block text-sm">Waiting for the customer</span>
                  </span>
                  <button type="button" disabled={busy} onClick={() => run({ action: "remove_charge", chargeId: c.id })} className={dangerButton}>
                    Remove<span className="sr-only"> {c.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mb-3 text-sm">It is added to the bill only after the customer agrees.</p>
          <ChargeForm run={run} busy={busy} />
        </More>
      ) : null}
    </div>
  );
}