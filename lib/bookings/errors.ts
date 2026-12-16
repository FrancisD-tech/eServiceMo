import { failure } from "@/lib/http";

// The database functions stop with short codes (see migration 008). This turns
// them into answers people can act on.
const KNOWN: Record<string, { status: number; message: string; field?: string }> = {
  not_allowed: { status: 403, message: "Your account can't do this." },
  not_found: { status: 404, message: "That booking was not found." },
  id_not_verified: { status: 403, message: "Verify your ID first. Go to Profile to upload it." },
  service_unavailable: { status: 409, message: "This service is no longer offered. Choose another one." },
  bad_date: { status: 400, message: "Choose a date from today up to 90 days ahead.", field: "preferredDate" },
  closed_day: { status: 400, message: "The business is closed on that day. Choose another date.", field: "preferredDate" },
  closed_time: { status: 400, message: "Choose a time within the business hours.", field: "preferredTime" },
  time_passed: { status: 400, message: "That time has already passed today. Choose a later time.", field: "preferredTime" },
  too_many_open: { status: 429, message: "You have 10 open requests. Wait for some to finish or cancel one first." },
  too_many_photos: { status: 400, message: "Add up to 3 photos.", field: "photos" },
  bad_photo_path: { status: 400, message: "A photo could not be saved. Please try again." },
  wrong_status: { status: 409, message: "This booking has already moved to another step. Refresh the page." },
  survey_first: { status: 409, message: "This service needs a site visit first. Schedule the visit, and send the quotation after it." },
  bad_items: { status: 400, message: "Check the quotation lines.", field: "items" },
  bad_duration: { status: 400, message: "Enter the hours of work.", field: "durationHours" },
  bad_valid_days: { status: 400, message: "Enter how many days the quotation is valid.", field: "validDays" },
  reason_required: { status: 400, message: "Give a reason (at least 5 characters).", field: "reason" },
  quote_expired: { status: 409, message: "This quotation has expired. Ask the business for a new one." },
  bad_amount: { status: 400, message: "The amount must be at least the down payment and at most the total.", field: "amount" },
  bad_reference: { status: 400, message: "Enter the reference number shown on the receipt.", field: "referenceNo" },
  bad_receipt_path: { status: 400, message: "The receipt could not be saved. Please try again." },
  reference_used: { status: 409, message: "This reference number was already used for another payment.", field: "referenceNo" },
  bad_decision: { status: 400, message: "Choose confirm or reject." },
};

export function rpcFailure(error: { message?: string; code?: string } | null, logTag: string) {
  const code = (error?.message ?? "").trim();
  const known = KNOWN[code];
  if (known) {
    return failure(known.status, code, known.message, known.field ? { [known.field]: known.message } : undefined);
  }
  console.error(`[${logTag}]`, error?.code, error?.message);
  if (error?.code === "PGRST202" || error?.code === "42883" || error?.code === "42P01") {
    return failure(500, "missing_migration", "The server is missing an update (migration 008). Please tell the administrator.");
  }
  if (error?.code === "23514") return failure(400, "validation_failed", "Some details are too long or too short. Check the form.");
  return failure(500, "server_error", "Something went wrong. Please try again.");
}