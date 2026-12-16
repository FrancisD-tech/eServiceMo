export type BookingStatus =
  | "requested"
  | "survey_scheduled"
  | "quoted"
  | "awaiting_down_payment"
  | "down_payment_review"
  | "ready_to_schedule"
  | "declined"
  | "cancelled";

export const OPEN_STATUSES: BookingStatus[] = [
  "requested",
  "survey_scheduled",
  "quoted",
  "awaiting_down_payment",
  "down_payment_review",
  "ready_to_schedule",
];

type Tone = "action" | "waiting" | "done" | "closed";

// label: short badge text. customerNext / businessNext: what happens now, for each side.
export const STATUS_INFO: Record<
  BookingStatus,
  { label: string; tone: Tone; customerTone: Tone; businessTone: Tone; customerNext: string; businessNext: string }
> = {
  requested: {
    label: "Request sent",
    tone: "waiting",
    customerTone: "waiting",
    businessTone: "action",
    customerNext: "The business is reviewing your request. You will get a quotation or a visit schedule.",
    businessNext: "New request. Send a quotation, schedule a visit, or decline it.",
  },
  survey_scheduled: {
    label: "Site visit scheduled",
    tone: "waiting",
    customerTone: "waiting",
    businessTone: "action",
    customerNext: "The business will visit to check the job, then send you a quotation.",
    businessNext: "Visit the site, then send the quotation.",
  },
  quoted: {
    label: "Quotation sent",
    tone: "action",
    customerTone: "action",
    businessTone: "waiting",
    customerNext: "Check the quotation and accept or decline it.",
    businessNext: "Waiting for the customer to accept the quotation.",
  },
  awaiting_down_payment: {
    label: "Waiting for down payment",
    tone: "action",
    customerTone: "action",
    businessTone: "waiting",
    customerNext: "Pay the down payment and upload the receipt.",
    businessNext: "Waiting for the customer's down payment.",
  },
  down_payment_review: {
    label: "Payment being checked",
    tone: "waiting",
    customerTone: "waiting",
    businessTone: "action",
    customerNext: "The business is checking your payment.",
    businessNext: "Check the receipt against your GCash, Maya or bank account.",
  },
  ready_to_schedule: {
    label: "Confirmed",
    tone: "done",
    customerTone: "done",
    businessTone: "action",
    customerNext: "Your booking is confirmed. The business will set the work schedule and crew.",
    businessNext: "Confirmed. Set the schedule and crew (coming in the next update).",
  },
  declined: {
    label: "Declined",
    tone: "closed",
    customerTone: "closed",
    businessTone: "closed",
    customerNext: "The business declined this request.",
    businessNext: "You declined this request.",
  },
  cancelled: {
    label: "Cancelled",
    tone: "closed",
    customerTone: "closed",
    businessTone: "closed",
    customerNext: "This booking was cancelled.",
    businessNext: "The customer cancelled this booking.",
  },
};

export function isBookingStatus(v: string): v is BookingStatus {
  return v in STATUS_INFO;
}

export const TONE_CLASS: Record<Tone, string> = {
  action: "bg-[var(--carbon)] text-[var(--ink)]",
  waiting: "bg-[var(--glass)] text-[var(--ink)] ring-1 ring-[var(--rule)]",
  done: "bg-[var(--teal)] text-white",
  closed: "bg-white text-[var(--ink)] ring-1 ring-[var(--rule)]",
};

export const EVENT_LABEL: Record<string, string> = {
  requested: "Request sent",
  survey_scheduled: "Site visit scheduled",
  survey_moved: "Site visit moved",
  quoted: "Quotation sent",
  quote_revised: "Quotation updated",
  quote_accepted: "Quotation accepted",
  quote_declined: "Quotation declined",
  declined: "Request declined by the business",
  cancelled: "Cancelled by the customer",
  payment_sent: "Down payment receipt sent",
  payment_confirmed: "Payment confirmed",
  payment_rejected: "Payment not accepted",
};

export function formatRef(refNo: number): string {
  return `ESM-${String(refNo).padStart(6, "0")}`;
}

const MANILA = "Asia/Manila";

export function formatDateLong(isoDate: string): string {
  // isoDate is "YYYY-MM-DD"; noon UTC keeps it on the same day in Manila.
  return new Intl.DateTimeFormat("en-PH", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: MANILA }).format(
    new Date(`${isoDate}T12:00:00Z`)
  );
}

export function formatTime12(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: MANILA }).format(new Date(iso));
}

// Today's date in Manila as "YYYY-MM-DD".
export function manilaToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: MANILA, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// 0 = Sunday ... 6 = Saturday, for a "YYYY-MM-DD" date.
export function dayOfWeek(isoDate: string): number {
  return new Date(`${isoDate}T12:00:00Z`).getUTCDay();
}