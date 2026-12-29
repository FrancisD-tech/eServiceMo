import { manilaToday } from "@/lib/bookings/status";
import type { Costs } from "@/lib/costs";
import { createClient } from "@/lib/supabase/server";
import { DELAY_REASONS } from "@/lib/workflow/reasons";

// Server-only: the numbers for the owner's Reports page.
// The database adds them up (migration 027), so nothing is cut off.

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// month: 1 to 12, or null for the whole year
export type Period = { year: number; month: number | null };

export type UnpaidRow = { id: string; refNo: number; name: string; customer: string; status: "balance_due" | "balance_review"; finishedOn: string | null; days: number | null; balance: number };
export type Count = { label: string; count: number };

export type Report = {
  firstYear: number;
  lastYear: number;
  income: number;
  incomeMonths: number[];
  finished: number;
  finishedNoCrew: number;
  jobMonths: number[];
  jobDays: number[];
  workers: { id: string; name: string; active: boolean; jobs: number; minutes: number }[];
  booked: Count[];
  delays: Count[];
  unpaid: UnpaidRow[];
  // finished jobs that still need a final bill
  noBill: number;
};

type Raw = {
  first_year: number;
  last_year: number;
  income: number;
  income_months: number[];
  finished: number;
  finished_no_crew: number;
  job_months: number[];
  job_days: number[];
  workers: { id: string; name: string; active: boolean; jobs: number; minutes: number }[];
  booked: { name: string; jobs: number }[];
  delays: { reason: string; count: number }[];
  unpaid: { id: string; ref_no: number; name: string; customer: string; status: UnpaidRow["status"]; finished_on: string | null; balance: number }[];
  no_bill: number;
};

// From the address: ?year=2026&month=12. Anything strange becomes this year.
export function readPeriod(year: unknown, month: unknown): Period {
  const y = Number(year);
  const m = Number(month);
  return {
    year: Number.isInteger(y) && y >= 2020 && y <= 2100 ? y : Number(manilaToday().slice(0, 4)),
    month: Number.isInteger(m) && m >= 1 && m <= 12 ? m : null,
  };
}

// "December 2026" or "2026"
export const periodName = (p: Period) => (p.month ? `${MONTHS[p.month - 1]} ${p.year}` : String(p.year));

const daysSince = (date: string) => Math.max(0, Math.round((Date.parse(manilaToday()) - Date.parse(date)) / 86_400_000));

export async function loadReport(p: Period): Promise<Report | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("business_report", { p_year: p.year, p_month: p.month });
  if (error || !data) {
    console.error("[reports]", error?.message ?? "no data", "(was migration 027 run?)");
    return null;
  }
  const r = data as Raw;
  // a reason that is not in our list counts as "Other"
  const known = (reason: string) => (DELAY_REASONS.includes(reason) ? reason : "Other");
  const delays = DELAY_REASONS.map((label) => ({ label, count: r.delays.filter((d) => known(d.reason) === label).reduce((t, d) => t + d.count, 0) }));
  return {
    firstYear: r.first_year,
    lastYear: r.last_year,
    income: r.income,
    incomeMonths: r.income_months,
    finished: r.finished,
    finishedNoCrew: r.finished_no_crew,
    jobMonths: r.job_months,
    jobDays: r.job_days,
    workers: r.workers,
    booked: r.booked.map((b) => ({ label: b.name, count: b.jobs })),
    delays: delays.filter((d) => d.count > 0).sort((a, b) => b.count - a.count),
    unpaid: r.unpaid.map((u) => ({ id: u.id, refNo: u.ref_no, name: u.name, customer: u.customer, status: u.status, finishedOn: u.finished_on, days: u.finished_on ? daysSince(u.finished_on) : null, balance: u.balance })),
    noBill: r.no_bill,
  };
}

export type IncomeRow = { paidAt: string; refNo: number; name: string; customer: string; kind: string; method: string; reference: string | null; amount: number };

// Every confirmed payment in the period, for the Excel file.
export async function loadIncomeRows(establishmentId: string, p: Period): Promise<IncomeRow[] | null> {
  const supabase = await createClient();
  const pad = (n: number) => String(n).padStart(2, "0");
  const from = `${p.year}-${pad(p.month ?? 1)}-01T00:00:00+08:00`;
  const to = !p.month || p.month === 12 ? `${p.year + 1}-01-01T00:00:00+08:00` : `${p.year}-${pad(p.month + 1)}-01T00:00:00+08:00`;
  type Row = { kind: string; amount: number | string; method: string; reference_no: string | null; reviewed_at: string; booking: { ref_no: number; service_name: string; customer_name: string } };
  const rows: Row[] = [];
  // Supabase gives at most 1000 rows each time
  for (let start = 0; ; start += 1000) {
    const { data, error } = await supabase
      .from("booking_payments")
      .select("id, kind, amount, method, reference_no, reviewed_at, booking:bookings!inner(ref_no, service_name, customer_name, establishment_id)")
      .eq("status", "approved")
      .eq("booking.establishment_id", establishmentId)
      .gte("reviewed_at", from)
      .lt("reviewed_at", to)
      .order("reviewed_at")
      .order("id")
      .range(start, start + 999);
    if (error) {
      console.error("[reports] income:", error.message);
      return null;
    }
    const page = (data ?? []) as unknown as Row[];
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows.map((r) => ({ paidAt: r.reviewed_at, refNo: r.booking.ref_no, name: r.booking.service_name, customer: r.booking.customer_name, kind: r.kind, method: r.method, reference: r.reference_no, amount: Number(r.amount) }));
}


// One finished job with a final bill. costs is null when none were entered.
export type ProfitRow = { id: string; refNo: number; name: string; customer: string; finishedOn: string; paid: boolean; bill: number; costs: number | null; parts: Costs | null };

export async function loadProfit(p: Period): Promise<ProfitRow[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("business_profit", { p_year: p.year, p_month: p.month });
  if (error || !data) {
    console.error("[reports] profit:", error?.message ?? "no data", "(was migration 028 run?)");
    return null;
  }
  type Row = { id: string; ref_no: number; name: string; customer: string; finished_on: string; paid: boolean; bill: number; costs: number | null; supplies: number; worker_pay: number; transport: number; others: number };
  return (data as Row[]).map((r) => ({
    id: r.id,
    refNo: r.ref_no,
    name: r.name,
    customer: r.customer,
    finishedOn: r.finished_on,
    paid: r.paid,
    bill: r.bill,
    costs: r.costs,
    parts: r.costs === null ? null : { supplies: r.supplies, workerPay: r.worker_pay, transport: r.transport, others: r.others },
  }));
}

// The costs of one job, for the owner's booking page. The database only gives them to the owner.
export async function loadCosts(bookingId: string): Promise<{ costs: Costs | null; error: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("booking_costs").select("supplies, worker_pay, transport, others").eq("booking_id", bookingId).maybeSingle();
  if (error) console.error("[costs]", error.message, "(was migration 028 run?)");
  return {
    error: !!error,
    costs: data ? { supplies: Number(data.supplies), workerPay: Number(data.worker_pay), transport: Number(data.transport), others: Number(data.others) } : null,
  };
}