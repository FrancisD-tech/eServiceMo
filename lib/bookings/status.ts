export type BookingStatus =
  | "requested"
  | "survey_scheduled"
  | "quoted"
  | "awaiting_down_payment"
  | "down_payment_review"
  | "ready_to_schedule"
  | "scheduled"
  | "on_the_way"
  | "in_progress"
  | "paused"
  | "done"
  | "balance_due"
  | "balance_review"
  | "completed"
  | "declined"
  | "cancelled";

export const OPEN_STATUSES: BookingStatus[] = [
  "requested",
  "survey_scheduled",
  "quoted",
  "awaiting_down_payment",
  "down_payment_review",
  "ready_to_schedule",
  "scheduled",
  "on_the_way",
  "in_progress",
  "paused",
  "done",
  "balance_due",
  "balance_review",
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
    customerNext: "Your booking is confirmed. The business will set the date.",
    businessNext: "Confirmed. Set the date and time.",
  },
  scheduled: {
    label: "Date set",
    tone: "done",
    customerTone: "done",
    businessTone: "action",
    customerNext: "The date is set and the business is preparing. We will tell you when the crew leaves.",
    businessNext: "Get ready for the job. Tap the button only when your crew leaves.",
  },
  on_the_way: {
    label: "Crew on the way",
    tone: "done",
    customerTone: "done",
    businessTone: "action",
    customerNext: "The crew has left and is on the way to you.",
    businessNext: "Your crew is on the way. Tap the button when they arrive.",
  },
  in_progress: {
    label: "Work started",
    tone: "done",
    customerTone: "done",
    businessTone: "action",
    customerNext: "The crew has arrived and the work has started.",
    businessNext: "Your crew is working. Tap the button when the work is finished.",
  },
  paused: {
    label: "Paused",
    tone: "waiting",
    customerTone: "waiting",
    businessTone: "action",
    customerNext: "The job is paused. The business will offer a date to continue.",
    businessNext: "Offer the customer a date to continue.",
  },
  done: {
    label: "Done",
    tone: "done",
    customerTone: "waiting",
    businessTone: "action",
    customerNext: "The work is finished. The business is preparing your final bill.",
    businessNext: "Add any extra charges, then send the final bill.",
  },
  balance_due: {
    label: "Waiting for balance",
    tone: "action",
    customerTone: "action",
    businessTone: "waiting",
    customerNext: "Pay the balance and upload the receipt, or pay the business in cash.",
    businessNext: "Waiting for the balance. If the customer paid in cash, record it.",
  },
  balance_review: {
    label: "Balance being checked",
    tone: "waiting",
    customerTone: "waiting",
    businessTone: "action",
    customerNext: "The business is checking your payment.",
    businessNext: "Check the receipt against your GCash, Maya or bank account.",
  },
  completed: {
    label: "Completed",
    tone: "closed",
    customerTone: "done",
    businessTone: "done",
    customerNext: "Finished and fully paid. Thank you for booking.",
    businessNext: "Finished and fully paid.",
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
  balance_sent: "Balance receipt sent",
  payment_confirmed: "Payment confirmed",
  payment_rejected: "Payment not accepted",
  job_scheduled: "Date set",
  date_offered: "New date offered",
  date_accepted: "New date accepted",
  date_refused: "New date refused",
  date_kept: "Current date kept",
  crew_set: "Crew chosen",
  crew_cleared: "Crew removed",
  job_on_the_way: "Crew on the way",
  job_in_progress: "Crew arrived, work started",
  job_paused: "Job paused",
  job_delayed: "Delay reported",
  job_done: "Work finished",
  job_delivered: "Food delivered",
  charge_added: "Extra charge added",
  charge_removed: "Extra charge removed",
  charge_agreed: "Extra charge agreed",
  charge_refused: "Extra charge refused",
  bill_sent: "Final bill sent",
  cash_received: "Balance paid in cash",
  job_completed: "Completed",
  rated: "Rated by the customer",
  rating_changed: "Rating changed by the customer",
  phone_confirmed: "Customer's number confirmed by the business",
  phone_wrong: "Customer's number marked wrong by the business",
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

// "Dec 26, 2026"
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: MANILA }).format(new Date(iso));
}

// A suspended business: bookings with no payment sent yet wait until it is back.
// Must match guard_suspended() in migration 020.
export function isOnHold(status: BookingStatus, businessSuspended: boolean): boolean {
  return businessSuspended && ["requested", "survey_scheduled", "quoted", "awaiting_down_payment"].includes(status);
}