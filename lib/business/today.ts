import { listBusinessBookings } from "@/lib/bookings/data";
import { formatDateLong, formatDateTime, formatTime12, manilaToday, type BookingStatus } from "@/lib/bookings/status";
import { crewProblems } from "@/lib/dss";
import { loadReport, type UnpaidRow } from "@/lib/reports";
import { loadStaff } from "@/lib/staff";
import { loadJobs, type JobRow } from "@/lib/workflow/jobs";

// Server-only: what the owner needs to see first in Overview.

export type DayJob = {
  id: string;
  name: string;
  customer: string;
  barangay: string;
  status: BookingStatus;
  at: string;
  // names of the crew
  crew: string[];
  // "Choose the crew", or what is wrong with the crew
  problem: string | null;
  // the date has passed but the job has not started
  late: boolean;
};

export type Todo = { id: string; status: BookingStatus; title: string; name: string; customer: string; detail: string };

export type OwnerDay = {
  today: DayJob[];
  next: DayJob[];
  todos: Todo[];
  // null = could not be loaded
  unpaid: UnpaidRow[] | null;
  received: number | null;
  error: boolean;
};

export async function loadOwnerDay(establishmentId: string): Promise<OwnerDay> {
  const date = manilaToday();
  const [{ jobs, error: jobsError }, { items, error: listError }, staff, report] = await Promise.all([
    loadJobs(establishmentId),
    listBusinessBookings(establishmentId),
    loadStaff(establishmentId),
    loadReport({ year: Number(date.slice(0, 4)), month: null }),
  ]);

  // crew notes only when the business has added its staff
  const hasStaff = staff.staff.some((s) => s.isActive);
  const dayJob = (j: JobRow): DayJob => {
    const planned = staff.jobs.find((x) => x.id === j.id);
    const crew = (planned?.staffIds ?? []).map((id) => staff.staff.find((s) => s.id === id)?.name).filter((n): n is string => !!n);
    let problem: string | null = null;
    if (hasStaff && !j.noCrew && planned && j.status === "scheduled") {
      problem = planned.staffIds.length ? crewProblems(planned, staff).join(". ") || null : "Choose the crew";
    }
    const day = manilaToday(new Date(j.at));
    return { id: j.id, name: j.name, customer: j.customer, barangay: j.barangay, status: j.status, at: j.at, crew, problem, late: j.status === "scheduled" && day < date };
  };

  const byDate = [...jobs].sort((a, b) => a.at.localeCompare(b.at));
  const scheduled = byDate.filter((j) => j.status === "scheduled");
  const isDue = (j: JobRow) => manilaToday(new Date(j.at)) <= date;
  const today = byDate.filter((j) => j.status === "on_the_way" || j.status === "in_progress" || (j.status === "scheduled" && isDue(j))).map(dayJob);
  const upcoming = scheduled.filter((j) => !isDue(j)).map(dayJob);

  // What waits for the owner. Receipts first, then requests (who asked first is answered first).
  const listed = (status: BookingStatus, title: string, detail?: string): Todo[] =>
    items
      .filter((b) => b.status === status)
      .map((b) => ({ id: b.id, status, title, name: b.serviceName, customer: b.otherParty, detail: detail ?? `Asked for ${formatDateLong(b.preferredDate)}, ${formatTime12(b.preferredTime)}` }));
  const job = (status: BookingStatus, title: string, detail: (j: JobRow) => string): Todo[] =>
    byDate
      // a date was offered: now it waits for the customer
      .filter((j) => j.status === status && !j.offerAt)
      .map((j) => ({ id: j.id, status, title, name: j.name, customer: j.customer, detail: detail(j) }));

  const todos = [
    ...listed("down_payment_review", "Check the down payment", "The customer sent a receipt"),
    ...listed("balance_review", "Check the balance payment", "The customer sent a receipt"),
    ...listed("requested", "Answer the request"),
    ...listed("survey_scheduled", "Visit, then send the quotation"),
    ...job("ready_to_schedule", "Set the date", (j) => `Asked for ${formatDateTime(j.at)}`),
    ...upcoming.filter((j) => j.problem).map((j) => ({ id: j.id, status: j.status, title: j.crew.length ? "Check the crew" : "Choose the crew", name: j.name, customer: j.customer, detail: j.crew.length ? (j.problem ?? "") : `Job on ${formatDateTime(j.at)}` })),
    ...job("paused", "Offer a date to continue", () => "The job is paused"),
    ...job("done", "Send the final bill", () => "The work is finished"),
  ];

  return {
    today,
    next: upcoming.slice(0, 4),
    todos,
    unpaid: report?.unpaid ?? null,
    received: report ? (report.incomeMonths[Number(date.slice(5, 7)) - 1] ?? 0) : null,
    error: jobsError || listError || staff.error || !report,
  };
}   