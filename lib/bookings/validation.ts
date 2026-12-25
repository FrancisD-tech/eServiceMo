import { checkAnyAddress, type FieldErrors, type Validated } from "@/lib/auth/validation";
import { parsePin, type Pin } from "@/lib/geo";
import type { Policies } from "@/lib/bookings/policies";
import { addDays, dayOfWeek, manilaToday } from "@/lib/bookings/status";
import { MAX_DISH_QTY, MAX_GUESTS, type CateringPicks, type DishPick } from "@/lib/catering";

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

// when and where (shared by both booking forms)
type WhenWhere = {
  preferredDate: string;
  preferredTime: string;
  barangay: string;
  addressLine: string;
  municipality: string;
  province: string;
  pin: Pin | null;
  landmark: string | null;
  siteNotes: string | null;
};

export const BOOKING_DAYS_AHEAD = 90;

function checkWhenWhere(b: Record<string, unknown>, policies: Policies, errors: FieldErrors, now: Date): WhenWhere {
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

  // the job site can be anywhere
  const { barangay, municipality, province } = checkAnyAddress(b, errors);
  const pin = parsePin(b.latitude, b.longitude, "anywhere");
  if (pin === "invalid") errors.pin = "The map pin is not valid. Pin it again or remove it.";

  const addressLine = clean(str(b.addressLine));
  if (addressLine.length < 2) errors.addressLine = "Enter the street, purok or house number.";
  else if (addressLine.length > 200) errors.addressLine = "Keep it to 200 characters or fewer.";

  const landmark = clean(str(b.landmark));
  if (landmark.length > 120) errors.landmark = "Keep it to 120 characters or fewer.";

  const siteNotes = str(b.siteNotes).trim();
  if (siteNotes.length > 300) errors.siteNotes = "Keep it to 300 characters or fewer.";

  return {
    preferredDate,
    preferredTime,
    barangay,
    addressLine,
    municipality,
    province,
    pin: pin === "invalid" ? null : pin,
    landmark: landmark || null,
    siteNotes: siteNotes || null,
  };
}

// booking request (customer, one service)
export type BookingRequestInput = WhenWhere & { serviceId: string; details: string };

export function validateBookingRequest(body: unknown, policies: Policies, now = new Date()): Validated<BookingRequestInput> {
  const b = rec(body);
  const errors: FieldErrors = {};

  const serviceId = str(b.serviceId);
  if (!/^[0-9a-f-]{36}$/i.test(serviceId)) errors.serviceId = "Choose a service.";

  const where = checkWhenWhere(b, policies, errors, now);

  const details = str(b.details).trim();
  if (details.length < 10) errors.details = "Describe the job in at least 10 characters.";
  else if (details.length > 1000) errors.details = "Keep it to 1000 characters or fewer.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { ...where, serviceId, details } };
}

// menu booking (customer, beauty): persons, each with their services
// body.persons = [{ label, serviceIds: [...] }, ...]
export type MenuPerson = { position: number; label: string | null; serviceIds: string[] };
export type MenuBookingInput = WhenWhere & { establishmentId: string; persons: MenuPerson[]; notes: string };

export const MAX_SERVICES_PER_PERSON = 10;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateMenuBooking(body: unknown, policies: Policies, now = new Date()): Validated<MenuBookingInput> {
  const b = rec(body);
  const errors: FieldErrors = {};

  const establishmentId = str(b.establishmentId);
  if (!UUID_RE.test(establishmentId)) errors.establishmentId = "Choose a business.";

  const raw = Array.isArray(b.persons) ? b.persons : [];
  if (raw.length < 1) errors.persons = "Add at least one person.";
  else if (raw.length > policies.maxPersons) errors.persons = `This business takes up to ${policies.maxPersons} persons per booking.`;

  const persons: MenuPerson[] = raw.slice(0, 10).map((r, i) => {
    const p = rec(r);
    const label = clean(str(p.label));
    if (label.length > 40) errors[`persons.${i}.label`] = "Keep the name to 40 characters or fewer.";
    const ids = Array.isArray(p.serviceIds) ? p.serviceIds.filter((x): x is string => typeof x === "string") : [];
    const unique = [...new Set(ids)];
    if (unique.length === 0) errors[`persons.${i}.services`] = "Pick at least one service for this person.";
    else if (unique.length > MAX_SERVICES_PER_PERSON) errors[`persons.${i}.services`] = `Pick up to ${MAX_SERVICES_PER_PERSON} services per person.`;
    else if (unique.some((x) => !UUID_RE.test(x)) || unique.length !== ids.length) errors[`persons.${i}.services`] = "Pick the services again.";
    return { position: i + 1, label: label || null, serviceIds: unique };
  });

  const where = checkWhenWhere(b, policies, errors, now);

  const notes = str(b.notes).trim();
  if (notes.length > 1000) errors.notes = "Keep it to 1000 characters or fewer.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { ...where, establishmentId, persons, notes } };
}
// catering booking (customer): guests, a package and/or dishes, add-ons
// body = { establishmentId, guests, occasion, packageId, dishes: [{ serviceId, size, qty }], addonIds,
//          wantsCrew, wantsDecor, decorNotes, ...when/where, notes }
export type CateringBookingInput = WhenWhere & {
  establishmentId: string;
  guests: number;
  occasion: string;
  picks: CateringPicks;
  // null when the business doesn't offer it
  wantsCrew: boolean | null;
  wantsDecor: boolean | null;
  decorNotes: string | null;
  notes: string;
};

