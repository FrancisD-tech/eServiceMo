import { failure, readJson, success } from "@/lib/http";
import { ownerOrError } from "@/lib/business/api-auth";
import { serviceColumnsFromBody } from "@/lib/business/service-input";
import { createClient } from "@/lib/supabase/server";

// POST /api/business/services
//   { name, description, category, pricing, priceFrom, minHours, durationHours, needsSiteVisit }
//   catering: { kind: "package" | "dish" | "addon", name, description, price, priceUnit,
//               minGuests, includes, category, sizes: [{ label, serves, price }], needsSiteVisit }
export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;

  const input = await serviceColumnsFromBody(parsed.body, auth.user.establishmentId);
  if (!input.ok) return input.response;

  const supabase = await createClient();
  const { error } = await supabase.from("services").insert({ establishment_id: auth.user.establishmentId, ...input.columns });
  if (error) {
    console.error("[services] insert failed:", error.code, error.message);
    if (error.code === "42703") return failure(500, "missing_migration", "The server is missing an update (migration 014). Please tell the administrator.");
    return failure(500, "save_failed", "It could not be saved. Please try again.");
  }
  return success({ message: "Added." }, 201);
}