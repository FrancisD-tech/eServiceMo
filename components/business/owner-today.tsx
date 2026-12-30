import Link from "next/link";
import { StatusBadge } from "@/components/bookings/booking-parts";
import { formatDateTime, manilaToday } from "@/lib/bookings/status";
import { formatPeso } from "@/lib/business/format";
import type { DayJob, OwnerDay, Todo } from "@/lib/business/today";
import { MONTHS } from "@/lib/reports";

// The first things in the owner's Overview: today's jobs, what to do, money and the next jobs.

const focus = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--teal)]";
const textLink = "inline-flex min-h-11 items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]";
export const heading = "text-2xl font-extrabold tracking-tight";
export const sheet = "rounded bg-white";

const timeOf = (iso: string) => new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" }).format(new Date(iso)).toUpperCase();
const shortDate = (iso: string) => new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" }).format(new Date(iso));
const dayName = (d: Date) => new Intl.DateTimeFormat("en-PH", { weekday: "long", month: "long", day: "numeric", timeZone: "Asia/Manila" }).format(d);

const SHOWN = 4;

// The paper in the dark area: the jobs of the day, by time.
export function TodayPaper({ day, now }: { day: OwnerDay; now: Date }) {
  const more = day.today.length - SHOWN;
  const late = day.today.filter((j) => j.late).length;
  const count = day.today.length - late;
  const next = day.next[0];
  return (
    <div className="top-paper relative mb-3 mr-4 text-[var(--ink)]">
      <div aria-hidden="true" className="absolute inset-0 translate-x-4 translate-y-3 rotate-[1.5deg] rounded bg-[var(--pink)]" />
      <div aria-hidden="true" className="absolute inset-0 translate-x-2 translate-y-1.5 rotate-[0.75deg] rounded bg-[var(--carbon)]" />
      <section aria-labelledby="today-h" className="relative overflow-hidden rounded bg-white">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b-2 border-[var(--ink)] px-5 py-3.5">
          <h2 id="today-h" className="text-lg font-bold tracking-tight">
            {count === 0 ? "No jobs today" : count === 1 ? "1 job today" : `${count} jobs today`}
            {late ? <span className="text-[var(--danger)]">, {late} late</span> : null}
          </h2>
          <p className="text-sm">{dayName(now)}</p>
        </div>
        {day.today.length ? (
          <ul className="divide-y-2 divide-dashed divide-[var(--rule)]">
            {day.today.slice(0, SHOWN).map((j) => (
              <JobLine key={j.id} j={j} />
            ))}
          </ul>
        ) : (
          <p className="px-5 py-5">{next ? `The next one is on ${formatDateTime(next.at)}: ${next.name}, for ${next.customer}.` : "Jobs show here on their day, with the time, the place and the crew."}</p>
        )}
        {more > 0 ? (
          <p className="border-t-2 border-dashed border-[var(--rule)] px-5 py-1">
            <Link href="/business/jobs" className={textLink}>
              {more} more in Jobs
            </Link>
          </p>
        ) : null}
      </section>
    </div>
  );
}

function JobLine({ j }: { j: DayJob }) {
  return (
    <li>
      <Link href={`/business/bookings/${j.id}`} className={`grid grid-cols-[5.25rem_minmax(0,1fr)] gap-x-3 px-5 py-3.5 transition-colors hover:bg-[var(--glass)] ${focus}`}>
        <span className="tabular-nums">
          <span className="block font-extrabold tracking-tight">{timeOf(j.at)}</span>
          {j.late ? <span className="block text-sm font-medium text-[var(--danger)]">{shortDate(j.at)}</span> : null}
        </span>
        <span className="min-w-0">
          <span className="block font-semibold [overflow-wrap:anywhere]">{j.name}</span>
          <span className="block text-sm [overflow-wrap:anywhere]">
            {j.customer}, Brgy. {j.barangay}
          </span>
          {j.crew.length ? <span className="block text-sm [overflow-wrap:anywhere]">Crew: {j.crew.join(", ")}</span> : null}
          {j.problem ? <span className="block text-sm font-medium text-[var(--danger)] [overflow-wrap:anywhere]">{j.problem}</span> : null}
          <span className="mt-1.5 block">
            {j.late ? <span className="text-sm font-medium text-[var(--danger)]">Not started yet. Start it or change the date.</span> : <StatusBadge status={j.status} side="business" />}
          </span>
        </span>
      </Link>
    </li>
  );
}