export function validateCateringBooking(body: unknown, policies: Policies, now = new Date()): Validated<CateringBookingInput> {
  const b = rec(body);
  const errors: FieldErrors = {};

  const establishmentId = str(b.establishmentId);
  if (!UUID_RE.test(establishmentId)) errors.establishmentId = "Choose a business.";

  const guestsText = String(b.guests ?? "").trim();
  const guests = /^\d+$/.test(guestsText) ? Number(guestsText) : NaN;
  if (!guestsText) errors.guests = "How many guests?";
  else if (!Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS) errors.guests = `Enter a whole number from 1 to ${MAX_GUESTS}.`;

  const occasion = clean(str(b.occasion));
  if (!occasion) errors.occasion = "Choose the occasion.";
  else if (occasion.length > 60) errors.occasion = "Keep it to 60 characters or fewer.";

  const wantsCrew = typeof b.wantsCrew === "boolean" ? b.wantsCrew : null;
  const wantsDecor = typeof b.wantsDecor === "boolean" ? b.wantsDecor : null;
  const decorNotes = str(b.decorNotes).trim();
  if (decorNotes.length > 300) errors.decorNotes = "Keep it to 300 characters or fewer.";

  const packageId = b.packageId === null || b.packageId === undefined || b.packageId === "" ? null : str(b.packageId);
  if (packageId !== null && !UUID_RE.test(packageId)) errors.food = "Choose the package again.";

  const rawDishes = Array.isArray(b.dishes) ? b.dishes : [];
  const dishes: DishPick[] = [];
  const seen = new Set<string>();
  for (const r of rawDishes.slice(0, 41)) {
    const d = rec(r);
    const serviceId = str(d.serviceId);
    const size = d.size === null || d.size === undefined || d.size === "" ? null : Number(d.size);
    const qty = Number(d.qty);
    if (!UUID_RE.test(serviceId) || (size !== null && (!Number.isInteger(size) || size < 0 || size > 7))) {
      errors.dishes = "Pick the dishes again.";
      continue;
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_DISH_QTY) {
      errors.dishes = `Order 1 to ${MAX_DISH_QTY} of each dish.`;
      continue;
    }
    const key = `${serviceId}:${size}`;
    if (seen.has(key)) {
      errors.dishes = "Pick the dishes again.";
      continue;
    }
    seen.add(key);
    dishes.push({ serviceId, size, qty });
  }
  if (rawDishes.length > 40) errors.dishes = "Up to 40 different dishes per booking.";

  const rawAddons = Array.isArray(b.addonIds) ? b.addonIds : [];
  const addonIds = [...new Set(rawAddons.filter((x): x is string => typeof x === "string"))];
  if (addonIds.length !== rawAddons.length || addonIds.some((x) => !UUID_RE.test(x)) || addonIds.length > 20) errors.addons = "Pick the add-ons again.";

  if (!packageId && dishes.length === 0 && !errors.dishes) errors.food = "Choose a package or at least one dish.";

  const where = checkWhenWhere(b, policies, errors, now);

  const notes = str(b.notes).trim();
  if (notes.length > 1000) errors.notes = "Keep it to 1000 characters or fewer.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { ...where, establishmentId, guests, occasion, picks: { packageId, dishes, addonIds }, wantsCrew, wantsDecor, decorNotes: wantsDecor && decorNotes ? decorNotes : null, notes } };
}

