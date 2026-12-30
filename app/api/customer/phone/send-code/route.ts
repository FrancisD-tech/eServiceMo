import { getCurrentUser } from "@/lib/auth/service";
import { failure, readJson, success } from "@/lib/http";
import { phoneCodeMode, sendPhoneCode } from "@/lib/sms/phone-sender";
import { createAdminClient } from "@/lib/supabase/admin";

// POST /api/customer/phone/send-code   {}
// Sends a code to the customer's saved number: 3 minutes apart, 3 a day.

const REFUSED: Record<string, { status: number; message: string }> = {
  not_allowed: { status: 403, message: "This account can't confirm a number." },
  no_phone: { status: 400, message: "Add your mobile number in Profile first." },
  phone_wrong: { status: 400, message: "A business couldn't reach this number. Change it in Profile first." },
  confirmed: { status: 409, message: "Your number is already confirmed. Refresh the page." },
  no_booking: { status: 400, message: "You can confirm your number after your first booking." },
  wait: { status: 429, message: "A code was just sent. Wait a few minutes before asking for another one." },
  too_many: { status: 429, message: "You already got 3 codes today. Try again tomorrow. Your booking is not affected." },
};

export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const user = await getCurrentUser();
  if (!user || !user.registrationCompleted) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "customer") return failure(403, "not_allowed", REFUSED.not_allowed.message);

  const mode = phoneCodeMode();
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("phone_code_start", { p_user: user.id, p_mode: mode });
  if (error) {
    console.error("[phone code] start failed:", error.code, error.message);
    if (error.code === "PGRST202" || error.code === "42883") {
      return failure(500, "missing_migration", "The server is missing an update (migration 030). Please tell the administrator.");
    }
    return failure(500, "send_failed", "The code could not be sent. Please try again.");
  }
  if (data?.result !== "ok") {
    const r = REFUSED[data?.result] ?? { status: 500, message: "The code could not be sent. Please try again." };
    return failure(r.status, data?.result ?? "send_failed", r.message);
  }

  const sent = await sendPhoneCode(mode, data.phone);
  if (!sent.ok) {
    // it doesn't count as one of the 3
    await admin.rpc("phone_code_unsend", { p_user: user.id });
    if (sent.reason === "busy") return failure(429, "busy", "Too many codes were asked for. Wait a few minutes, then try again.");
    return failure(502, sent.reason, "We can't send codes right now. Your booking is not affected, and the business can still call you.");
  }

  const saved = await admin.rpc("phone_code_sent", { p_user: user.id, p_code_hash: sent.codeHash, p_expires_at: sent.expiresAt });
  if (saved.error) {
    console.error("[phone code] save failed:", saved.error.code, saved.error.message);
    return failure(500, "send_failed", "The code could not be saved. Please try again in a few minutes.");
  }
  return success({ expiresAt: sent.expiresAt });
}