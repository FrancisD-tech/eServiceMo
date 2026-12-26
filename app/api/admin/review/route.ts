import { failure, readJson, success } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/service";
import { manilaToday } from "@/lib/bookings/status";
import { checkExpiry } from "@/lib/permits";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/admin/review   { kind: "id" | "permit", id, decision: "approved" | "rejected", notes?, expiresOn? }
// expiresOn is needed to approve a permit
export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;

  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "admin") return failure(403, "not_allowed", "Only the administrator can review.");

  const b = (parsed.body ?? {}) as Record<string, unknown>;
  const kind = b.kind === "id" || b.kind === "permit" ? b.kind : null;
  const id = typeof b.id === "string" && UUID_RE.test(b.id) ? b.id : null;
  const decision = b.decision === "approved" || b.decision === "rejected" ? b.decision : null;
  const notes = typeof b.notes === "string" ? b.notes.trim() : "";
  if (!kind || !id || !decision) return failure(400, "validation_failed", "Invalid review request.");
  if (decision === "rejected" && !notes) {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", {
      notes: "Write the reason, so the person knows what to fix.",
    });
  }
  if (notes.length > 300) {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", {
      notes: "Keep the reason to 300 characters or fewer.",
    });
  }

  const expiry = kind === "permit" && decision === "approved" ? checkExpiry(b.expiresOn, manilaToday()) : null;
  if (expiry && !expiry.ok) {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", { expiresOn: expiry.error });
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc(kind === "id" ? "admin_review_id" : "admin_review_permit", {
    p_id: id,
    p_decision: decision,
    p_notes: notes || null,
    ...(expiry?.ok ? { p_expires_on: expiry.value } : {}),
  });
  if (error) {
    if (error.message === "not_pending") {
      return failure(409, "not_pending", "This was already reviewed. Refresh the page.");
    }
    console.error("[admin] review failed:", error.message);
    return failure(500, "review_failed", "The review could not be saved. Please try again.");
  }
  return success({ message: decision === "approved" ? "Approved." : "Rejected." });
}