// policies (owner)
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

  // money fields: blank = 0 (or "not set" for overtime)
  const money = (key: string, max: number): number | null => {
    const t = String(b[key] ?? "").replace(/[,\s₱]/g, "");
    if (t === "") return null;
    const n = Number(t);
    if (!Number.isFinite(n) || n < 0 || n > max || !/^\d+(\.\d{1,2})?$/.test(t)) {
      errors[key] = `Enter an amount from 0 to ${max.toLocaleString("en-PH")}.`;
      return null;
    }
    return n;
  };
  const transportBaseFee = money("transportBaseFee", 100000) ?? 0;
  const transportPerKm = money("transportPerKm", 10000) ?? 0;
  const overtimeAmount = money("overtimeAmount", 1000000);
  const overtimeUnit = b.overtimeUnit === "hour" || b.overtimeUnit === "fixed" ? b.overtimeUnit : null;
  if (overtimeAmount !== null && !overtimeUnit) errors.overtimeUnit = "Choose per hour or a fixed amount.";

  const maxPersons = b.maxPersons === undefined || b.maxPersons === "" ? 5 : Number(b.maxPersons);
  if (!Number.isInteger(maxPersons) || maxPersons < 1 || maxPersons > 10) errors.maxPersons = "Enter a whole number from 1 to 10.";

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
      transportBaseFee,
      transportPerKm,
      overtimeAmount,
      overtimeUnit: overtimeAmount === null ? null : overtimeUnit,
      maxPersons,
    },
  };
}

// business actions on a booking
export type QuoteItem = { label: string; amount: number };
export type QuoteInput = { items: QuoteItem[]; note: string | null; durationMinutes: number; validDays: number; downPaymentPercent: number | null };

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

  // not sent = use the policy %
  let downPaymentPercent: number | null = null;
  if (b.downPaymentPercent !== undefined && b.downPaymentPercent !== null) {
    const pct = Number(b.downPaymentPercent);
    if (b.downPaymentPercent === "" || !Number.isInteger(pct) || pct < 0 || pct > 100) errors.downPaymentPercent = "Enter a whole number from 0 to 100.";
    else downPaymentPercent = pct;
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { items, note: note || null, durationMinutes: Math.round(hours * 60), validDays, downPaymentPercent } };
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
  // Manila is always UTC+8
  return { ok: true, value: { surveyAt: `${date}T${time}:00+08:00`, note: note || null } };
}

export function validateReason(body: unknown, key = "reason", min = 5): Validated<{ reason: string }> {
  const reason = str(rec(body)[key]).trim();
  if (reason.length < min) return { ok: false, errors: { [key]: `Give a reason (at least ${min} characters).` } };
  if (reason.length > 300) return { ok: false, errors: { [key]: "Keep it to 300 characters or fewer." } };
  return { ok: true, value: { reason } };
}

// payment (customer)
export const PAYMENT_METHODS = [
  { value: "gcash", label: "GCash" },
  { value: "maya", label: "Maya" },
  { value: "bank", label: "Bank transfer" },
  { value: "other", label: "Other" },
] as const;

export function paymentMethodLabel(v: string): string {
  return PAYMENT_METHODS.find((m) => m.value === v)?.label ?? (v === "cash" ? "Cash" : v);
}

// balance: the last payment, always the full balance
export function validatePaymentFields(form: { method: string; referenceNo: string; amount: string }, minAmount: number, maxAmount: number, balance = false) {
  const errors: FieldErrors = {};
  if (!PAYMENT_METHODS.some((m) => m.value === form.method)) errors.method = "Choose how you paid.";
  const ref = form.referenceNo.replace(/\s/g, "").toUpperCase();
  if (ref.length < 4 || ref.length > 40 || !/^[A-Z0-9-]+$/.test(ref)) errors.referenceNo = "Enter the reference number shown on the receipt.";
  const amountText = form.amount.replace(/[,\s₱]/g, "");
  const amount = Number(amountText);
  if (!amountText || !Number.isFinite(amount) || !/^\d+(\.\d{1,2})?$/.test(amountText)) errors.amount = "Enter the amount you paid.";
  else if (balance && amount !== minAmount) errors.amount = "Pay the full balance.";
  else if (amount < minAmount) errors.amount = "The amount is less than the down payment.";
  else if (amount > maxAmount) errors.amount = "The amount is more than the quotation total.";
  return { errors, value: { method: form.method, referenceNo: ref, amount } };
}