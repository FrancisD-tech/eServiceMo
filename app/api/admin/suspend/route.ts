import { failure, readJson, success } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/service";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/admin/suspend   { kind: "customer" | "business", id, suspend: true, reason, cause: "permit" | "other" }
//                           { kind, id, suspend: false }   bring back
export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "admin") return failure(403, "not_allowed", "Only the administrator can do this.");

  const b = (parsed.body ?? {}) as Record<string, unknown>;
  const kind = b.kind === "customer" || b.kind === "business" ? b.kind : null;
  const id = typeof b.id === "string" && UUID_RE.test(b.id) ? b.id : null;
  if (!kind || !id || typeof b.suspend !== "boolean") return failure(400, "bad_request", "Invalid request.");
  // suspended for the permit: it comes back by itself when the renewed one is approved
  const cause = kind === "business" && b.cause === "permit" ? "permit" : "other";
  const reason = typeof b.reason === "string" ? b.reason.trim() : "";
  if (b.suspend && (reason.length < 5 || reason.length > 300)) {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", { reason: "Write the reason, 5 to 300 characters." });
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_suspended", { p_kind: kind, p_id: id, p_suspend: b.suspend, p_reason: b.suspend ? reason : null, p_cause: cause });
  if (!error) return success({});
  if (error.message === "not_found") return failure(404, "not_found", "That account was not found.");
  if (error.message === "no_change") return failure(409, "no_change", "This was already changed. Refresh the page.");
  console.error("[admin] suspend:", error.code, error.message, "(was migration 021 run?)");
  return failure(500, "save_failed", "It could not be saved. Please try again.");
}