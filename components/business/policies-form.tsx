"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldError, inputClass, primaryButton, sendJson } from "@/components/ui";
import { DAY_NAMES, type Policies } from "@/lib/bookings/policies";
import { formatPeso } from "@/lib/business/format";
import type { BookingStyle } from "@/lib/trades";

type Values = {
  downPaymentPercent: string;
  paymentInstructions: string;
  workingDays: number[];
  opensAt: string;
  closesAt: string;
  overtimePolicy: string;
  reschedulePolicy: string;
  cancellationPolicy: string;
  otherPolicy: string;
  transportBaseFee: string;
  transportPerKm: string;
  overtimeAmount: string;
  overtimeUnit: "" | "hour" | "fixed";
  maxPersons: string;
};

const money = (n: number | null) => (n === null ? "" : String(n));
const onlyMoney = (t: string) => t.replace(/[^\d.]/g, "").slice(0, 10);

const TEXTS: { key: keyof Values; label: string; hint: string; max: number }[] = [
  {
    key: "overtimePolicy",
    label: "When a job takes longer",
    hint: "e.g. Work after 5:00 PM is charged as overtime. / Unfinished work continues on the next working day.",
    max: 300,
  },
  {
    key: "reschedulePolicy",
    label: "Rescheduling and double bookings",
    hint: "e.g. If two customers ask for the same time, the first to book keeps it; the other is offered a new date.",
    max: 300,
  },
  {
    key: "cancellationPolicy",
    label: "Cancelling",
    hint: "e.g. The down payment is not refunded once materials are bought.",
    max: 300,
  },
  { key: "otherPolicy", label: "Other rules", hint: "Anything else customers should know before booking.", max: 500 },
];

