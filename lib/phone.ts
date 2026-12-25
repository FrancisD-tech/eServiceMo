export const PH_MOBILE_HINT = "Philippine mobile number, like 0917 123 4567. Businesses will call or text this number to confirm your bookings.";

export function normalizePhMobile(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  if (/^09\d{9}$/.test(d)) return `+63${d.slice(1)}`;
  if (/^639\d{9}$/.test(d)) return `+${d}`;
  if (/^9\d{9}$/.test(d)) return `+63${d}`;
  return null;
}

export function isFakePhMobile(p: string): boolean {
  return /^\+639(\d)\1{8}$/.test(p) || p === "+639123456789" || p === "+639876543210";
}

export function checkPhMobile(raw: string): { ok: true; value: string } | { ok: false; error: string } {
  if (!raw.trim()) return { ok: false, error: "Mobile number is required." };
  const p = normalizePhMobile(raw);
  if (!p) return { ok: false, error: "Enter a Philippine mobile number, like 0917 123 4567." };
  if (isFakePhMobile(p)) return { ok: false, error: "Enter your real mobile number." };
  return { ok: true, value: p };
}

export function formatPhMobile(p: string | null | undefined): string {
  if (!p) return "";
  const m = /^\+63(9\d{2})(\d{3})(\d{4})$/.exec(p);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : p;
}

export type PhoneStatus = "unconfirmed" | "confirmed" | "wrong";

export function isPhoneStatus(v: unknown): v is PhoneStatus {
  return v === "unconfirmed" || v === "confirmed" || v === "wrong";
}