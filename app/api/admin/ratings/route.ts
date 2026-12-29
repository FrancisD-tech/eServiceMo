import { failure, readJson, success } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/service";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/admin/ratings   { id, hide: true | false }
// Hides or shows a comment. The stars always count.
export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "admin") return failure(403, "not_allowed", "Only the administrator can do this.");
  const b = (parsed.body ?? {}) as Record<string, unknown>;
  if (typeof b.id !== "string" || !UUID_RE.test(b.id) || typeof b.hide !== "boolean") return failure(400, "bad_request", "Invalid request.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_hide_rating", { p_id: b.id, p_hide: b.hide });
  if (!error) return success({});
  if (error.message === "not_found") return failure(404, "not_found", "That comment was removed. Refresh the page.");
  console.error("[admin] ratings:", error.code, error.message, "(was migration 024 run?)");
  return failure(500, "save_failed", "It could not be saved. Please try again.");
}