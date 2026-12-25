import { failure, readJson, success } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/service";
import { checkPhMobile } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";

// POST /api/customer/phone   { phone }
// The customer changes their mobile number. It goes back to "not yet confirmed".
const KNOWN: Record<string, { status: number; message: string }> = {
  phone_invalid: { status: 400, message: "Enter a Philippine mobile number, like 0917 123 4567." },
  phone_fake: { status: 400, message: "Enter your real mobile number." },
  phone_taken: { status: 409, message: "This number is already used by another account." },
  phone_same: { status: 400, message: "A business couldn't reach this number. Enter a different one." },
};

export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const user = await getCurrentUser();
  if (!user || !user.registrationCompleted) return failure(401, "not_authenticated", "Log in first.");

  const body = parsed.body as { phone?: unknown } | null;
  const raw = typeof body?.phone === "string" ? body.phone : "";
  const checked = checkPhMobile(raw);
  if (!checked.ok) return failure(400, "validation_failed", checked.error, { phone: checked.error });

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("update_my_phone", { p_phone: checked.value });
  if (error) {
    const known = KNOWN[error.message];
    if (known) return failure(known.status, error.message, known.message, { phone: known.message });
    console.error("[phone] update failed:", error.code, error.message);
    if (error.code === "PGRST202" || error.code === "42883") {
      return failure(500, "missing_migration", "The server is missing an update (migration 012). Please tell the administrator.");
    }
    return failure(500, "save_failed", "Your number could not be saved. Please try again.");
  }
  return success({ phone: data ?? checked.value, message: "Mobile number saved." });
}