import { failure, readJson, success } from "@/lib/http";
import { ownerOrError } from "@/lib/business/api-auth";
import { loadBooking } from "@/lib/bookings/data";
import { isStepLocked, workflowOf } from "@/lib/workflow";
import { rpcFailure } from "@/lib/bookings/errors";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/business/bookings/:id/job   JSON { action, ... }
//   schedule:      { at (ISO date and time), note }   note is needed when the date is not the one requested
//   step:          { step: "on_the_way" | "start" | "done" }
//   pause:         { note }
//   check:         { item, done }          tick a checklist item
//   delay:         { note }
//   add_charge:    { label, amount, reason }
//   remove_charge: { chargeId }
//   bill, cash:    {}
// The database checks that the booking is theirs and at the right step.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!UUID_RE.test(id)) return failure(404, "not_found", "That booking was not found.");
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const b = (parsed.body ?? {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const invalid = (fields: Record<string, string>) => failure(400, "validation_failed", "Please fix the highlighted fields.", fields);

  const supabase = await createClient();
  const call = async (fn: string, args: Record<string, unknown>) => {
    const { data, error } = await supabase.rpc(fn, args);
    return error ? rpcFailure(error, `job ${fn}`) : success({ result: data ?? null });
  };

  switch (b.action) {
    case "schedule": {
      const at = new Date(text(b.at));
      if (Number.isNaN(at.getTime())) return invalid({ date: "Choose the date and time." });
      return call("business_set_schedule", { p_booking_id: id, p_at: at.toISOString(), p_note: text(b.note) || null });
    }
    case "step":
      if (!["on_the_way", "start", "done"].includes(text(b.step))) return failure(400, "bad_action", "Unknown step.");
      return call("business_job_step", { p_booking_id: id, p_step: text(b.step), p_note: null });
    case "pause":
      return call("business_job_step", { p_booking_id: id, p_step: "pause", p_note: text(b.note) });
    case "check": {
      // "Food served" can't be done before the work starts
      if (b.done === true) {
        const booking = await loadBooking(id, { establishmentId: auth.user.establishmentId });
        if (!booking) return failure(404, "not_found", "That booking was not found.");
        const item = workflowOf(booking.business?.tradeSlug).steps(booking).find((s) => s.key === text(b.item));
        if (item && isStepLocked(item, booking.status)) return failure(409, "too_early", "You can tick this after the crew arrives.");
      }
      return call("business_check_item", { p_booking_id: id, p_item: text(b.item), p_done: b.done === true });
    }
    case "delay":
      return call("business_report_delay", { p_booking_id: id, p_note: text(b.note) });
    case "add_charge": {
      const fields: Record<string, string> = {};
      const label = text(b.label);
      const reason = text(b.reason);
      const amountText = String(b.amount ?? "").replace(/[,\s\u20B1]/g, "");
      const amount = Number(amountText);
      if (label.length < 2 || label.length > 80) fields.label = "Say what it is for, 2 to 80 characters.";
      if (!/^\d+(\.\d{1,2})?$/.test(amountText) || amount <= 0 || amount > 1_000_000) fields.amount = "Enter an amount above 0.";
      if (reason.length < 5 || reason.length > 300) fields.reason = "Give a reason, at least 5 characters.";
      if (Object.keys(fields).length) return invalid(fields);
      return call("business_add_charge", { p_booking_id: id, p_label: label, p_amount: amount, p_reason: reason });
    }
    case "remove_charge":
      if (!UUID_RE.test(text(b.chargeId))) return failure(404, "not_found", "That charge was not found.");
      return call("business_remove_charge", { p_charge_id: text(b.chargeId) });
    case "bill":
      return call("business_send_bill", { p_booking_id: id });
    case "cash":
      return call("business_record_cash", { p_booking_id: id });
    default:
      return failure(400, "bad_action", "Unknown action.");
  }
}