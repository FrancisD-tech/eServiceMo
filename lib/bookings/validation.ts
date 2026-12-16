import type { FieldErrors, Validated } from "@/lib/auth/validation";
import { resolveBarangay } from "@/lib/locations";
import type { Policies } from "@/lib/bookings/policies";
import { addDays, dayOfWeek, manilaToday } from "@/lib/bookings/status";

function rec(body: unknown): Record<string, unknown> {
  return body !== null && typeof body === "object" ? (body as Record<string, unknown>) : {};
}
function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}
function clean(v: string): string {
  return v.trim().replace(/\s+/g, " ");
}
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// ---------- Booking request (customer) ----------
export type BookingRequestInput = {
  serviceId: string;
  preferredDate: string;
  preferredTime: string;
  barangay: string;
  addressLine: string;
  landmark: string | null;
  details: string;
  siteNotes: string | null;
};

export const BOOKING_DAYS_AHEAD = 90;

export function validateBookingRequest(body: unknown, policies: Policies, now = new Date()): Validated<BookingRequestInput> {
  const b = rec(body);
  const errors: FieldErrors = {};

  const serviceId = str(b.serviceId);
  if (!/^[0-9a-f-]{36}$/i.test(serviceId)) errors.serviceId = "Choose a service.";

  const today = manilaToday(now);
  const preferredDate = str(b.preferredDate);
  if (!DATE_RE.test(preferredDate)) errors.preferredDate = "Choose a date.";
  else if (preferredDate < today) errors.preferredDate = "Choose today or a later date.";
  else if (preferredDate > addDays(today, BOOKING_DAYS_AHEAD)) errors.preferredDate = `Choose a date within ${BOOKING_DAYS_AHEAD} days.`;
  else if (!policies.workingDays.includes(dayOfWeek(preferredDate))) errors.preferredDate = "The business is closed on that day. Choose another date.";

  const preferredTime = str(b.preferredTime);
  if (!TIME_RE.test(preferredTime)) errors.preferredTime = "Choose a time.";
  else if (preferredTime < policies.opensAt || preferredTime >= policies.closesAt) {
    errors.preferredTime = "Choose a time within the business hours.";
  }

  const barangayRaw = str(b.barangay);
  const barangay = resolveBarangay(barangayRaw);
  if (!barangayRaw.trim()) errors.barangay = "Barangay is required.";
  else if (!barangay) errors.barangay = "Choose a barangay of Ipil.";

  const addressLine = clean(str(b.addressLine));
  if (addressLine.length < 2) errors.addressLine = "Enter the street, purok or house number.";
  else if (addressLine.length > 200) errors.addressLine = "Keep it to 200 characters or fewer.";

  const landmark = clean(str(b.landmark));
  if (landmark.length > 120) errors.landmark = "Keep it to 120 characters or fewer.";

  const details = str(b.details).trim();
  if (details.length < 10) errors.details = "Describe the job in at least 10 characters.";
  else if (details.length > 1000) errors.details = "Keep it to 1000 characters or fewer.";

  const siteNotes = str(b.siteNotes).trim();
  if (siteNotes.length > 300) errors.siteNotes = "Keep it to 300 characters or fewer.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      serviceId,
      preferredDate,
      preferredTime,
      barangay: barangay!,
      addressLine,
      landmark: landmark || null,
      details,
      siteNotes: siteNotes || null,
    },
  };
}

// ---------- Policies (owner) ----------
export function validatePolicies(body: unknown): Validated<Policies> {
  const b = rec(body);
  const errors: FieldErrors = {};

  const pct = Number(b.downPaymentPercent);
  if (b.downPaymentPercent === "" || b.downPaymentPercent === undefined || !Number.isInteger(pct) || pct < 0 || pct > 100) {
    errors.downPaymentPercent = "Enter a whole number from 0 to 100.";
  }

  const days = Array.isArray(b.workingDays) ? b.workingDays.map(Number) : [];
  const workingDays = [...new Set(days)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort((a, b2) => a - b2);
  if (workingDays.length === 0 || workingDays.length !== days.length) errors.workingDays = "Choose at least one working day.";

  const opensAt = str(b.opensAt);
  const closesAt = str(b.closesAt);
  if (!TIME_RE.test(opensAt)) errors.opensAt = "Enter the opening time.";
  if (!TIME_RE.test(closesAt)) errors.closesAt = "Enter the closing time.";
  else if (TIME_RE.test(opensAt) && closesAt <= opensAt) errors.closesAt = "Closing time must be after opening time.";

  const text = (key: string, max: number) => {
    const v = str(b[key]).trim();
    if (v.length > max) errors[key] = `Keep it to ${max} characters or fewer.`;
    return v || null;
  };
  const paymentInstructions = text("paymentInstructions", 300);
  const overtimePolicy = text("overtimePolicy", 300);
  const reschedulePolicy = text("reschedulePolicy", 300);
  const cancellationPolicy = text("cancellationPolicy", 300);
  const otherPolicy = text("otherPolicy", 500);

  if (!errors.downPaymentPercent && pct > 0 && !paymentInstructions) {
    errors.paymentInstructions = "Tell customers where to send the down payment (e.g. GCash number and name).";
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      downPaymentPercent: pct,
      paymentInstructions,
      workingDays,
      opensAt,
      closesAt,
      overtimePolicy,
      reschedulePolicy,
      cancellationPolicy,
      otherPolicy,
    },
  };
}

