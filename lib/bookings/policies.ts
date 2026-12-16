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
};

export const POLICY_COLUMNS =
  "down_payment_percent, payment_instructions, working_days, opens_at, closes_at, overtime_policy, reschedule_policy, cancellation_policy, other_policy";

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
  };
}