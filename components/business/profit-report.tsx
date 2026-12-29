import Link from "next/link";
import { formatRef } from "@/lib/bookings/status";
import { formatPeso } from "@/lib/business/format";
import { addMoney } from "@/lib/costs";
import type { ProfitRow } from "@/lib/reports";

const SHOWN = 10;

// "₱6,200.00", or "Loss ₱400.00" in red
function Profit({ amount }: { amount: number }) {
  return amount < 0 ? <span className="text-[var(--danger)]">Loss {formatPeso(-amount)}</span> : <>{formatPeso(amount)}</>;
}

function Jobs({ rows }: { rows: ProfitRow[] }) {
  return (
    <ul className="divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
      {rows.map((r) => (
        <li key={r.id}>
          <Link
            href={`/business/bookings/${r.id}#costs-h`}
            className="grid gap-x-4 gap-y-1 py-3 hover:bg-[var(--glass)] focus-visible:outline-2 focus-visible:outline-[var(--teal)] sm:grid-cols-[minmax(0,1fr)_auto] print:break-inside-avoid print:grid-cols-[minmax(0,1fr)_auto]"
          >
            <span className="min-w-0">
              <span className="block font-semibold [overflow-wrap:anywhere]">{r.name}</span>
              <span className="block text-sm [overflow-wrap:anywhere]">
                {formatRef(r.refNo)}, {r.customer}
                {r.paid ? "" : ". Not fully paid"}
              </span>
            </span>
            <span className="tabular-nums sm:text-right print:text-right">
              <span className="block font-semibold">{r.costs === null ? "No costs entered" : <Profit amount={addMoney([r.bill, -r.costs])} />}</span>
              <span className="block text-sm">
                Bill {formatPeso(r.bill)}
                {r.costs === null ? "" : `, costs ${formatPeso(r.costs)}`}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ProfitReport({ rows, during }: { rows: ProfitRow[]; during: string }) {
  if (!rows.length) return <p>No finished jobs with a final bill {during}.</p>;
  const counted = rows.filter((r) => r.costs !== null);
  const bills = addMoney(counted.map((r) => r.bill));
  const costs = addMoney(counted.map((r) => r.costs ?? 0));
  const missing = rows.length - counted.length;
  return (
    <>
      {counted.length ? (
        <dl className="mb-4 grid gap-3 sm:grid-cols-3">
          {[
            ["Bills", formatPeso(bills)],
            ["Costs", formatPeso(costs)],
            ["Profit", <Profit key="p" amount={addMoney([bills, -costs])} />],
          ].map(([label, value]) => (
            <div key={String(label)}>
              <dt className="text-sm">{label}</dt>
              <dd className="text-xl font-bold tracking-tight">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {missing ? (
        <p className="mb-4 text-sm">
          {missing === 1 ? "1 job has" : `${missing} jobs have`} no costs yet, so {missing === 1 ? "it is" : "they are"} not in the totals. Open a job to add its costs.
        </p>
      ) : null}
      <Jobs rows={rows.slice(0, SHOWN)} />
      {rows.length > SHOWN ? (
        <>
          <details className="mt-2 print:hidden">
            <summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]">
              Show {rows.length - SHOWN} more
            </summary>
            <Jobs rows={rows.slice(SHOWN)} />
          </details>
          {/* paper shows them all */}
          <div className="hidden print:block">
            <Jobs rows={rows.slice(SHOWN)} />
          </div>
        </>
      ) : null}
    </>
  );
}