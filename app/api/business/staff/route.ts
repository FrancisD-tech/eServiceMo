import { failure, readJson, success } from "@/lib/http";
import { ownerOrError } from "@/lib/business/api-auth";
import { loadBusinessHome } from "@/lib/business/home";
import { createClient } from "@/lib/supabase/server";
import { skillsOf } from "@/lib/workflow";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// a real date as "YYYY-MM-DD"
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

// POST /api/business/staff   JSON { action, ... }
//   save:         { id?, name, skills, bestAt, workingDays, startsAt, endsAt }   no id = new worker
//                 workingDays, startsAt, endsAt are null when same as the business
//   active:       { id, active }              remove or bring back
//   add_leave:    { id, from, to, reason }
//   remove_leave: { leaveId }
//   gap:          { minutes }                 time between two jobs
// The database only lets owners change their own staff.
export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;
  const est = auth.user.establishmentId;
  const b = (parsed.body ?? {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
  const invalid = (fields: Record<string, string>) => failure(400, "validation_failed", "Please fix the highlighted fields.", fields);
  const supabase = await createClient();

  const failed = (error: { code?: string; message: string }) => {
    console.error("[staff]", error.code, error.message);
    if (["42P01", "42703", "PGRST204", "PGRST205"].includes(error.code ?? "")) return failure(500, "missing_migration", "The server is missing an update (migration 016). Please tell the administrator.");
    return failure(500, "save_failed", "It could not be saved. Please try again.");
  };
  // an update that touched nothing = not their worker
  const done = (res: { error: { code?: string; message: string } | null; data: unknown[] | null }) =>
    res.error ? failed(res.error) : res.data?.length ? success({}) : failure(404, "not_found", "That worker was not found. Refresh the page.");

  switch (b.action) {
    case "save": {
      const home = await loadBusinessHome(est);
      if (!home) return failure(500, "server_error", "Something went wrong. Please try again.");
      const known = new Set(skillsOf(home.establishment.tradeSlug, home.services).map((s) => s.key));
      const errors: Record<string, string> = {};
      const name = text(b.name);
      if (name.length < 2 || name.length > 80) errors.name = "Enter a name, 2 to 80 characters.";
      const skills = [...new Set(Array.isArray(b.skills) ? b.skills.filter((s): s is string => typeof s === "string" && known.has(s)) : [])];
      if (known.size && !skills.length) errors.skills = "Tick at least one.";
      const bestAt = typeof b.bestAt === "string" && skills.includes(b.bestAt) ? b.bestAt : null;

      let days: number[] | null = null;
      let startsAt: string | null = null;
      let endsAt: string | null = null;
      if (b.workingDays !== null && b.workingDays !== undefined) {
        days = [...new Set(Array.isArray(b.workingDays) ? b.workingDays.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6) : [])].sort();
        startsAt = text(b.startsAt);
        endsAt = text(b.endsAt);
        if (!days.length) errors.workingDays = "Choose at least one day.";
        if (!TIME_RE.test(startsAt) || !TIME_RE.test(endsAt)) errors.hours = "Enter both times.";
        else if (endsAt <= startsAt) errors.hours = "The end must be after the start.";
      }
      if (Object.keys(errors).length) return invalid(errors);

      const row = { name, skills, best_at: bestAt, working_days: days, starts_at: startsAt, ends_at: endsAt };
      if (b.id === undefined) {
        const { error } = await supabase.from("staff_members").insert({ establishment_id: est, ...row });
        return error ? failed(error) : success({}, 201);
      }
      if (!UUID_RE.test(text(b.id))) return failure(404, "not_found", "That worker was not found.");
      return done(await supabase.from("staff_members").update(row).eq("id", text(b.id)).eq("establishment_id", est).select("id"));
    }
    case "active":
      if (!UUID_RE.test(text(b.id)) || typeof b.active !== "boolean") return failure(404, "not_found", "That worker was not found.");
      return done(await supabase.from("staff_members").update({ is_active: b.active }).eq("id", text(b.id)).eq("establishment_id", est).select("id"));
    case "add_leave": {
      const from = text(b.from);
      const to = text(b.to);
      const reason = text(b.reason);
      if (!UUID_RE.test(text(b.id))) return failure(404, "not_found", "That worker was not found.");
      if (!isDate(from) || !isDate(to)) return invalid({ leave: "Choose both dates." });
      if (to < from) return invalid({ leave: "The last day must be on or after the first day." });
      if (Date.parse(to) - Date.parse(from) > 365 * 86_400_000) return invalid({ leave: "A leave can be up to one year." });
      if (reason.length > 100) return invalid({ leave: "Keep the reason to 100 characters or fewer." });
      const { error } = await supabase.from("staff_leaves").insert({ staff_id: text(b.id), starts_on: from, ends_on: to, reason: reason || null });
      // 42501 = the database refused: not their worker
      if (error?.code === "42501") return failure(404, "not_found", "That worker was not found. Refresh the page.");
      return error ? failed(error) : success({}, 201);
    }
    case "remove_leave":
      if (!UUID_RE.test(text(b.leaveId))) return failure(404, "not_found", "That leave was not found.");
      return done(await supabase.from("staff_leaves").delete().eq("id", text(b.leaveId)).select("id"));
    case "gap": {
      const minutes = Number(b.minutes);
      if (b.minutes === "" || !Number.isInteger(minutes) || minutes < 0 || minutes > 240) return invalid({ minutes: "Enter whole minutes, 0 to 240." });
      return done(await supabase.from("establishment_policies").update({ travel_gap_minutes: minutes }).eq("establishment_id", est).select("establishment_id"));
    }
    default:
      return failure(400, "bad_action", "Unknown action.");
  }
}