import Form from "next/form";
import Link from "next/link";
import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { StatusBadge } from "@/components/bookings/booking-parts";
import { PrintButton } from "@/components/business/print-button";
import { ProfitReport } from "@/components/business/profit-report";
import { BarList, MonthChart } from "@/components/business/report-charts";
import { CustomerShell } from "@/components/customer/customer-shell";
import { secondaryButton } from "@/components/ui";
import { formatDate, formatRef, manilaToday } from "@/lib/bookings/status";
import { formatDuration, formatPeso } from "@/lib/business/format";
import { loadBusinessHome } from "@/lib/business/home";
import { requireOwner } from "@/lib/business/session";
import { BUSINESS_NAV } from "@/lib/nav";
import { DAYS, MONTHS, loadProfit, loadReport, periodName, readPeriod } from "@/lib/reports";

export const metadata = { title: "Reports | eServiceMo" };

type Search = Promise<Record<string, string | string[] | undefined>>;

const shortPeso = (n: number) => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(n);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const linkClass = "font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";
const selectClass = "mt-1 block min-h-11 rounded-md border border-[var(--rule)] bg-white px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";

function Section({ id, title, note, download, children }: { id: string; title: string; note: string; download?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-h`} className="rounded-xl border border-[var(--rule)] bg-white p-5 print:break-inside-avoid sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <h2 id={`${id}-h`} className="text-xl font-bold tracking-tight">
          {title}
        </h2>
        {download ? (
          <a href={download.href} className={`inline-flex min-h-11 items-center text-sm print:hidden ${linkClass}`}>
            {download.label}
          </a>
        ) : null}
      </div>
      <p className="text-sm">{note}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[var(--rule)] bg-white p-4">
      <dt className="text-sm">{label}</dt>
      <dd className="mt-1 text-2xl font-bold tracking-tight">{value}</dd>
    </div>
  );
}

async function Reports({ searchParams }: { searchParams: Search }) {
  const user = await requireOwner();
  const q = await searchParams;
  const period = readPeriod(q.year, q.month);
    const [r, profit, home] = await Promise.all([loadReport(period), loadProfit(period), loadBusinessHome(user.establishmentId)]);
  const name = periodName(period);
  const during = `in ${name}`;
  const shell = { name: user.fullName, email: user.email, barangay: null, navItems: [...BUSINESS_NAV], profileHref: "/dashboard#details", profileLabel: "Business details" };

  if (!r) {
    return (
      <CustomerShell {...shell}>
        <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
        <p role="alert" className="mt-4 font-medium text-[var(--danger)]">
          The reports could not be loaded. Refresh to try again.
        </p>
      </CustomerShell>
    );
  }

  const first = Math.min(r.firstYear, period.year);
  const years = Array.from({ length: Math.max(r.lastYear, period.year) - first + 1 }, (_, i) => first + i).reverse();
  const unpaidTotal = r.unpaid.reduce((t, u) => t + u.balance, 0);
  const jobsInPeriod = r.jobDays.reduce((t, n) => t + n, 0);
  const incomeFile = `/api/business/reports?file=income&year=${period.year}${period.month ? `&month=${period.month}` : ""}`;

  return (
    <CustomerShell {...shell}>
      {/* only on paper */}
      <p className="hidden print:block">
        {home?.establishment.name}. Printed on {formatDate(new Date().toISOString())}.
      </p>
      <h1 className="text-3xl font-bold tracking-tight">
        Reports<span className="hidden print:inline">: {name}</span>
      </h1>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4 print:hidden">
        <Form key={name} action="/business/reports" className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="report-month" className="text-sm font-medium">
              Month
            </label>
            <select id="report-month" name="month" defaultValue={period.month ?? ""} className={selectClass}>
              <option value="">Whole year</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="report-year" className="text-sm font-medium">
              Year
            </label>
            <select id="report-year" name="year" defaultValue={period.year} className={selectClass}>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className={secondaryButton}>
            Show
          </button>
        </Form>
        <PrintButton />
      </div>

      <dl className="mt-6 grid gap-3 sm:grid-cols-3">
        <Total label={`Money received ${during}`} value={formatPeso(r.income)} />
        <Total label={`Jobs finished ${during}`} value={String(r.finished)} />
        <Total label="Unpaid balances today" value={formatPeso(unpaidTotal)} />
      </dl>

      <div className="mt-5 space-y-5">
        <Section id="unpaid" title="Unpaid balances" note={`As of ${formatDate(`${manilaToday()}T12:00:00+08:00`)}. The longest waiting is first.`} download={r.unpaid.length ? { href: "/api/business/reports?file=unpaid", label: "Download for Excel" } : undefined}>
          {r.unpaid.length ? (
            <ul className="divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
              {r.unpaid.map((u) => (
                <li key={u.id}>
                  <Link href={`/business/bookings/${u.id}`} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3 hover:bg-[var(--glass)] focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
                    <span className="min-w-0">
                      <span className="block font-semibold [overflow-wrap:anywhere]">{u.customer}</span>
                      <span className="block text-sm [overflow-wrap:anywhere]">
                        {formatRef(u.refNo)}, {u.name}
                      </span>
                      {u.finishedOn ? (
                        <span className="block text-sm">
                          Work finished {formatDate(`${u.finishedOn}T12:00:00+08:00`)}
                          {u.days ? `, ${plural(u.days, "day", "days")} ago` : ", today"}
                        </span>
                      ) : null}
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <span className="font-semibold tabular-nums">{formatPeso(u.balance)}</span>
                      <StatusBadge status={u.status} side="business" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nobody owes you a balance.</p>
          )}
          {r.noBill ? (
            <p className="mt-3 text-sm">
              {plural(r.noBill, "finished job still needs", "finished jobs still need")} a final bill, so {r.noBill === 1 ? "it is" : "they are"} not counted here.{" "}
              <Link href="/business/jobs#bill-h" className={`print:hidden ${linkClass}`}>
                Open Jobs
              </Link>
            </p>
          ) : null}
        </Section>

        <Section id="income" title={`Money received in ${period.year}`} note="Down payments and balances, counted in the month you confirmed them." download={r.income ? { href: incomeFile, label: `Download ${name} for Excel` } : undefined}>
          <MonthChart values={r.incomeMonths} selected={period.month} format={formatPeso} short={shortPeso} heading="Received" />
          {r.incomeMonths.every((n) => n === 0) ? <p>No confirmed payments in {period.year}.</p> : null}
        </Section>

        <Section
          id="profit"
          title="Profit per job"
          note={`Final bill minus your costs, for jobs finished ${during}. Rent, electricity and other monthly expenses are not included.`}
          download={profit?.length ? { href: incomeFile.replace("file=income", "file=profit"), label: `Download ${name} for Excel` } : undefined}
        >
          {profit ? (
            <ProfitReport rows={profit} during={during} />
          ) : (
            <p role="alert" className="font-medium text-[var(--danger)]">
              The profit could not be loaded. Refresh to try again.
            </p>
          )}
        </Section>

        <Section id="workers" title="Jobs per worker" note={`Jobs finished ${during}. The hours are the ones planned in the quotation.`}>
          {r.workers.length ? (
            <table className="w-full max-w-xl">
              <thead>
                <tr className="border-b border-[var(--rule)] text-left text-sm">
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Worker
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">
                    Jobs
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Planned hours
                  </th>
                </tr>
              </thead>
              <tbody>
                {r.workers.map((w) => (
                  <tr key={w.id} className="border-b border-[var(--rule)]">
                    <th scope="row" className="py-2 pr-3 text-left font-normal [overflow-wrap:anywhere]">
                      {w.name}
                      {w.active ? "" : " (no longer on your staff)"}
                    </th>
                    <td className="py-2 pr-3 text-right font-semibold tabular-nums">{w.jobs}</td>
                    <td className="py-2 text-right tabular-nums">{w.minutes ? formatDuration(w.minutes) : "0"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>
              <Link href="/business/staff" className={linkClass}>
                Add your staff
              </Link>{" "}
              and choose a crew for each job to see this.
            </p>
          )}
          {r.workers.length && r.finishedNoCrew ? <p className="mt-3 text-sm">{plural(r.finishedNoCrew, "finished job had", "finished jobs had")} no worker chosen.</p> : null}
        </Section>

        <Section id="busy" title="Busy months and days" note="Confirmed jobs, counted on the day of the job. Upcoming jobs are included.">
          {r.jobMonths.some((n) => n > 0) ? (
            <>
              <h3 className="font-semibold">Jobs per month in {period.year}</h3>
              <MonthChart values={r.jobMonths} selected={period.month} format={(n) => plural(n, "job", "jobs")} short={String} heading="Jobs" />
            </>
          ) : (
            <p>No confirmed jobs in {period.year}.</p>
          )}
          {jobsInPeriod ? (
            <>
              <h3 className="mb-3 mt-5 font-semibold">Jobs per day of the week {during}</h3>
              <BarList items={DAYS.map((label, i) => ({ label, count: r.jobDays[i] }))} />
            </>
          ) : null}
        </Section>

        <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
          <Section id="booked" title="Most booked" note={`How many confirmed jobs ${during} had each one.`}>
            {r.booked.length ? <BarList items={r.booked} /> : <p>No confirmed jobs {during}.</p>}
          </Section>
          <Section id="delays" title="Why jobs were late or moved" note={`Reasons you gave ${during} for delays, new dates and pauses.`}>
            {r.delays.length ? <BarList items={r.delays} /> : <p>No delays {during}.</p>}
          </Section>
        </div>
      </div>
    </CustomerShell>
  );
}

export default function ReportsPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Reports searchParams={searchParams} />
    </Suspense>
  );
}