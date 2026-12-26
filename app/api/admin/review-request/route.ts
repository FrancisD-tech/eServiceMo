import { failure, readJson, success } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/service";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/admin/review-request   { id, answer }
// "Not yet" to a request to come back. To accept it, use /api/admin/suspend.
export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "admin") return failure(403, "not_allowed", "Only the administrator can do this.");

  const b = (parsed.body ?? {}) as Record<string, unknown>;
  if (typeof b.id !== "string" || !UUID_RE.test(b.id)) return failure(400, "bad_request", "Invalid request.");
  const answer = typeof b.answer === "string" ? b.answer.trim() : "";
  if (answer.length < 5 || answer.length > 300) return failure(400, "validation_failed", "Write what is still missing, 5 to 300 characters.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_refuse_review", { p_request_id: b.id, p_answer: answer });
  if (!error) return success({});
  if (error.message === "no_change") return failure(409, "no_change", "This was already answered. Refresh the page.");
  console.error("[admin] review request:", error.code, error.message, "(was migration 021 run?)");
  return failure(500, "save_failed", "It could not be saved. Please try again.");
}