const TODOS = 6;

export function NeedsYou({ todos }: { todos: Todo[] }) {
  return (
    <section aria-labelledby="todo-h">
      <h2 id="todo-h" className={heading}>
        Needs you {todos.length ? <span className="ml-1 rounded-full bg-[var(--carbon)] px-3 py-0.5 text-lg tabular-nums">{todos.length}</span> : null}
      </h2>
      {todos.length === 0 ? (
        <p className={`mt-4 p-5 ${sheet}`}>Nothing to do right now. New requests show here, and you get a notification.</p>
      ) : (
        <>
          <ul className={`mt-4 divide-y-2 divide-dashed divide-[var(--rule)] overflow-hidden ${sheet}`}>
            {todos.slice(0, TODOS).map((t) => (
              <li key={t.id}>
                <Link href={`/business/bookings/${t.id}`} className={`group flex items-center gap-4 border-l-8 border-[var(--carbon)] py-4 pl-4 pr-5 transition-colors hover:bg-[var(--glass)] ${focus}`}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold tracking-tight">{t.title}</span>
                    <span className="block [overflow-wrap:anywhere]">
                      {t.name}, {t.customer}
                    </span>
                    <span className="block text-sm [overflow-wrap:anywhere]">{t.detail}</span>
                  </span>
                  <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 5l5 5-5 5" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
          {todos.length > TODOS ? (
            <Link href="/business/bookings" className={`mt-2 ${textLink}`}>
              {todos.length - TODOS} more in Bookings
            </Link>
          ) : null}
        </>
      )}
    </section>
  );
}

// Unpaid balances (oldest first) and what came in this month. The same numbers as in Reports.
export function MoneyBox({ day }: { day: OwnerDay }) {
  const unpaid = day.unpaid ?? [];
  const total = unpaid.reduce((t, u) => t + u.balance, 0);
  const oldest = [...unpaid].sort((a, b) => (b.days ?? 0) - (a.days ?? 0)).slice(0, 3);
  const month = MONTHS[Number(manilaToday().slice(5, 7)) - 1];
  return (
    <section aria-labelledby="money-h">
      <h2 id="money-h" className={heading}>
        Money
      </h2>
      <div className={`mt-4 p-5 ${sheet}`}>
        <p>To collect</p>
        <p className="text-3xl font-extrabold tracking-tight tabular-nums [overflow-wrap:anywhere]">{day.unpaid ? formatPeso(total) : "Not loaded"}</p>
        {oldest.length ? (
          <ul className="mt-3 divide-y divide-[var(--rule)] border-t border-[var(--rule)]">
            {oldest.map((u) => (
              <li key={u.id}>
                <Link href={`/business/bookings/${u.id}`} className={`flex min-h-11 justify-between gap-4 py-2.5 hover:underline ${focus}`}>
                  <span className="min-w-0">
                    <span className="block font-medium [overflow-wrap:anywhere]">{u.customer}</span>
                    <span className="block text-sm">{u.status === "balance_review" ? "Receipt to check" : u.days ? `${u.days} ${u.days === 1 ? "day" : "days"} since the job` : "Finished today"}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatPeso(u.balance)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : day.unpaid ? (
          <p className="text-sm">No unpaid balances.</p>
        ) : null}
        <div className="mt-3 border-t-2 border-dashed border-[var(--rule)] pt-3">
          <p className="flex flex-wrap justify-between gap-x-4">
            <span>Received in {month}</span>
            <span className="font-bold tabular-nums">{day.received === null ? "Not loaded" : formatPeso(day.received)}</span>
          </p>
          <Link href="/business/reports" className={textLink}>
            Open reports
          </Link>
        </div>
      </div>
    </section>
  );
}

export function NextJobs({ jobs }: { jobs: DayJob[] }) {
  if (!jobs.length) return null;
  return (
    <section aria-labelledby="next-h">
      <h2 id="next-h" className={heading}>
        Next jobs
      </h2>
      <ul className={`mt-4 divide-y divide-[var(--rule)] px-5 ${sheet}`}>
        {jobs.map((j) => (
          <li key={j.id}>
            <Link href={`/business/bookings/${j.id}`} className={`block py-3 hover:underline ${focus}`}>
              <span className="block font-medium [overflow-wrap:anywhere]">{j.name}</span>
              <span className="block text-sm [overflow-wrap:anywhere]">
                {formatDateTime(j.at)}, {j.customer}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}