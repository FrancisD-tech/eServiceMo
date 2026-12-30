import { EVENT_LABEL } from "@/lib/bookings/status";

export type Notification = {
  id: number;
  title: string;
  subject: string | null;
  note: string | null;
  href: string;
  createdAt: string;
  unread: boolean;
};

const CUSTOMER: Record<string, string> = {
  id_sent: "Your ID was sent. We will check it soon",
  id_approved: "Your ID is approved. You can book now",
  id_rejected: "Your ID was not accepted. Please send it again",
  number_confirmed: "Your mobile number is confirmed",
  requested: "Your booking request was sent",
  survey_scheduled: "The business will visit first",
  survey_moved: "The visit was moved",
  quoted: "You received a quotation",
  quote_revised: "The quotation was updated",
  declined: "The business can't take your booking",
  payment_confirmed: "Your payment is confirmed",
  payment_rejected: "Your payment was not accepted",
  phone_wrong: "The business can't reach your number. Please update it",
  job_scheduled: "Your date is set",
  date_offered: "The business offers a new date. Please answer",
  date_kept: "Your date stays the same",
  crew_set: "Your crew is chosen",
  job_on_the_way: "The crew has left and is on the way to you",
  job_in_progress: "The crew has arrived and started the work",
  job_paused: "The job is paused",
  job_delayed: "There is a delay",
  job_done: "The work is finished",
  job_delivered: "Your food was delivered",
  charge_added: "Extra charge. Please agree or refuse",
  charge_removed: "An extra charge was removed",
  bill_sent: "Your final bill is ready",
  job_completed: "Finished and fully paid. Thank you",
  account_suspended: "Your account is suspended. See how to come back",
  review_refused: "Not yet. Please read the answer to your request",
  account_restored: "Your account is active again",
  booking_on_hold: "On hold: this business is suspended. You can wait or cancel",
  booking_resumed: "The business is back. Your booking can continue",
};

const OWNER: Record<string, string> = {
  permit_sent: "Your business permit was sent. We will check it soon",
  permit_approved: "Your permit is approved. Customers can book you now",
  permit_rejected: "Your permit was not accepted. Please send it again",
  requested: "New booking request",
  quote_accepted: "The customer accepted your quotation",
  quote_declined: "The customer declined your quotation",
  cancelled: "The customer cancelled",
  payment_sent: "Down payment receipt to check",
  balance_sent: "Balance receipt to check",
  date_accepted: "The customer accepted the new date",
  date_refused: "The customer can't on the new date",
  charge_agreed: "The customer agreed to the extra charge",
  charge_refused: "The customer refused the extra charge",
  rated: "You received a rating",
  rating_changed: "A customer changed their rating",
  account_suspended: "Your business is suspended. See how to come back",
  review_refused: "Not yet. Please read the answer to your request",
  permit_expiring: "Your business permit expires soon. Please renew it",
  permit_expired: "Your business permit has expired. Upload the renewed one",
  permit_overdue: "Your renewal is late. Your business may be suspended",
  account_restored: "Your business is active again. Customers can book you",
};

const ADMIN: Record<string, string> = {
  id_waiting: "New customer ID to check",
  permit_waiting: "New business permit to check",
  permit_expiring: "A business permit expires soon",
  permit_expired: "A business permit has expired",
  permit_overdue: "Permit not renewed in time. Please check",
  review_asked: "A suspended account asks to come back",
};

export function notificationTitle(role: string, kind: string): string {
  const words = role === "admin" ? ADMIN : role === "customer" ? CUSTOMER : OWNER;
  // a new kind without words yet still shows its booking label
  return words[kind] ?? EVENT_LABEL[kind] ?? "New update";
}