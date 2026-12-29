import { failure, readJson, success } from "@/lib/http";
import { ownerOrError } from "@/lib/business/api-auth";
import { loadBusinessHome } from "@/lib/business/home";
import { loadBooking } from "@/lib/bookings/data";
import { rpcFailure } from "@/lib/bookings/errors";
import { problemsOf } from "@/lib/dss";
import { equipmentProblem } from "@/lib/equipment";
import { loadStaff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";
import { needsOf, skillsOf } from "@/lib/workflow";
import { busiest } from "@/lib/workflow/catering";

// POST /api/business/bookings/:id/crew
//   { crew: [{ staffId, label }], equipment: [{ id, quantity }], anyway }
// anyway = the owner saw the warning and still wants this
//   { noStaff: true | false }   this job needs no staff, or choose staff after all
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const body = (parsed.body ?? {}) as { crew?: unknown; equipment?: unknown; anyway?: unknown; noStaff?: unknown };
  const est = auth.user.establishmentId;

  if (typeof body.noStaff === "boolean") {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return failure(404, "not_found", "That booking was not found.");
    const supabase = await createClient();
    const { error } = await supabase.rpc("business_set_no_crew", { p_booking_id: id, p_on: body.noStaff });
    return error ? rpcFailure(error, "no staff") : success({});
  }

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
    crew.push({ staff_id: staff.id, skill, label });
  }
  if (b.noCrew && crew.length) return failure(409, "bad_crew", "This job is set to no staff. Refresh the page.");
  for (const staff of data.staff) {
    const mine = crew.filter((c) => c.staff_id === staff.id);
    if (!mine.length) continue;
    //const prep = mine.every((c) => isPrepPart(c.skill, c.label));
    for (const p of problemsOf(staff, new Date(b.scheduledAt).getTime(), need, data, busiest(mine.map((c) => c.skill)))) warnings.push(`${staff.name}: ${p.text}.`);
  }

  const items = Array.isArray(body.equipment) ? (body.equipment as { id?: unknown; quantity?: unknown }[]) : [];
  const equipment: { equipment_id: string; quantity: number }[] = [];
  for (const e of items) {
    const item = data.equipment.find((x) => x.id === e?.id && x.isActive);
    if (!item || equipment.some((x) => x.equipment_id === item.id)) return failure(409, "bad_equipment", "Some equipment is no longer on your list. Refresh the page.");
    if (typeof e.quantity !== "number" || !Number.isInteger(e.quantity) || e.quantity < 1 || e.quantity > 10000) return failure(400, "bad_quantity", `Enter a whole number for ${item.name}.`);
    const problem = equipmentProblem(item, e.quantity, new Date(b.scheduledAt).getTime(), need, data);
    if (problem) warnings.push(`${problem}.`);
    equipment.push({ equipment_id: item.id, quantity: e.quantity });
  }

  // checked again here, because another job may have taken them since the page was opened
  if (warnings.length && body.anyway !== true) return failure(409, "crew_problem", warnings.join(" "));

  const supabase = await createClient();
  const { error } = await supabase.rpc("business_set_team", { p_booking_id: id, p_crew: crew, p_equipment: equipment });
  return error ? rpcFailure(error, "crew") : success({});
}