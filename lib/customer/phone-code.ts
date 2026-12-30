import "server-only";
import { phoneCodeMode } from "@/lib/sms/phone-sender";
import { createClient } from "@/lib/supabase/server";

// What the "Confirm your number" part needs to show (migration 030).
export type PhoneCodeState = {
  /** the first booking is made, so a code can be asked */
  hasBooking: boolean;
  /** a code was sent and still works until this time */
  expiresAt: string | null;
  /** seconds before another code can be sent */
  waitSeconds: number;
  leftToday: number;
  testMode: boolean;
};

export async function loadPhoneCode(): Promise<PhoneCodeState | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_phone_code");
  if (error || !data) {
    if (error) console.error("[phone code] load failed:", error.code, error.message);
    return null;
  }
  return {
    hasBooking: data.has_booking === true,
    expiresAt: typeof data.expires_at === "string" ? data.expires_at : null,
    waitSeconds: Number(data.wait_seconds) || 0,
    leftToday: Number(data.left_today) || 0,
    testMode: phoneCodeMode() === "test",
  };
}