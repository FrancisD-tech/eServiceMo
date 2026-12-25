import { failure, readJson, success } from "@/lib/http";
import { ownerOrError } from "@/lib/business/api-auth";
import { loadBusinessHome } from "@/lib/business/home";
import { loadBooking } from "@/lib/bookings/data";
import { rpcFailure } from "@/lib/bookings/errors";
import { problemsOf } from "@/lib/dss";
import { loadStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";
import { needsOf, skillsOf } from "@/lib/workflow";

// POST /api/business/bookings/:id/crew
//   { crew: [{ staffId, skill, label }], anyway }
// anyway = the owner saw the warning and still wants this crew
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const body = (parsed.body ?? {}) as { crew?: unknown; anyway?: unknown };
  const est = auth.user.establishmentId;

  const [b, data, home] = await Promise.all([loadBooking(id, { establishmentId: est }), loadStaff(est), loadBusinessHome(est)]);
  if (!b) return failure(404, "not_found", "That booking was not found.");
  if (data.error || !home) return failure(500, "server_error", "Your staff could not be loaded. Please try again.");
  if (!b.scheduledAt) return failure(409, "wrong_status", "Set the date first, then choose the crew.");

  // only the parts this kind of business has
  const need = needsOf(b);
  const labels = new Map<string, string>([...need.spots, ...skillsOf(b.business?.tradeSlug, home.services).map((s) => ({ skill: s.key, label: s.label })), { skill: null, label: "Extra worker" }].map((s) => [s.label, s.skill ?? "any"]));
  const rows = Array.isArray(body.crew) ? (body.crew as { staffId?: unknown; label?: unknown }[]) : null;
  if (!rows || rows.length > 40) return failure(400, "bad_crew", "The crew could not be read. Refresh the page.");

  const crew: { staff_id: string; skill: string; label: string }[] = [];
  const warnings: string[] = [];
  for (const r of rows) {
    const staff = data.staff.find((s) => s.id === r?.staffId && s.isActive);
    const label = typeof r?.label === "string" ? r.label : "";
    const skill = labels.get(label);
    if (!staff || !skill) return failure(409, "bad_crew", "Someone in this crew is no longer on your staff, or the booking changed. Refresh the page.");
    if (!crew.some((c) => c.staff_id === staff.id)) {
      for (const p of problemsOf(staff, new Date(b.scheduledAt).getTime(), need, data)) warnings.push(`${staff.name}: ${p.text}.`);
    }
    crew.push({ staff_id: staff.id, skill, label });
  }
  // checked again here, because another job may have taken them since the page was opened
  if (warnings.length && body.anyway !== true) return failure(409, "crew_problem", warnings.join(" "));

  const supabase = await createClient();
  const { error } = await supabase.rpc("business_set_crew", { p_booking_id: id, p_crew: crew });
  return error ? rpcFailure(error, "crew") : success({});
}