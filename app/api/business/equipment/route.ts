import { failure, readJson, success } from "@/lib/http";
import { ownerOrError } from "@/lib/business/api-auth";
import { loadBusinessHome } from "@/lib/business/home";
import { createClient } from "@/lib/supabase/server";
import { skillsOf } from "@/lib/workflow";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;
  const est = auth.user.establishmentId;
  const b = (parsed.body ?? {}) as Record<string, unknown>;
  const id = typeof b.id === "string" ? b.id : "";
  const supabase = await createClient();

  const failed = (error: { code?: string; message: string }) => {
    console.error("[equipment]", error.code, error.message, "(was migration 019 run?)");
    return failure(500, "save_failed", "It could not be saved. Please try again.");
  };
  const update = async (row: Record<string, unknown>) => {
    if (!UUID_RE.test(id)) return failure(404, "not_found", "That equipment was not found.");
    const { data, error } = await supabase.from("equipment_items").update(row).eq("id", id).eq("establishment_id", est).select("id");
    if (error) return failed(error);
    // nothing changed = not theirs
    return data?.length ? success({}) : failure(404, "not_found", "That equipment was not found. Refresh the page.");
  };

  if (b.action === "active" && typeof b.active === "boolean") return update({ is_active: b.active });
  if (b.action !== "save") return failure(400, "bad_action", "Unknown action.");

  const home = await loadBusinessHome(est);
  if (!home) return failure(500, "server_error", "Something went wrong. Please try again.");
  const known = new Set(skillsOf(home.establishment.tradeSlug, home.services).map((s) => s.key));
  const errors: Record<string, string> = {};
  // whole numbers only
  const whole = (v: unknown, min: number, max: number) => {
    const t = String(v ?? "").trim();
    const n = Number(t);
    return /^\d+$/.test(t) && n >= min && n <= max ? n : null;
  };

  const name = typeof b.name === "string" ? b.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 80) errors.name = "Enter a name, 2 to 80 characters.";
  const quantity = whole(b.quantity, 1, 10000);
  if (quantity === null) errors.quantity = "Enter a whole number, 1 or more.";
  const unusable = whole(b.unusable, 0, 10000);
  if (unusable === null) errors.unusable = "Enter a whole number, or 0.";
  else if (quantity !== null && unusable > quantity) errors.unusable = "This can't be more than what you have.";
  const byGuests = b.perGuests !== null && b.perGuests !== undefined;
  const perJob = byGuests ? 1 : whole(b.perJob, 1, 10000);
  if (perJob === null) errors.perJob = "Enter a whole number, 1 or more.";
  const perGuests = byGuests ? whole(b.perGuests, 1, 5000) : null;
  if (byGuests && perGuests === null) errors.perGuests = "Enter the number of guests, 1 to 5,000.";
  if (byGuests && home.establishment.tradeSlug !== "catering") errors.perGuests = "Only catering counts by guests.";
  const skills = [...new Set(Array.isArray(b.skills) ? b.skills.filter((s): s is string => typeof s === "string" && known.has(s)) : [])];
  if (Array.isArray(b.skills) && b.skills.length && !skills.length) errors.skills = "Tick at least one, or choose every job.";
  if (Object.keys(errors).length) return failure(400, "validation_failed", "Please fix the highlighted fields.", errors);

  const row = { name, quantity, unusable, skills, per_job: perJob, per_guests: perGuests };
  if (b.id !== undefined) return update(row);
  const { error } = await supabase.from("equipment_items").insert({ establishment_id: est, ...row });
  return error ? failed(error) : success({}, 201);
}