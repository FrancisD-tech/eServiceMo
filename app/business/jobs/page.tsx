import Link from "next/link";
import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { StatusBadge } from "@/components/bookings/booking-parts";
import { CustomerShell } from "@/components/customer/customer-shell";
import { formatDateTime, formatRef, manilaToday, type BookingStatus } from "@/lib/bookings/status";
import { formatPeso } from "@/lib/business/format";
import { requireOwner } from "@/lib/business/session";
import { BUSINESS_NAV } from "@/lib/nav";
import { crewProblems } from "@/lib/dss";
import { loadStaff } from "@/lib/staff";
import { loadJobs, type JobRow } from "@/lib/workflow/jobs";

export const metadata = { title: "Jobs | eServiceMo" };

// notes = what is missing or wrong with a job's crew
function Group({ id, title, jobs, hint, notes }: { id: string; title: string; jobs: JobRow[]; hint?: string; notes?: Map<string, string> }) {
  if (!jobs.length) return null;
  return (
    <section aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="text-xl font-bold tracking-tight">
        {title} <span className="ml-1 rounded-full bg-[var(--carbon)] px-2.5 py-0.5 text-base">{jobs.length}</span>
      </h2>
      {hint ? <p className="text-sm">{hint}</p> : null}
      <ul className="mt-3 divide-y divide-[var(--rule)] rounded-xl border border-[var(--rule)] bg-white">
        {jobs.map((j) => (
          <li key={j.id}>
            <Link href={`/business/bookings/${j.id}`} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 p-4 hover:bg-[var(--glass)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--teal)]">
              <span className="min-w-0">
                <span className="block font-semibold [overflow-wrap:anywhere]">{j.name}</span>
                <span className="block text-sm [overflow-wrap:anywhere]">
                  {formatRef(j.refNo)}, {j.customer}, Brgy. {j.barangay}
                </span>
                <span className="block text-sm">
                  {j.status === "ready_to_schedule" ? "Asked for " : ""}
                  {formatDateTime(j.at)}
                  {j.offerAt ? `. Waiting for the customer to accept ${formatDateTime(j.offerAt)}` : ""}
                </span>
                {notes?.get(j.id) ? <span className="block text-sm font-medium text-[var(--danger)] [overflow-wrap:anywhere]">{notes.get(j.id)}</span> : null}
              </span>
              <span className="flex flex-col items-end gap-1">
                <StatusBadge status={j.status} side="business" />
                {j.balance > 0 ? <span className="font-semibold tabular-nums">{formatPeso(j.balance)}</span> : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

async function Jobs() {
  const user = await requireOwner();
  const [{ jobs, error }, staffData] = await Promise.all([loadJobs(user.establishmentId), loadStaff(user.establishmentId)]);
  // only when the business has added its staff
  const crewNotes = new Map<string, string>();
  if (staffData.staff.some((s) => s.isActive)) {
    for (const j of staffData.jobs.filter((x) => x.status === "scheduled")) {
      if (jobs.some((x) => x.id === j.id && x.noCrew)) continue;
      if (!j.staffIds.length) crewNotes.set(j.id, "Choose the crew");
      else if (crewProblems(j, staffData).length) crewNotes.set(j.id, crewProblems(j, staffData).join(". "));
    }
  }
  const today = manilaToday();
  const byDate = [...jobs].sort((a, b) => a.at.localeCompare(b.at));
  const is = (...s: BookingStatus[]) => byDate.filter((j) => s.includes(j.status));
  const scheduled = is("scheduled");
  const due = (j: JobRow) => manilaToday(new Date(j.at)) <= today;
  const collect = is("balance_due", "balance_review");
  const unpaid = collect.reduce((t, j) => t + j.balance, 0);
  const finished = jobs.filter((j) => j.status === "completed").slice(0, 20);

  return (
    <CustomerShell name={user.fullName} email={user.email} barangay={null} navItems={[...BUSINESS_NAV]} profileHref="/dashboard#details" profileLabel="Business details">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Jobs</h1>
          <p className="mt-1 max-w-2xl">Confirmed bookings, from setting the date until they are fully paid.</p>
        </div>
        {collect.length ? (
          <p className="text-right">
            <span className="block text-sm">Unpaid balance</span>
            <span className="text-2xl font-bold tabular-nums">{formatPeso(unpaid)}</span>
          </p>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="mt-4 font-medium text-[var(--danger)]">
          Some jobs or payments could not be loaded. Refresh to try again.
        </p>
      ) : null}
      {!error && jobs.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">No jobs yet. A booking appears here once the customer accepts your quotation and any down payment is confirmed.</p>
      ) : (
        <div className="mt-6 space-y-10">
          <Group id="today" title="Today" jobs={[...is("on_the_way", "in_progress"), ...scheduled.filter(due)]} notes={crewNotes} />
          <Group id="set" title="Needs a date" jobs={is("ready_to_schedule")} />
          <Group id="next" title="Upcoming" jobs={scheduled.filter((j) => !due(j))} notes={crewNotes} />
          <Group id="paused" title="Paused" jobs={is("paused")} hint="Offer a date to continue." />
          <Group id="bill" title="Needs a final bill" jobs={is("done")} />
          <Group id="collect" title="Waiting for payment" jobs={collect} />
          <Group id="finished" title="Completed" jobs={finished} hint="The latest 20." />
        </div>
      )}
    </CustomerShell>
  );
}

export default function JobsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Jobs />
    </Suspense>
  );
}