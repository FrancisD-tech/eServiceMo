import { getCurrentUser } from "@/lib/auth/service";
import { validateHomeAddress } from "@/lib/auth/validation";
import { failure, readJson, success } from "@/lib/http";
import { createClient } from "@/lib/supabase/server";

// POST /api/customer/address   { addressLine, barangay, municipality, province, latitude, longitude }
// The customer changes their home address. Bookings keep the address they were made with.
export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const user = await getCurrentUser();
  if (!user || !user.registrationCompleted) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "customer") return failure(403, "not_allowed", "Only customers can change this address.");

  const checked = validateHomeAddress(parsed.body);
  if (!checked.ok) return failure(400, "validation_failed", "Please fix the highlighted fields.", checked.errors);
  const a = checked.value;

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_my_address", {
    p_address_line: a.addressLine,
    p_barangay: a.barangay,
    p_municipality: a.municipality,
    p_province: a.province,
    p_latitude: a.pin?.lat ?? null,
    p_longitude: a.pin?.lng ?? null,
  });
  if (error) {
    console.error("[address] update failed:", error.code, error.message);
    if (error.code === "PGRST202" || error.code === "42883") {
      return failure(500, "missing_migration", "The server is missing an update (migration 029). Please tell the administrator.");
    }
    return failure(500, "save_failed", "Your address could not be saved. Please try again.");
  }
  return success({ message: "Address saved." });
}