import { failure, readJson, success } from "@/lib/http";
import { ownerOrError } from "@/lib/business/api-auth";
import { createClient } from "@/lib/supabase/server";
import { rpcFailure } from "@/lib/bookings/errors";
import { validateQuote, validateReason, validateSurvey } from "@/lib/bookings/validation";
import { loadTradeSlug } from "@/lib/business/home";
import { validateCateringQuote } from "@/lib/catering-quote";

// POST /api/business/bookings/:id   JSON { action, ... }
//   survey:         { date: "YYYY-MM-DD", time: "HH:MM", note? }
//   quote:          { items: [{label, amount}], durationHours, validDays, note?, downPaymentPercent? }
//                   (catering: downPaymentPercent is required, 1 to 100)
//   decline:        { reason }
//   review_payment: { paymentId, decision: "approved" | "rejected", reason? }
//   phone:          { result: "confirmed" | "wrong" }   after calling the customer
// The database function checks the booking belongs to this business and is
// at the right step.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return failure(404, "not_found", "That booking was not found.");
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const body = (parsed.body ?? {}) as Record<string, unknown>;
  const supabase = await createClient();

  switch (body.action) {
    case "survey": {
      const v = validateSurvey(body);
      if (!v.ok) return failure(400, "validation_failed", "Please fix the highlighted fields.", v.errors);
      const { error } = await supabase.rpc("business_schedule_survey", {
        p_booking_id: id,
        p_survey_at: v.value.surveyAt,
        p_note: v.value.note,
      });
      if (error) {
        // Point date/time problems at the visit fields of this form.
        const res = rpcFailure(error, "booking survey");
        if (["bad_date", "closed_day", "closed_time"].includes(error.message)) {
          const msg = { bad_date: "Choose a future date within 90 days.", closed_day: "You are closed on that day (see Policies).", closed_time: "Choose a time within your business hours." }[error.message as "bad_date"];
          return failure(400, error.message, msg, error.message === "closed_time" ? { surveyTime: msg } : { surveyDate: msg });
        }
        return res;
      }
      return success({ message: "Site visit scheduled." });
    }
    case "quote": {
      // catering has its own rules (down payment 1% to 100%), see lib/catering-quote.ts
      const catering = (await loadTradeSlug(auth.user.establishmentId)) === "catering";
      const v = catering ? validateCateringQuote(body) : validateQuote(body);
      if (!v.ok) return failure(400, "validation_failed", "Please fix the highlighted fields.", v.errors);
      const { error } = await supabase.rpc("business_send_quote", {
        p_booking_id: id,
        p_items: v.value.items,
        p_note: v.value.note,
        p_duration_minutes: v.value.durationMinutes,
        p_valid_days: v.value.validDays,
        p_down_payment_percent: v.value.downPaymentPercent,
      });
      if (error) return rpcFailure(error, "booking quote");
      return success({ message: "Quotation sent." });
    }
    case "decline": {
      const v = validateReason(body);
      if (!v.ok) return failure(400, "validation_failed", "Please fix the highlighted fields.", v.errors);
      const { error } = await supabase.rpc("business_decline_booking", { p_booking_id: id, p_reason: v.value.reason });
      if (error) return rpcFailure(error, "booking decline");
      return success({ message: "Request declined." });
    }
    case "phone": {
      const result = body.result === "confirmed" || body.result === "wrong" ? body.result : null;
      if (!result) return failure(400, "bad_request", "Choose whether the number works.");
      const { error } = await supabase.rpc("business_mark_phone", { p_booking_id: id, p_result: result });
      if (error) return rpcFailure(error, "booking phone");
      return success({ message: result === "confirmed" ? "Number confirmed." : "Number marked wrong." });
    }
    case "review_payment": {
      const paymentId = typeof body.paymentId === "string" ? body.paymentId : "";
      const decision = body.decision === "approved" || body.decision === "rejected" ? body.decision : null;
      if (!/^[0-9a-f-]{36}$/i.test(paymentId) || !decision) return failure(400, "bad_request", "Choose a payment and a decision.");
      let notes: string | null = null;
      if (decision === "rejected") {
        const v = validateReason(body);
        if (!v.ok) return failure(400, "validation_failed", "Please fix the highlighted fields.", v.errors);
        notes = v.value.reason;
      }
      // Make sure the payment belongs to this booking before acting on it.
      const { data: pay } = await supabase.from("booking_payments").select("booking_id").eq("id", paymentId).maybeSingle();
      if (!pay || pay.booking_id !== id) return failure(404, "not_found", "That payment was not found.");
      const { error } = await supabase.rpc("business_review_payment", { p_payment_id: paymentId, p_decision: decision, p_notes: notes });
      if (error) return rpcFailure(error, "booking payment review");
      return success({ message: decision === "approved" ? "Payment confirmed." : "Payment rejected." });
    }
    default:
      return failure(400, "bad_action", "Unknown action.");
  }
}