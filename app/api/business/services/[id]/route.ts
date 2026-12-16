import { failure, readJson, success } from "@/lib/http";
import { ownerOrError } from "@/lib/business/api-auth";
import { validateService } from "@/lib/business/validation";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// PATCH /api/business/services/:id
//   { isActive }                    show or hide the service
//   { name, description, priceFrom, durationHours, needsSiteVisit }   edit it
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) return failure(404, "not_found", "Service not found.");

  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;

  const body = (parsed.body ?? {}) as Record<string, unknown>;
  let changes: Record<string, unknown>;
  if (Object.keys(body).length === 1 && typeof body.isActive === "boolean") {
    changes = { is_active: body.isActive };
  } else {
    const input = validateService(body);
    if (!input.ok) return failure(400, "validation_failed", "Please fix the highlighted fields.", input.errors);
    changes = {
      name: input.value.name,
      description: input.value.description,
      price_from: input.value.priceFrom,
      duration_minutes: input.value.durationMinutes,
      needs_site_visit: input.value.needsSiteVisit,
    };
  }

  const supabase = await createClient();
  // The database rules also stop owners from editing other businesses' services.
  const { data, error } = await supabase
    .from("services")
    .update(changes)
    .eq("id", id)
    .eq("establishment_id", auth.user.establishmentId)
    .select("id");
  if (error) {
    console.error("[services] update failed:", error.code, error.message);
    return failure(500, "save_failed", "The service could not be saved. Please try again.");
  }
  if (!data || data.length === 0) return failure(404, "not_found", "Service not found.");
  return success({ message: "Saved." });
}