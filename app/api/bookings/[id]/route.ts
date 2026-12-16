import { failure, readJson, success } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/service";
import { createClient } from "@/lib/supabase/server";
import { rpcFailure } from "@/lib/bookings/errors";

// POST /api/bookings/:id   JSON { action: "accept" | "decline_quote" | "cancel", reason? }
// The customer answers the quotation or cancels. The database function checks
// the booking is theirs and at the right step.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "customer") return failure(403, "not_allowed", "Only the customer can do this.");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return failure(404, "not_found", "That booking was not found.");
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const body = (parsed.body ?? {}) as Record<string, unknown>;
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (reason.length > 300) return failure(400, "validation_failed", "Keep the reason to 300 characters or fewer.", { reason: "Keep it to 300 characters or fewer." });

  const supabase = await createClient();
  if (body.action === "accept" || body.action === "decline_quote") {
    const { data, error } = await supabase.rpc("customer_respond_quote", {
      p_booking_id: id,
      p_accept: body.action === "accept",
      p_reason: reason || null,
    });
    if (error) return rpcFailure(error, "booking respond");
    return success({ status: data });
  }
  if (body.action === "cancel") {
    const { error } = await supabase.rpc("customer_cancel_booking", { p_booking_id: id, p_reason: reason || null });
    if (error) return rpcFailure(error, "booking cancel");
    return success({ status: "cancelled" });
  }
  return failure(400, "bad_action", "Unknown action.");
}