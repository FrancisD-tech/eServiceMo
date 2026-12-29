import { failure } from "@/lib/http";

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
  address_required: { status: 400, message: "Enter the town or city and the province.", field: "municipality" },
  pin_invalid: { status: 400, message: "The map pin is not valid. Pin it again or remove it.", field: "pin" },
  bad_persons: { status: 400, message: "Check the persons in this booking.", field: "persons" },
  too_many_persons: { status: 400, message: "Too many persons for one booking with this business.", field: "persons" },
  bad_down_payment: { status: 400, message: "Enter a down payment from 0 to 100%.", field: "downPaymentPercent" },
  bad_guests: { status: 400, message: "Enter how many guests, from 1 to 100.", field: "guests" },
  below_min_guests: { status: 400, message: "That package needs more guests. Add guests or choose another package.", field: "guests" },
  no_food: { status: 400, message: "Choose a package or at least one dish.", field: "food" },
  wrong_trade: { status: 400, message: "This business doesn't take catering bookings." },
  crew_answer: { status: 400, message: "Choose yes or no for the serving crew.", field: "wantsCrew" },
  decor_answer: { status: 400, message: "Choose yes or no for the decoration.", field: "wantsDecor" },
  bad_schedule: { status: 400, message: "Choose a future date and time, up to 180 days ahead.", field: "date" },
  schedule_reason: { status: 400, message: "Tell the customer why the date is different.", field: "note" },
  same_schedule: { status: 400, message: "That is already the schedule.", field: "date" },
  note_too_long: { status: 400, message: "Keep it to 300 characters or fewer.", field: "note" },
  offer_changed: { status: 409, message: "The business changed this date. Refresh the page." },
  offer_passed: { status: 409, message: "That date has already passed. Ask the business for a new one." },
  offer_waiting: { status: 409, message: "The customer has not answered the new date yet." },
  bad_step: { status: 400, message: "That step could not be saved. Refresh the page." },
  bad_charge: { status: 400, message: "Enter what it is for and an amount above 0.", field: "amount" },
  too_many_charges: { status: 400, message: "Up to 20 extra charges per booking." },
  charge_answered: { status: 409, message: "This charge was already answered or removed. Refresh the page." },
  charges_waiting: { status: 409, message: "The customer has not answered an extra charge yet. Wait for it or remove it." },
  bad_costs: { status: 400, message: "Enter costs from 0 to 10,000,000." },
  bad_crew: { status: 409, message: "Someone in this crew is no longer on your staff. Refresh the page." },
  bad_equipment: { status: 409, message: "Some equipment is no longer on your list. Refresh the page." },
  rate_not_finished: { status: 409, message: "You can rate after the work is finished." },
  rate_closed: { status: 409, message: "The 7 days to change this rating are over." },
  bad_stars: { status: 400, message: "Choose 1 to 5 stars." },
  bad_comment: { status: 400, message: "Keep the comment to 500 characters or fewer." },
  bad_balance: { status: 400, message: "Pay the full balance.", field: "amount" },
  business_suspended: { status: 409, message: "This business is suspended, so this can't be done for now. A request with no payment yet can still be cancelled or declined." },
  account_suspended: { status: 403, message: "Your account is suspended. See the reason on your home page." },
  phone_wrong: { status: 409, message: "A business couldn't reach your mobile number. Update it in Profile, then book again." },
  phone_changed: { status: 409, message: "The customer changed their number. Refresh the page and call the new one." },
};

export function rpcFailure(error: { message?: string; code?: string } | null, logTag: string) {
  const code = (error?.message ?? "").trim();
  const known = KNOWN[code];
  if (known) {
    return failure(known.status, code, known.message, known.field ? { [known.field]: known.message } : undefined);
  }
  console.error(`[${logTag}]`, error?.code, error?.message);
  if (error?.code === "PGRST202" || error?.code === "42883" || error?.code === "42P01") {
    return failure(500, "missing_migration", "The server is missing an update (migrations 008 to 016). Please tell the administrator.");
  }
  if (error?.code === "23514") return failure(400, "validation_failed", "Some details are too long or too short. Check the form.");
  return failure(500, "server_error", "Something went wrong. Please try again.");
}