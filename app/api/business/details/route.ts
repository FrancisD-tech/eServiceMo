import { failure, readJson, success } from "@/lib/http";
import { ownerOrError } from "@/lib/business/api-auth";
import { validateBusinessDetails } from "@/lib/business/validation";
import { createClient } from "@/lib/supabase/server";

// PATCH /api/business/details   { description, phone, barangay, address }
export async function PATCH(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;

  const input = validateBusinessDetails(parsed.body);
  if (!input.ok) return failure(400, "validation_failed", "Please fix the highlighted fields.", input.errors);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("establishments")
    .update({
      description: input.value.description,
      phone: input.value.phone,
      barangay: input.value.barangay,
      address: input.value.address,
    })
    .eq("id", auth.user.establishmentId)
    .select("id");
  if (error || !data || data.length === 0) {
    console.error("[business] details update failed:", error?.message ?? "no row updated");
    return failure(500, "save_failed", "Your details could not be saved. Please try again.");
  }
  return success({ message: "Saved." });
}