// ---------- Business actions on a booking ----------
export type QuoteItem = { label: string; amount: number };
export type QuoteInput = { items: QuoteItem[]; note: string | null; durationMinutes: number; validDays: number };

export function validateQuote(body: unknown): Validated<QuoteInput> {
  const b = rec(body);
  const errors: FieldErrors = {};
  const rawItems = Array.isArray(b.items) ? b.items : [];
  const items: QuoteItem[] = [];
  if (rawItems.length === 0) errors.items = "Add at least one line.";
  if (rawItems.length > 20) errors.items = "Use 20 lines or fewer.";
  rawItems.slice(0, 20).forEach((raw, i) => {
    const r = rec(raw);
    const label = clean(str(r.label));
    const amountText = String(r.amount ?? "").replace(/[,\s₱]/g, "");
    const amount = Number(amountText);
    if (label.length < 2 || label.length > 80) errors[`items.${i}.label`] = "Describe this line (2 to 80 characters).";
    if (amountText === "" || !Number.isFinite(amount) || amount < 0 || amount > 1_000_000) {
      errors[`items.${i}.amount`] = "Enter an amount from 0 to 1,000,000.";
    } else if (!/^\d+(\.\d{1,2})?$/.test(amountText)) {
      errors[`items.${i}.amount`] = "Use at most 2 decimal places.";
    }
    items.push({ label, amount });
  });
  if (!errors.items && items.length && items.every((it) => it.amount === 0)) errors.items = "The total must be more than zero.";

  const hours = Number(b.durationHours);
  if (!Number.isFinite(hours) || hours < 0.25 || hours > 720) errors.durationHours = "Enter the hours of work, from 0.25 to 720.";

  const validDays = Number(b.validDays);
  if (!Number.isInteger(validDays) || validDays < 1 || validDays > 30) errors.validDays = "Enter 1 to 30 days.";

  const note = str(b.note).trim();
  if (note.length > 500) errors.note = "Keep it to 500 characters or fewer.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { items, note: note || null, durationMinutes: Math.round(hours * 60), validDays } };
}

export function validateSurvey(body: unknown): Validated<{ surveyAt: string; note: string | null }> {
  const b = rec(body);
  const errors: FieldErrors = {};
  const date = str(b.date);
  const time = str(b.time);
  if (!DATE_RE.test(date)) errors.surveyDate = "Choose the visit date.";
  if (!TIME_RE.test(time)) errors.surveyTime = "Choose the visit time.";
  const note = str(b.note).trim();
  if (note.length > 300) errors.surveyNote = "Keep it to 300 characters or fewer.";
  if (Object.keys(errors).length) return { ok: false, errors };
  // Manila is UTC+8 all year (no daylight saving).
  return { ok: true, value: { surveyAt: `${date}T${time}:00+08:00`, note: note || null } };
}

export function validateReason(body: unknown, key = "reason", min = 5): Validated<{ reason: string }> {
  const reason = str(rec(body)[key]).trim();
  if (reason.length < min) return { ok: false, errors: { [key]: `Give a reason (at least ${min} characters).` } };
  if (reason.length > 300) return { ok: false, errors: { [key]: "Keep it to 300 characters or fewer." } };
  return { ok: true, value: { reason } };
}

// ---------- Payment (customer) ----------
export const PAYMENT_METHODS = [
  { value: "gcash", label: "GCash" },
  { value: "maya", label: "Maya" },
  { value: "bank", label: "Bank transfer" },
  { value: "other", label: "Other" },
] as const;

export function paymentMethodLabel(v: string): string {
  return PAYMENT_METHODS.find((m) => m.value === v)?.label ?? v;
}

export function validatePaymentFields(form: { method: string; referenceNo: string; amount: string }, minAmount: number, maxAmount: number) {
  const errors: FieldErrors = {};
  if (!PAYMENT_METHODS.some((m) => m.value === form.method)) errors.method = "Choose how you paid.";
  const ref = form.referenceNo.replace(/\s/g, "").toUpperCase();
  if (ref.length < 4 || ref.length > 40 || !/^[A-Z0-9-]+$/.test(ref)) errors.referenceNo = "Enter the reference number shown on the receipt.";
  const amountText = form.amount.replace(/[,\s₱]/g, "");
  const amount = Number(amountText);
  if (!amountText || !Number.isFinite(amount) || !/^\d+(\.\d{1,2})?$/.test(amountText)) errors.amount = "Enter the amount you paid.";
  else if (amount < minAmount) errors.amount = "The amount is less than the down payment.";
  else if (amount > maxAmount) errors.amount = "The amount is more than the quotation total.";
  return { errors, value: { method: form.method, referenceNo: ref, amount } };
}