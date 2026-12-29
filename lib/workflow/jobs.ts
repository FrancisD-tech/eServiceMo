import { isBookingStatus, type BookingStatus } from "@/lib/bookings/status";
import { createClient } from "@/lib/supabase/server";
import { JOB_STATUSES } from "@/lib/workflow";

// Server-only loaders for the owner's Jobs page and the schedule check.

export type JobRow = {
  id: string;
  refNo: number;
  status: BookingStatus;
  name: string;
  customer: string;
  barangay: string;
  // the set date, or the one the customer asked for when none is set yet
  at: string;
  offerAt: string | null;
    // the owner said no staff is needed
  noCrew: boolean;
  balance: number;
};

type Row = {
  id: string;
  ref_no: number;
  status: string;
  service_name: string;
  customer_name: string;
  barangay: string;
  preferred_date: string;
  preferred_time: string;
  scheduled_at: string | null;
  offer_at: string | null;
  no_crew: boolean | null;
  quote_total: number | string | null;
  final_total: number | string | null;
};

export async function loadJobs(establishmentId: string): Promise<{ jobs: JobRow[]; error: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, ref_no, status, service_name, customer_name, barangay, preferred_date, preferred_time, scheduled_at, offer_at, no_crew, quote_total, final_total")
    .eq("establishment_id", establishmentId)
    .in("status", [...JOB_STATUSES, "completed"])
    .order("updated_at", { ascending: false })
    .limit(500);
  if (error) console.error("[jobs] list:", error.message, "(was migration 015 run?)");
  const rows = (data ?? []) as Row[];

  // confirmed payments, only for the jobs with a balance
  const due = rows.filter((r) => r.status === "balance_due" || r.status === "balance_review").map((r) => r.id);
  const paid = new Map<string, number>();
  let payError = false;
  if (due.length) {
    const res = await supabase.from("booking_payments").select("booking_id, amount").eq("status", "approved").in("booking_id", due);
    if (res.error) {
      payError = true;
      console.error("[jobs] payments:", res.error.message);
    }
    for (const p of (res.data ?? []) as { booking_id: string; amount: number | string }[]) paid.set(p.booking_id, (paid.get(p.booking_id) ?? 0) + Number(p.amount));
  }

  return {
    error: !!error || payError,
    jobs: rows.map((r) => ({
      id: r.id,
      refNo: r.ref_no,
      status: isBookingStatus(r.status) ? r.status : "ready_to_schedule",
      name: r.service_name,
      customer: r.customer_name,
      barangay: r.barangay,
      at: r.scheduled_at ?? new Date(`${r.preferred_date}T${r.preferred_time.slice(0, 5)}:00+08:00`).toISOString(),
      offerAt: r.offer_at,
      noCrew: r.no_crew ?? false,
      balance: due.includes(r.id) ? Math.round((Number(r.final_total ?? 0) - (paid.get(r.id) ?? 0)) * 100) / 100 : 0,
    })),
  };
}

// Other jobs with a date, to warn about the same time.
export async function loadScheduledTimes(establishmentId: string, exceptBookingId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, ref_no, service_name, scheduled_at, quote_duration_minutes")
    .eq("establishment_id", establishmentId)
    .in("status", ["scheduled", "on_the_way", "in_progress"])
    .limit(500);
  if (error) console.error("[jobs] times:", error.message, "(was migration 015 run?)");
  return ((data ?? []) as { id: string; ref_no: number; service_name: string; scheduled_at: string | null; quote_duration_minutes: number | null }[]).flatMap((r) =>
    r.scheduled_at && r.id !== exceptBookingId ? [{ refNo: r.ref_no, name: r.service_name, at: r.scheduled_at, minutes: r.quote_duration_minutes ?? 60 }] : []
  );
}