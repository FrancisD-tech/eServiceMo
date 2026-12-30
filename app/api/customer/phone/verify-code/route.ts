import { getCurrentUser } from "@/lib/auth/service";
import { failure, readJson, success } from "@/lib/http";
import { checkPhoneCode } from "@/lib/sms/phone-sender";
import { createAdminClient } from "@/lib/supabase/admin";

// POST /api/customer/phone/verify-code   { code }
// The right code marks the customer's number as confirmed.

const CLOSED: Record<string, string> = {
  no_code: "There is no code waiting. Send a new one.",
  expired: "This code has expired. Send a new one.",
  too_many_tries: "Too many wrong tries. Send a new code.",
};

export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const user = await getCurrentUser();
  if (!user || !user.registrationCompleted) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "customer") return failure(403, "not_allowed", "This account can't confirm a number.");

  const raw = (parsed.body as { code?: unknown } | null)?.code;
  const code = typeof raw === "string" ? raw.replace(/\s/g, "") : "";
  if (!/^\d{6}$/.test(code)) return failure(400, "validation_failed", "Type the 6 digits from the text.", { code: "Type the 6 digits from the text." });

  const admin = createAdminClient();
  const { data: open, error } = await admin.rpc("phone_code_open", { p_user: user.id });
  if (error || !open) {
    console.error("[phone code] open failed:", error?.code, error?.message);
    return failure(500, "check_failed", "The code could not be checked. Please try again.");
  }
  if (open.result !== "ok") return failure(400, open.result, CLOSED[open.result] ?? CLOSED.no_code);

  const result = await checkPhoneCode({ mode: open.mode === "sms" ? "sms" : "test", phone: open.phone, codeHash: open.code_hash ?? null }, code);
  if (result === "failed") return failure(502, "check_failed", "The code could not be checked. Wait a moment, then try again.");
  if (result === "closed") return failure(400, "expired", "This code doesn't work anymore. Send a new one.");

  const done = await admin.rpc("phone_code_finish", { p_user: user.id, p_phone: open.phone, p_ok: result === "right" });
  if (done.error) {
    console.error("[phone code] finish failed:", done.error.code, done.error.message);
    return failure(500, "check_failed", "Your number could not be saved as confirmed. Please try again.");
  }
  if (result === "wrong") return failure(400, "wrong_code", "That code is not right. Check the text and try again.", { code: "That code is not right. Check the text and try again." });
  if (done.data !== true) return failure(409, "phone_changed", "Your number changed. Refresh the page, then send a new code.");
  return success({ message: "Your number is confirmed." });
}