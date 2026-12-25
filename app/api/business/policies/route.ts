import { failure, readJson, success } from "@/lib/http";
import { ownerOrError } from "@/lib/business/api-auth";
import { createClient } from "@/lib/supabase/server";
import { validatePolicies } from "@/lib/bookings/validation";

export async function PUT(request: Request) {
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;

  const checked = validatePolicies(parsed.body);
  if (!checked.ok) return failure(400, "validation_failed", "Please fix the highlighted fields.", checked.errors);
  const p = checked.value;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("establishment_policies")
    .update({
      down_payment_percent: p.downPaymentPercent,
      payment_instructions: p.paymentInstructions,
      working_days: p.workingDays,
      opens_at: p.opensAt,
      closes_at: p.closesAt,
      overtime_policy: p.overtimePolicy,
      reschedule_policy: p.reschedulePolicy,
      cancellation_policy: p.cancellationPolicy,
      other_policy: p.otherPolicy,
      transport_base_fee: p.transportBaseFee,
      transport_per_km: p.transportPerKm,
      overtime_amount: p.overtimeAmount,
      overtime_unit: p.overtimeUnit,
      max_persons: p.maxPersons,
      updated_at: new Date().toISOString(),
    })
    .eq("establishment_id", auth.user.establishmentId)
    .select("establishment_id");
  if (error) {
    console.error("[policies] save failed:", error.code, error.message);
    return failure(500, "save_failed", "Your policies could not be saved. Please try again.");
  }
  if (!data || data.length === 0) {
    return failure(500, "missing_migration", "The server is missing an update (migrations 008 and 011). Please tell the administrator.");
  }
  return success({ message: "Policies saved." });
}