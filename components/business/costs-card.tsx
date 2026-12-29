"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldError, inputClass, secondaryButton, sendJson } from "@/components/ui";
import { formatPeso } from "@/lib/business/format";
import { COST_BOXES, addMoney, readCost, type CostKey, type Costs } from "@/lib/costs";

type Boxes = Record<CostKey, string>;

// "Costs of this job": the owner's private notes. The customer never sees this.
export function CostsCard({ bookingId, costs, bill, paid }: { bookingId: string; costs: Costs | null; bill: number | null; paid: boolean }) {
  const router = useRouter();
  const [v, setV] = useState<Boxes>(() => {
    // 0 stays empty, unless every box is 0
    const none = !costs || COST_BOXES.every((b) => costs[b.key] === 0);
    const start = (k: CostKey) => (!costs || (costs[k] === 0 && !none) ? "" : String(costs[k]));
    return { supplies: start("supplies"), workerPay: start("workerPay"), transport: start("transport"), others: start("others") };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);

  const numbers = COST_BOXES.map((b) => readCost(v[b.key]));
  const entered = numbers.some((n) => typeof n === "number");
  const bad = numbers.includes("bad");
  const total = addMoney(numbers.map((n) => (typeof n === "number" ? n : 0)));
  const profit = bill === null ? null : addMoney([bill, -total]);
  const row = "flex justify-between gap-4";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    setMessage("");
    setFailed("");
    const { json } = await sendJson("POST", `/api/business/bookings/${bookingId}/costs`, v);
    setBusy(false);
    if (json?.ok) {
      setMessage(entered ? "Saved." : "Costs removed.");
      router.refresh();
      return;
    }
    const fields = json?.error?.fields ?? {};
    setErrors(fields);
    if (!Object.keys(fields).length) setFailed(json?.error?.message ?? "Could not save. Please try again.");
  }

  return (
    <section aria-labelledby="costs-h" className="rounded-xl border border-[var(--rule)] bg-white p-5">
      <h2 id="costs-h" className="text-lg font-bold tracking-tight">
        Costs of this job
      </h2>
      <p className="text-sm">Optional. Only you see this. It doesn&apos;t change the customer&apos;s bill.</p>
      <form onSubmit={save} noValidate className="mt-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {COST_BOXES.map((b) => (
            <div key={b.key}>
              <label htmlFor={`cost-${b.key}`} className="text-sm font-medium">
                {b.label} ({"\u20B1"})
              </label>
              <input
                id={`cost-${b.key}`}
                inputMode="decimal"
                autoComplete="off"
                maxLength={14}
                value={v[b.key]}
                onChange={(e) => {
                  setV({ ...v, [b.key]: e.target.value });
                  setErrors({ ...errors, [b.key]: "" });
                  setMessage("");
                }}
                aria-invalid={errors[b.key] ? true : undefined}
                aria-describedby={errors[b.key] ? `cost-${b.key}-error` : undefined}
                className={`${inputClass} text-right tabular-nums`}
              />
              <FieldError id={`cost-${b.key}-error`} text={errors[b.key]} />
            </div>
          ))}
        </div>
        {entered && !bad ? (
          <dl className="mt-4 space-y-1.5 border-t border-[var(--rule)] pt-4">
            {bill !== null ? (
              <div className={row}>
                <dt>Final bill{paid ? "" : " (not fully paid)"}</dt>
                <dd className="tabular-nums">{formatPeso(bill)}</dd>
              </div>
            ) : null}
            <div className={row}>
              <dt>Total costs</dt>
              <dd className="tabular-nums">{formatPeso(total)}</dd>
            </div>
            {profit !== null ? (
              <div className={`${row} text-lg font-bold ${profit < 0 ? "text-[var(--danger)]" : ""}`}>
                <dt>{profit < 0 ? "Loss" : "Profit"}</dt>
                <dd className="tabular-nums">{formatPeso(Math.abs(profit))}</dd>
              </div>
            ) : (
              <p className="text-sm">You will see the profit here after you send the final bill.</p>
            )}
          </dl>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className={secondaryButton}>
            {busy ? "Saving..." : "Save costs"}
          </button>
          <p role="status" className="font-medium text-[var(--teal)]">
            {message}
          </p>
        </div>
        {failed ? (
          <p role="alert" className="mt-3 font-medium text-[var(--danger)]">
            {failed}
          </p>
        ) : null}
      </form>
    </section>
  );
}