// Catering quotation rules. Kept apart from the other trades on purpose,
// so changing their quotation never changes catering.
// Donbadon takes a partial payment first, so a catering quote always has a
// down payment from 1% to 100% (other trades can use 0% = pay after the job).
import type { FieldErrors, Validated } from "@/lib/auth/validation";
import { validateQuote, type QuoteInput } from "@/lib/bookings/validation";

export const CATERING_DP_MIN = 1;
export const CATERING_DP_MAX = 100;
export const CATERING_DP_MESSAGE = `Enter a whole number from ${CATERING_DP_MIN} to ${CATERING_DP_MAX}.`;
export const CATERING_DP_ZERO_MESSAGE = "Please input correct downpayment.";

// what's wrong with the typed %, or "" if it's fine
// a number that starts with zero (030, 05, 0) is refused, not turned into 30
export function cateringDownPaymentError(raw: unknown): string {
  const text = typeof raw === "number" ? String(raw) : typeof raw === "string" ? raw.trim() : "";
  if (/^0/.test(text)) return CATERING_DP_ZERO_MESSAGE;
  return cateringDownPayment(raw) === null ? CATERING_DP_MESSAGE : "";
}

// "30" -> 30, anything else -> null
export function cateringDownPayment(raw: unknown): number | null {
  const text = typeof raw === "number" ? String(raw) : typeof raw === "string" ? raw.trim() : "";
  if (!/^[1-9]\d{0,2}$/.test(text)) return null;
  const n = Number(text);
  return n >= CATERING_DP_MIN && n <= CATERING_DP_MAX ? n : null;
}

// Same as the other trades, except the down payment must be sent and be 1 to 100.
export function validateCateringQuote(body: unknown): Validated<QuoteInput & { downPaymentPercent: number }> {
  const base = validateQuote(body);
  const errors: FieldErrors = base.ok ? {} : { ...base.errors };
  const raw = (body as { downPaymentPercent?: unknown } | null)?.downPaymentPercent;
  const pct = cateringDownPayment(raw);
  if (pct === null) errors.downPaymentPercent = cateringDownPaymentError(raw);
  if (errors.durationHours) errors.durationHours = "Enter how long your staff are at the event, from 0.25 to 720 hours.";
  if (!base.ok || pct === null) return { ok: false, errors };
  return { ok: true, value: { ...base.value, downPaymentPercent: pct } };
}