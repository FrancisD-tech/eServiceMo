export type Policies = {
  downPaymentPercent: number;
  paymentInstructions: string | null;
  workingDays: number[]; // 0 = Sunday ... 6 = Saturday
  opensAt: string; // "08:00"
  closesAt: string; // "17:00"
  overtimePolicy: string | null;
  reschedulePolicy: string | null;
  cancellationPolicy: string | null;
  otherPolicy: string | null;
  // transport fee = base + km x rate (0 and 0 = the business tells you)
  transportBaseFee: number;
  transportPerKm: number;
  // overtime: amount per hour, or one fixed amount; null = not set
  overtimeAmount: number | null;
  overtimeUnit: "hour" | "fixed" | null;
  // most persons in one menu booking (beauty)
  maxPersons: number;
};

export const DEFAULT_POLICIES: Policies = {
  downPaymentPercent: 0,
  paymentInstructions: null,
  workingDays: [1, 2, 3, 4, 5, 6],
  opensAt: "08:00",
  closesAt: "17:00",
  overtimePolicy: null,
  reschedulePolicy: null,
  cancellationPolicy: null,
  otherPolicy: null,
  transportBaseFee: 0,
  transportPerKm: 0,
  overtimeAmount: null,
  overtimeUnit: null,
  maxPersons: 5,
};

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// [1,2,3,4,5,6] -> "Mon to Sat"; [1,3,5] -> "Mon, Wed, Fri"
export function formatWorkingDays(days: number[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  if (sorted.length === 7) return "Every day";
  const consecutive = sorted.length > 2 && sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1);
  if (consecutive) return `${DAY_SHORT[sorted[0]]} to ${DAY_SHORT[sorted[sorted.length - 1]]}`;
  return sorted.map((d) => DAY_SHORT[d]).join(", ");
}

// Postgres gives "08:00:00"; forms use "08:00".
export function hhmm(t: string | null | undefined, fallback: string): string {
  return typeof t === "string" && /^\d{2}:\d{2}/.test(t) ? t.slice(0, 5) : fallback;
}

type PolicyRow = {
  down_payment_percent: number | null;
  payment_instructions: string | null;
  working_days: number[] | null;
  opens_at: string | null;
  closes_at: string | null;
  overtime_policy: string | null;
  reschedule_policy: string | null;
  cancellation_policy: string | null;
  other_policy: string | null;
  transport_base_fee?: number | string | null;
  transport_per_km?: number | string | null;
  overtime_amount?: number | string | null;
  overtime_unit?: string | null;
  max_persons?: number | null;
};

export const POLICY_COLUMNS =
  "down_payment_percent, payment_instructions, working_days, opens_at, closes_at, overtime_policy, reschedule_policy, cancellation_policy, other_policy, transport_base_fee, transport_per_km, overtime_amount, overtime_unit, max_persons";

export function policiesFromRow(row: PolicyRow | null | undefined): Policies {
  if (!row) return DEFAULT_POLICIES;
  return {
    downPaymentPercent: row.down_payment_percent ?? 0,
    paymentInstructions: row.payment_instructions,
    workingDays: row.working_days?.length ? row.working_days : DEFAULT_POLICIES.workingDays,
    opensAt: hhmm(row.opens_at, DEFAULT_POLICIES.opensAt),
    closesAt: hhmm(row.closes_at, DEFAULT_POLICIES.closesAt),
    overtimePolicy: row.overtime_policy,
    reschedulePolicy: row.reschedule_policy,
    cancellationPolicy: row.cancellation_policy,
    otherPolicy: row.other_policy,
    transportBaseFee: Number(row.transport_base_fee ?? 0),
    transportPerKm: Number(row.transport_per_km ?? 0),
    overtimeAmount: row.overtime_amount === null || row.overtime_amount === undefined ? null : Number(row.overtime_amount),
    overtimeUnit: row.overtime_unit === "hour" || row.overtime_unit === "fixed" ? row.overtime_unit : null,
    maxPersons: row.max_persons ?? DEFAULT_POLICIES.maxPersons,
  };
}

// Straight-line km between two pins. Only an estimate; roads are longer.
export function straightKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(h)) * 100) / 100;
}

// Same formula as create_menu_booking in the database. null = no estimate.
export function transportEstimate(p: Policies, from: { lat: number; lng: number } | null, to: { lat: number; lng: number } | null): { km: number; fee: number } | null {
  if (!from || !to || (p.transportBaseFee <= 0 && p.transportPerKm <= 0)) return null;
  const km = straightKm(from, to);
  return { km, fee: Math.round((p.transportBaseFee + km * p.transportPerKm) * 100) / 100 };
}

// start times every 30 minutes, from opening until 30 minutes before closing
export function timeSlots(opensAt: string, closesAt: string): string[] {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const out: string[] = [];
  const first = Math.ceil(toMin(opensAt) / 30) * 30;
  for (let m = first; m < toMin(closesAt); m += 30) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  }
  return out;
}