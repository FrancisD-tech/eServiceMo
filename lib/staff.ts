import type { CrewJob, StaffData } from "@/lib/dss";
import { DEFAULT_POLICIES, hhmm } from "@/lib/bookings/policies";
import { manilaToday } from "@/lib/bookings/status";
import { createClient } from "@/lib/supabase/server";

// Server-only: the staff, their leave and their jobs, for the decision support.

type StaffRow = { id: string; name: string; skills: string[]; best_at: string | null; working_days: number[] | null; starts_at: string | null; ends_at: string | null; is_active: boolean };
type LeaveRow = { id: string; staff_id: string; starts_on: string; ends_on: string; reason: string | null };
type JobRow = { booking_id: string; ref_no: number; service_name: string; status: string; scheduled_at: string; minutes: number; latitude: number | null; longitude: number | null; staff_ids: string[] };

export async function loadStaff(establishmentId: string): Promise<StaffData & { error: boolean }> {
  const supabase = await createClient();
  const [staffRes, leaveRes, jobsRes, policyRes, estRes] = await Promise.all([
    supabase.from("staff_members").select("id, name, skills, best_at, working_days, starts_at, ends_at, is_active").eq("establishment_id", establishmentId).order("name"),
    // the database only returns this business's staff
    supabase.from("staff_leaves").select("id, staff_id, starts_on, ends_on, reason").gte("ends_on", manilaToday()).order("starts_on"),
    supabase.rpc("business_crew_jobs"),
    supabase.from("establishment_policies").select("working_days, opens_at, closes_at, travel_gap_minutes").eq("establishment_id", establishmentId).maybeSingle(),
    supabase.from("establishments").select("latitude, longitude").eq("id", establishmentId).maybeSingle(),
  ]);
  const errors = [staffRes.error, leaveRes.error, jobsRes.error, policyRes.error, estRes.error].filter((e) => e !== null);
  for (const e of errors) console.error("[staff]", e.message, "(was migration 016 run?)");

  const leaves = (leaveRes.data ?? []) as LeaveRow[];
  const policy = policyRes.data;
  const pin = (lat: unknown, lng: unknown) => (typeof lat === "number" && typeof lng === "number" ? { lat, lng } : null);
  return {
    error: errors.length > 0,
    staff: ((staffRes.data ?? []) as StaffRow[]).map((s) => ({
      id: s.id,
      name: s.name,
      skills: s.skills,
      bestAt: s.best_at,
      workingDays: s.working_days,
      startsAt: s.starts_at?.slice(0, 5) ?? null,
      endsAt: s.ends_at?.slice(0, 5) ?? null,
      isActive: s.is_active,
      leaves: leaves.filter((l) => l.staff_id === s.id).map((l) => ({ id: l.id, from: l.starts_on, to: l.ends_on, reason: l.reason })),
    })),
    jobs: ((jobsRes.data ?? []) as JobRow[]).map(
      (j): CrewJob => ({ id: j.booking_id, refNo: j.ref_no, name: j.service_name, status: j.status, at: new Date(j.scheduled_at).toISOString(), minutes: j.minutes, pin: pin(j.latitude, j.longitude), staffIds: j.staff_ids })
    ),
    gap: policy?.travel_gap_minutes ?? 30,
    businessPin: pin(estRes.data?.latitude, estRes.data?.longitude),
    hours: {
      workingDays: policy?.working_days ?? DEFAULT_POLICIES.workingDays,
      opensAt: hhmm(policy?.opens_at, DEFAULT_POLICIES.opensAt),
      closesAt: hhmm(policy?.closes_at, DEFAULT_POLICIES.closesAt),
    },
  };
}