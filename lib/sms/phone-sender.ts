import "server-only";
import crypto from "node:crypto";

// Sends and checks phone codes. This is the only file that knows about UniSMS,
// so changing to another company later means changing only this file.
//
// .env.local:
//   PHONE_CODE_MODE=test    the code is printed in the terminal, no text is sent (default)
//   PHONE_CODE_MODE=sms     real texts, uses UniSMS credits
//   UNISMS_SECRET_KEY=...   needed for sms

const API = "https://unismsapi.com/api";
const TEST_MINUTES = 30;

export type PhoneCodeMode = "test" | "sms";
export type SendResult = { ok: true; codeHash: string | null; expiresAt: string } | { ok: false; reason: "no_credits" | "busy" | "failed" };
export type CheckResult = "right" | "wrong" | "closed" | "failed";

export function phoneCodeMode(): PhoneCodeMode {
  return process.env.PHONE_CODE_MODE?.trim() === "sms" ? "sms" : "test";
}

// test codes are saved as a hash, never as the code itself
export function hashPhoneCode(phone: string, code: string): string {
  return crypto.createHmac("sha256", process.env.SIGNUP_CODE_SECRET ?? "").update(`phone:${phone}:${code}`).digest("hex");
}

type Answer = { status: number; json: Record<string, unknown> | null };

async function callUniSms(path: string, body: Record<string, string>): Promise<Answer> {
  const key = process.env.UNISMS_SECRET_KEY?.trim();
  if (!key) {
    console.error("[phone code] UNISMS_SECRET_KEY is missing in .env.local");
    return { status: 0, json: null };
  }
  try {
    const res = await fetch(`${API}${path}`, {
      method: "POST",
      headers: { Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    return { status: res.status, json: await res.json().catch(() => null) };
  } catch (e) {
    console.error("[phone code] UniSMS could not be reached:", e instanceof Error ? e.message : e);
    return { status: 0, json: null };
  }
}

export async function sendPhoneCode(mode: PhoneCodeMode, phone: string): Promise<SendResult> {
  if (mode === "test") {
    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
    console.log(`\n[phone code] TEST MODE, no text was sent. Code for ${phone}: ${code}\n`);
    return { ok: true, codeHash: hashPhoneCode(phone, code), expiresAt: new Date(Date.now() + TEST_MINUTES * 60_000).toISOString() };
  }

  const { status, json } = await callUniSms("/verify", { to: phone });
  const v = json?.verification as { expires_at?: unknown } | undefined;
  if (status >= 200 && status < 300 && typeof v?.expires_at === "string") {
    return { ok: true, codeHash: null, expiresAt: v.expires_at };
  }
  console.error("[phone code] UniSMS did not send:", status, json?.code ?? json?.error ?? "");
  if (json?.code === "insufficient_credits") return { ok: false, reason: "no_credits" };
  if (status === 429) return { ok: false, reason: "busy" };
  return { ok: false, reason: "failed" };
}

export async function checkPhoneCode(sent: { mode: PhoneCodeMode; phone: string; codeHash: string | null }, code: string): Promise<CheckResult> {
  if (sent.mode === "test") {
    return sent.codeHash !== null && sent.codeHash === hashPhoneCode(sent.phone, code) ? "right" : "wrong";
  }
  const { status, json } = await callUniSms("/verify/check", { to: sent.phone, code });
  if (status === 200) return json?.valid === true ? "right" : "wrong";
  // expired, or too many wrong tries
  if (status === 404) return "closed";
  console.error("[phone code] UniSMS did not check:", status, json?.code ?? json?.error ?? "");
  return "failed";
}