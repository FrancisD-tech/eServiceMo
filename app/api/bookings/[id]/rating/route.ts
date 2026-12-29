import { failure, readJson, success } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/service";
import { rpcFailure } from "@/lib/bookings/errors";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/bookings/:id/rating
//   { stars: 1 to 5, comment? }   rate, or change it within 7 days
//   { later: true }               don't ask again in the pop-up
// The database checks that the booking is theirs and finished.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "customer") return failure(403, "not_allowed", "Only the customer can rate.");
  const { id } = await params;
  if (!UUID_RE.test(id)) return failure(404, "not_found", "That booking was not found.");
  const b = (parsed.body ?? {}) as Record<string, unknown>;
  const supabase = await createClient();

  if (b.later === true) {
    const { error } = await supabase.rpc("customer_rate_later", { p_booking_id: id });
    return error ? rpcFailure(error, "rate later") : success({});
  }
  const stars = typeof b.stars === "number" && Number.isInteger(b.stars) ? b.stars : 0;
  if (stars < 1 || stars > 5) return failure(400, "bad_stars", "Choose 1 to 5 stars.");
  const comment = typeof b.comment === "string" ? b.comment.trim() : "";
  if (comment.length > 500) return failure(400, "bad_comment", "Keep the comment to 500 characters or fewer.");
  const { error } = await supabase.rpc("customer_rate_booking", { p_booking_id: id, p_stars: stars, p_comment: comment || null });
  return error ? rpcFailure(error, "rate") : success({});
}