// Mon..Sun order for the checkboxes (values stay 0 = Sunday ... 6 = Saturday)
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function PoliciesForm({ initial, style }: { initial: Policies; style: BookingStyle }) {
  const router = useRouter();
  const [v, setV] = useState<Values>({
    downPaymentPercent: String(initial.downPaymentPercent),
    paymentInstructions: initial.paymentInstructions ?? "",
    workingDays: initial.workingDays,
    opensAt: initial.opensAt,
    closesAt: initial.closesAt,
    overtimePolicy: initial.overtimePolicy ?? "",
    reschedulePolicy: initial.reschedulePolicy ?? "",
    cancellationPolicy: initial.cancellationPolicy ?? "",
    otherPolicy: initial.otherPolicy ?? "",
    transportBaseFee: initial.transportBaseFee ? String(initial.transportBaseFee) : "",
    transportPerKm: initial.transportPerKm ? String(initial.transportPerKm) : "",
    overtimeAmount: money(initial.overtimeAmount),
    overtimeUnit: initial.overtimeUnit ?? "",
    maxPersons: String(initial.maxPersons),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  function set<K extends keyof Values>(k: K, val: Values[K]) {
    setV((x) => ({ ...x, [k]: val }));
    setErrors((e) => ({ ...e, [k]: "" }));
    setStatus(null);
  }

  function toggleDay(d: number) {
    set("workingDays", v.workingDays.includes(d) ? v.workingDays.filter((x) => x !== d) : [...v.workingDays, d]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatus(null);
    const { json } = await sendJson("PUT", "/api/business/policies", {
      ...v,
      downPaymentPercent: v.downPaymentPercent.trim() === "" ? "" : Number(v.downPaymentPercent),
      maxPersons: v.maxPersons.trim() === "" ? "" : Number(v.maxPersons),
    });
    setBusy(false);
    if (json?.ok) {
      setErrors({});
      setStatus({ kind: "ok", text: "Policies saved. Customers see them before they book." });
      router.refresh();
      return;
    }
    setErrors(json?.error?.fields ?? {});
    setStatus({ kind: "error", text: json?.error?.message ?? "Could not save. Please try again." });
  }

  const pct = Number(v.downPaymentPercent);
  // for the example under the transport fields
  const base = Number(v.transportBaseFee) || 0;
  const perKm = Number(v.transportPerKm) || 0;
  const err = (k: string) => (errors[k] ? `${k}-error` : undefined);

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <fieldset className="rounded-xl border border-[var(--rule)] bg-white p-5">
        <legend className="px-1 text-lg font-bold tracking-tight">Payment</legend>
        <div className="max-w-xs">
          <label htmlFor="downPaymentPercent" className="text-sm font-medium">
            Down payment before the job (%)
          </label>
          <input
            id="downPaymentPercent"
            inputMode="numeric"
            value={v.downPaymentPercent}
            onChange={(e) => set("downPaymentPercent", e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
            aria-invalid={errors.downPaymentPercent ? true : undefined}
            aria-describedby={["downPaymentPercent-hint", err("downPaymentPercent")].filter(Boolean).join(" ")}
            className={inputClass}
          />
          <p id="downPaymentPercent-hint" className="mt-1 text-sm">
            {pct > 0 ? `Customers pay ${pct}% after accepting your quotation, and the rest after the job.` : "0 means customers pay everything after the job."}
          </p>
          <FieldError id="downPaymentPercent-error" text={errors.downPaymentPercent} />
        </div>
        <div className="mt-4">
          <label htmlFor="paymentInstructions" className="text-sm font-medium">
            Where customers send payments {pct > 0 ? "" : "(optional)"}
          </label>
          <textarea
            id="paymentInstructions"
            rows={2}
            maxLength={300}
            value={v.paymentInstructions}
            onChange={(e) => set("paymentInstructions", e.target.value)}
            placeholder="e.g. GCash 0917 123 4567 (Juan D.), or BDO 0012 3456 7890"
            aria-invalid={errors.paymentInstructions ? true : undefined}
            aria-describedby={err("paymentInstructions")}
            className={inputClass}
          />
          <FieldError id="paymentInstructions-error" text={errors.paymentInstructions} />
        </div>
      </fieldset>

      <fieldset className="rounded-xl border border-[var(--rule)] bg-white p-5">
        <legend className="px-1 text-lg font-bold tracking-tight">Working days and hours</legend>
        <p className="text-sm">Customers can only ask for a date and time when you are open.</p>
        <div role="group" aria-labelledby="days-label" aria-describedby={err("workingDays")} className="mt-3">
          <p id="days-label" className="text-sm font-medium">
            Open on
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {DAY_ORDER.map((d) => {
              const on = v.workingDays.includes(d);
              return (
                <label
                  key={d}
                  className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)] ${
                    on ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--rule)] bg-white"
                  }`}
                >
                  <input type="checkbox" checked={on} onChange={() => toggleDay(d)} className="sr-only" />
                  {DAY_NAMES[d].slice(0, 3)}
                  <span className="sr-only">{DAY_NAMES[d].slice(3)}</span>
                </label>
              );
            })}
          </div>
          <FieldError id="workingDays-error" text={errors.workingDays} />
        </div>
        <div className="mt-4 grid max-w-md grid-cols-2 gap-4">
          <div>
            <label htmlFor="opensAt" className="text-sm font-medium">
              Opens at
            </label>
            <input id="opensAt" type="time" value={v.opensAt} onChange={(e) => set("opensAt", e.target.value)} aria-invalid={errors.opensAt ? true : undefined} aria-describedby={err("opensAt")} className={inputClass} />
            <FieldError id="opensAt-error" text={errors.opensAt} />
          </div>
          <div>
            <label htmlFor="closesAt" className="text-sm font-medium">
              Closes at
            </label>
            <input id="closesAt" type="time" value={v.closesAt} onChange={(e) => set("closesAt", e.target.value)} aria-invalid={errors.closesAt ? true : undefined} aria-describedby={err("closesAt")} className={inputClass} />
            <FieldError id="closesAt-error" text={errors.closesAt} />
          </div>
        </div>
      </fieldset>

      <fieldset className="rounded-xl border border-[var(--rule)] bg-white p-5">
        <legend className="px-1 text-lg font-bold tracking-tight">Transport and overtime</legend>
        <p className="text-sm">
          Transport fee = base fee + distance x rate per km. The distance is a straight line from your map pin to the customer&apos;s pin, so it&apos;s only an estimate. You confirm the fee in each quotation. Leave both blank to type the fee yourself.
        </p>
        <div className="mt-3 grid max-w-md grid-cols-2 gap-4">
          <div>
            <label htmlFor="transportBaseFee" className="text-sm font-medium">
              Base fee (₱)
            </label>
            <input id="transportBaseFee" inputMode="decimal" value={v.transportBaseFee} onChange={(e) => set("transportBaseFee", onlyMoney(e.target.value))} placeholder="0" aria-invalid={errors.transportBaseFee ? true : undefined} aria-describedby={err("transportBaseFee")} className={inputClass} />
            <FieldError id="transportBaseFee-error" text={errors.transportBaseFee} />
          </div>
          <div>
            <label htmlFor="transportPerKm" className="text-sm font-medium">
              Rate per km (₱)
            </label>
            <input id="transportPerKm" inputMode="decimal" value={v.transportPerKm} onChange={(e) => set("transportPerKm", onlyMoney(e.target.value))} placeholder="0" aria-invalid={errors.transportPerKm ? true : undefined} aria-describedby={err("transportPerKm")} className={inputClass} />
            <FieldError id="transportPerKm-error" text={errors.transportPerKm} />
          </div>
        </div>
        {base > 0 || perKm > 0 ? (
          <p className="mt-2 text-sm" aria-live="polite">
            Example: a customer 5 km away pays about {formatPeso(base + 5 * perKm)} for transport.
          </p>
        ) : null}

        <div className="mt-5 grid max-w-md gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="overtimeAmount" className="text-sm font-medium">
              Overtime charge (₱) <span className="font-normal">(optional)</span>
            </label>
            <input id="overtimeAmount" inputMode="decimal" value={v.overtimeAmount} onChange={(e) => set("overtimeAmount", onlyMoney(e.target.value))} aria-invalid={errors.overtimeAmount ? true : undefined} aria-describedby={err("overtimeAmount")} className={inputClass} />
            <FieldError id="overtimeAmount-error" text={errors.overtimeAmount} />
          </div>
          <fieldset aria-describedby={err("overtimeUnit")}>
            <legend className="text-sm font-medium">Charged</legend>
            <div className="mt-1 flex gap-2">
              {(
                [
                  ["hour", "Per hour"],
                  ["fixed", "One fixed amount"],
                ] as const
              ).map(([value, text]) => (
                <label
                  key={value}
                  className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-md border px-3 text-center text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)] ${
                    v.overtimeUnit === value ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--rule)] bg-white"
                  }`}
                >
                  <input type="radio" name="overtimeUnit" value={value} checked={v.overtimeUnit === value} onChange={() => set("overtimeUnit", value)} className="sr-only" />
                  {text}
                </label>
              ))}
            </div>
            <FieldError id="overtimeUnit-error" text={errors.overtimeUnit} />
          </fieldset>
        </div>

        {style === "menu" ? (
          <div className="mt-5 max-w-xs">
            <label htmlFor="maxPersons" className="text-sm font-medium">
              Most persons in one booking
            </label>
            <input id="maxPersons" inputMode="numeric" value={v.maxPersons} onChange={(e) => set("maxPersons", e.target.value.replace(/\D/g, "").slice(0, 2))} aria-invalid={errors.maxPersons ? true : undefined} aria-describedby={["maxPersons-hint", err("maxPersons")].filter(Boolean).join(" ")} className={inputClass} />
            <p id="maxPersons-hint" className="mt-1 text-sm">
              For group bookings, like a mother and daughter. 1 to 10.
            </p>
            <FieldError id="maxPersons-error" text={errors.maxPersons} />
          </div>
        ) : null}
      </fieldset>

      <fieldset className="rounded-xl border border-[var(--rule)] bg-white p-5">
        <legend className="px-1 text-lg font-bold tracking-tight">Your rules</legend>
        <p className="text-sm">Leave a box empty if it doesn&apos;t apply. Customers see these on your business page.</p>
        <div className="mt-3 space-y-4">
          {TEXTS.map((t) => (
            <div key={t.key}>
              <label htmlFor={t.key} className="text-sm font-medium">
                {t.label}
              </label>
              <textarea
                id={t.key}
                rows={2}
                maxLength={t.max}
                value={v[t.key] as string}
                onChange={(e) => set(t.key, e.target.value)}
                placeholder={t.hint}
                aria-invalid={errors[t.key] ? true : undefined}
                aria-describedby={err(t.key)}
                className={inputClass}
              />
              <FieldError id={`${t.key}-error`} text={errors[t.key]} />
            </div>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy} className={`${primaryButton} w-full sm:w-auto`}>
          {busy ? "Saving..." : "Save policies"}
        </button>
        {status ? (
          <p role={status.kind === "error" ? "alert" : "status"} className={`font-medium ${status.kind === "error" ? "text-[var(--danger)]" : "text-[var(--teal)]"}`}>
            {status.text}
          </p>
        ) : null}
      </div>
    </form>
  );
}