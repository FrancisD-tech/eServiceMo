import { failure, readJson, success } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/service";
import { rpcFailure } from "@/lib/bookings/errors";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/bookings/:id/job   JSON { action, ... }
//   date:   { offerAt, accept, reason? }   answer the date the business offered
//   charge: { chargeId, agree }            answer an extra charge
// The database checks that the booking is theirs.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "customer") return failure(403, "not_allowed", "Only the customer can do this.");
  const { id } = await params;
  if (!UUID_RE.test(id)) return failure(404, "not_found", "That booking was not found.");
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const b = (parsed.body ?? {}) as Record<string, unknown>;
  const supabase = await createClient();

  if (b.action === "date" && typeof b.offerAt === "string" && typeof b.accept === "boolean") {
    const reason = typeof b.reason === "string" ? b.reason.trim().slice(0, 300) : "";
    const { error } = await supabase.rpc("customer_answer_schedule", { p_booking_id: id, p_offer_at: b.offerAt, p_accept: b.accept, p_reason: reason || null });
    return error ? rpcFailure(error, "job date answer") : success({});
  }
  if (b.action === "charge" && typeof b.chargeId === "string" && UUID_RE.test(b.chargeId) && typeof b.agree === "boolean") {
    const { error } = await supabase.rpc("customer_answer_charge", { p_charge_id: b.chargeId, p_agree: b.agree });
    return error ? rpcFailure(error, "job charge answer") : success({});
  }
  return failure(400, "bad_action", "Unknown action.");
}