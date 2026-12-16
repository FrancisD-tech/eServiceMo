import { failure, readJson, success } from "@/lib/http";
import { ownerOrError } from "@/lib/business/api-auth";
import { validateService } from "@/lib/business/validation";
import { createClient } from "@/lib/supabase/server";

// POST /api/business/services   { name, description, priceFrom, durationHours, needsSiteVisit }
export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;

  const input = validateService(parsed.body);
  if (!input.ok) return failure(400, "validation_failed", "Please fix the highlighted fields.", input.errors);

  const supabase = await createClient();
  const { error } = await supabase.from("services").insert({
    establishment_id: auth.user.establishmentId,
    name: input.value.name,
    description: input.value.description,
    price_from: input.value.priceFrom,
    duration_minutes: input.value.durationMinutes,
    needs_site_visit: input.value.needsSiteVisit,
  });
  if (error) {
    console.error("[services] insert failed:", error.code, error.message);
    return failure(500, "save_failed", "The service could not be saved. Please try again.");
  }
  return success({ message: "Service added." }, 201);
}   