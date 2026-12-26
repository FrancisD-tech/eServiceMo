import { failure, readJson, success } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/service";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/admin/permits
//   { action: "expiry", id, expiresOn }   the date on the approved permit (id = the business)
//   { action: "grace", days }             days to renew after a permit expires
export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "admin") return failure(403, "not_allowed", "Only the administrator can do this.");
  const b = (parsed.body ?? {}) as Record<string, unknown>;
  const supabase = await createClient();

  const done = (error: { code?: string; message: string } | null) => {
    if (!error) return success({});
    if (error.message === "not_found") return failure(404, "not_found", "This business has no approved permit.");
    if (error.message === "expiry_required" || error.code === "22008" || error.code === "22007") return failure(400, "validation_failed", "Enter a valid date.");
    console.error("[admin] permits:", error.code, error.message, "(was migration 021 run?)");
    return failure(500, "save_failed", "It could not be saved. Please try again.");
  };

  if (b.action === "expiry") {
    if (typeof b.id !== "string" || !UUID_RE.test(b.id)) return failure(400, "bad_request", "Invalid request.");
    // a past date is allowed here: the permit in use may already be expired
    if (typeof b.expiresOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.expiresOn)) return failure(400, "validation_failed", "Enter the date on the permit.");
    return done((await supabase.rpc("admin_set_permit_expiry", { p_establishment_id: b.id, p_expires_on: b.expiresOn })).error);
  }
  if (b.action === "grace") {
    const days = Number(String(b.days ?? "").trim() || NaN);
    if (!Number.isInteger(days) || days < 0 || days > 90) return failure(400, "validation_failed", "Enter a whole number from 0 to 90.");
    return done((await supabase.rpc("admin_set_grace_days", { p_days: days })).error);
  }
  return failure(400, "bad_action", "Unknown action.");
}