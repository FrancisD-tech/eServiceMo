import { randomUUID } from "node:crypto";
import { failure, success } from "@/lib/http";
import { isSameOrigin } from "@/lib/same-origin";
import { getCurrentUser } from "@/lib/auth/service";
import { createClient } from "@/lib/supabase/server";
import { ID_MAX_BYTES } from "@/lib/id-types";
import { detectIdFile } from "@/lib/customer/id-file";
import { loadBusinessPublic } from "@/lib/bookings/data";
import { rpcFailure } from "@/lib/bookings/errors";
import { validateCateringBooking } from "@/lib/bookings/validation";
import { checkAnswers, checkPicks } from "@/lib/catering";
import { bookingStyleOf } from "@/lib/trades";

// POST /api/bookings/catering (multipart form)
// A verified customer books catering for an event, or food delivery only.
// photo: a design they like (optional, only with a decorator)
// data (JSON): { establishmentId, guests, occasion, packageId, dishes: [{ serviceId, size, qty }], addonIds,
//   preferredDate, preferredTime, addressLine, barangay, municipality, province, latitude, longitude,
//   landmark, siteNotes, notes, wantsCrew, wantsDecor, decorNotes }
// Prices and the transport estimate are worked out by the database.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return failure(403, "bad_origin", "This request must come from the eServiceMo website.");
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "customer" || !user.registrationCompleted) return failure(403, "not_allowed", "Only customer accounts can book.");

  let body: Record<string, unknown>;
  let photo: FormDataEntryValue | null;
  try {
    const form = await request.formData();
    body = JSON.parse(String(form.get("data") ?? "{}")) ?? {};
    photo = form.get("photo");
  } catch {
    return failure(400, "bad_form", "The request could not be read. Please try again.");
  }
  const business = await loadBusinessPublic(typeof body.establishmentId === "string" ? body.establishmentId : "");
  if (!business) return failure(404, "service_unavailable", "This business is not taking bookings right now.");
  if (bookingStyleOf(business.tradeSlug) !== "event") return failure(400, "wrong_style", "This business doesn't take catering bookings.");

  const checked = validateCateringBooking(body, business.policies);
  if (!checked.ok) return failure(400, "validation_failed", "Please fix the highlighted fields.", checked.errors);
  const v = checked.value;

  // what they picked must still be on the menu
  const answers = checkAnswers(business.services, v.wantsCrew, v.wantsDecor);
  if (Object.keys(answers).length) return failure(400, "validation_failed", "Please fix the highlighted fields.", answers);
  const pickErrors = checkPicks(business.services, v.picks, v.guests);
  if (Object.keys(pickErrors).length) return failure(409, "service_unavailable", Object.values(pickErrors)[0], pickErrors);

  const items = [
    ...(v.picks.packageId ? [{ service_id: v.picks.packageId }] : []),
    ...v.picks.dishes.map((d) => ({ service_id: d.serviceId, size: d.size, qty: d.qty })),
    ...v.picks.addonIds.map((id) => ({ service_id: id })),
  ];

  const id = randomUUID();
  const supabase = await createClient();
  const paths: string[] = [];
  if (v.wantsDecor && photo instanceof File && photo.size > 0) {
    if (photo.size > ID_MAX_BYTES) return failure(400, "validation_failed", "Please fix the highlighted fields.", { photo: "The photo is larger than 4 MB. Choose a smaller one." });
    const bytes = new Uint8Array(await photo.arrayBuffer());
    const d = detectIdFile(bytes);
    if (!d || d.contentType === "application/pdf") return failure(400, "validation_failed", "Please fix the highlighted fields.", { photo: "Upload a photo (JPG, PNG or WebP)." });
    const path = `${user.id}/${id}/${randomUUID()}.${d.ext}`;
    const { error: uploadError } = await supabase.storage.from("booking-files").upload(path, bytes, { contentType: d.contentType, upsert: false });
    if (uploadError) {
      console.error("[catering booking] photo upload failed:", uploadError.message);
      return failure(500, "upload_failed", "The photo could not be uploaded. Please try again.");
    }
    paths.push(path);
  }

  const { data, error } = await supabase.rpc("create_catering_booking", {
    p_id: id,
    p_establishment_id: business.id,
    p_guests: v.guests,
    p_items: items,
    p_preferred_date: v.preferredDate,
    p_preferred_time: v.preferredTime,
    p_barangay: v.barangay,
    p_address_line: v.addressLine,
    p_landmark: v.landmark,
    p_notes: v.notes,
    p_site_notes: v.siteNotes,
    p_occasion: v.occasion,
    p_municipality: v.municipality,
    p_province: v.province,
    p_latitude: v.pin?.lat ?? null,
    p_longitude: v.pin?.lng ?? null,
    p_wants_crew: v.wantsCrew,
    p_wants_decor: v.wantsDecor,
    p_decor_notes: v.decorNotes,
    p_photo_paths: paths,
  });
  if (error) {
    if (paths.length) console.error("[catering booking] not saved; photo left in storage:", paths.join(", "));
    return rpcFailure(error, "catering booking");
  }
  const row = Array.isArray(data) ? data[0] : data;
  return success({ id: row?.id ?? id, refNo: row?.ref_no ?? null }, 201);
}