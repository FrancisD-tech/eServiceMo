import type { CrewJob, StaffData } from "@/lib/dss";
import { DEFAULT_POLICIES, hhmm } from "@/lib/bookings/policies";
import { manilaToday } from "@/lib/bookings/status";
import { createClient } from "@/lib/supabase/server";
import { busiest } from "@/lib/workflow/catering";

// Server-only: the staff, their leave, the equipment and the jobs, for the decision support.

type StaffRow = { id: string; name: string; skills: string[]; best_at: string | null; working_days: number[] | null; starts_at: string | null; ends_at: string | null; is_active: boolean };
type LeaveRow = { id: string; staff_id: string; starts_on: string; ends_on: string; reason: string | null };
type JobRow = { booking_id: string; ref_no: number; service_name: string; status: string; scheduled_at: string; minutes: number; latitude: number | null; longitude: number | null; staff_ids: string[] };
type EquipmentRow = { id: string; name: string; quantity: number; unusable: number; skills: string[]; per_job: number; per_guests: number | null; is_active: boolean };
type PartRow = { booking_id: string; staff_id: string; skill: string; label: string };
type UseRow = { booking_id: string; equipment_id: string; quantity: number };

export async function loadStaff(establishmentId: string): Promise<StaffData & { error: boolean }> {
  const supabase = await createClient();
  const [staffRes, leaveRes, jobsRes, policyRes, estRes, equipmentRes, useRes, partsRes] = await Promise.all([
    supabase.from("staff_members").select("id, name, skills, best_at, working_days, starts_at, ends_at, is_active").eq("establishment_id", establishmentId).order("name"),
    // the database only returns this business's staff
    supabase.from("staff_leaves").select("id, staff_id, starts_on, ends_on, reason").gte("ends_on", manilaToday()).order("starts_on"),
    supabase.rpc("business_crew_jobs"),
    supabase.from("establishment_policies").select("working_days, opens_at, closes_at, travel_gap_minutes").eq("establishment_id", establishmentId).maybeSingle(),
    supabase.from("establishments").select("latitude, longitude").eq("id", establishmentId).maybeSingle(),
    supabase.from("equipment_items").select("id, name, quantity, unusable, skills, per_job, per_guests, is_active").eq("establishment_id", establishmentId).order("name"),
    supabase.rpc("business_equipment_use"),
    supabase.rpc("business_crew_parts"),
  ]);
  const errors = [staffRes.error, leaveRes.error, jobsRes.error, policyRes.error, estRes.error, equipmentRes.error, useRes.error, partsRes.error].filter((e) => e !== null);
  for (const e of errors) console.error("[staff]", e.message, "(were migrations 016, 019 and 025 run?)");

  const leaves = (leaveRes.data ?? []) as LeaveRow[];
  const inUse = (useRes.data ?? []) as UseRow[];
  const parts = (partsRes.data ?? []) as PartRow[];
    // how much each worker is tied to that job
  const busy = (j: JobRow) => Object.fromEntries(j.staff_ids.map((id) => [id, busiest(parts.filter((p) => p.booking_id === j.booking_id && p.staff_id === id).map((p) => p.skill))]));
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
      (j): CrewJob => ({ id: j.booking_id, refNo: j.ref_no, name: j.service_name, status: j.status, at: new Date(j.scheduled_at).toISOString(), minutes: j.minutes, pin: pin(j.latitude, j.longitude), staffIds: j.staff_ids, busy: busy(j), equipment: Object.fromEntries(inUse.filter((u) => u.booking_id === j.booking_id).map((u) => [u.equipment_id, u.quantity])) })
    ),
    equipment: ((equipmentRes.data ?? []) as EquipmentRow[]).map((e) => ({ id: e.id, name: e.name, quantity: e.quantity, unusable: e.unusable, skills: e.skills, perJob: e.per_job, perGuests: e.per_guests, isActive: e.is_active })),
    now: new Date().toISOString(),
    gap: policy?.travel_gap_minutes ?? 30,
    businessPin: pin(estRes.data?.latitude, estRes.data?.longitude),
    hours: {
      workingDays: policy?.working_days ?? DEFAULT_POLICIES.workingDays,
      opensAt: hhmm(policy?.opens_at, DEFAULT_POLICIES.opensAt),
      closesAt: hhmm(policy?.closes_at, DEFAULT_POLICIES.closesAt),
    },
  };
}