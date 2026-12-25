import { randomUUID } from "node:crypto";
import { failure, success } from "@/lib/http";
import { isSameOrigin } from "@/lib/same-origin";
import { getCurrentUser } from "@/lib/auth/service";
import { createClient } from "@/lib/supabase/server";
import { ID_MAX_BYTES } from "@/lib/id-types";
import { detectIdFile } from "@/lib/customer/id-file";
import { loadServiceForBooking } from "@/lib/bookings/data";
import { rpcFailure } from "@/lib/bookings/errors";
import { validateJobDetails } from "@/lib/bookings/job-fields";
import { validateBookingRequest } from "@/lib/bookings/validation";

// POST /api/bookings   (multipart form)
//   serviceId, preferredDate, preferredTime, barangay, addressLine, landmark,
//   details, siteNotes, job (JSON of the trade's extra answers), photo0..photo2
// A verified customer sends a booking request. Photos are stored as
// booking-files/<customer id>/<booking id>/<random>.<ext>.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return failure(403, "bad_origin", "This request must come from the eServiceMo website.");
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "customer" || !user.registrationCompleted) return failure(403, "not_allowed", "Only customer accounts can book.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return failure(400, "bad_form", "The request could not be read. Please try again.");
  }
  const text = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };

  const found = await loadServiceForBooking(text("serviceId"));
  if (!found) return failure(404, "service_unavailable", "This service is no longer offered. Choose another one.");

  const checked = validateBookingRequest(
    {
      serviceId: text("serviceId"),
      preferredDate: text("preferredDate"),
      preferredTime: text("preferredTime"),
      barangay: text("barangay"),
      addressLine: text("addressLine"),
      municipality: text("municipality"),
      province: text("province"),
      latitude: text("latitude"),
      longitude: text("longitude"),
      landmark: text("landmark"),
      details: text("details"),
      siteNotes: text("siteNotes"),
    },
    found.business.policies
  );
  let jobRaw: unknown = {};
  try {
    jobRaw = JSON.parse(text("job") || "{}");
  } catch {}
  const job = validateJobDetails(found.business.tradeSlug, jobRaw);

  const fields: Record<string, string> = { ...(checked.ok ? {} : checked.errors), ...(job.ok ? {} : job.errors) };
  const photos: { bytes: Uint8Array; ext: string; contentType: string }[] = [];
  for (let i = 0; i < 3; i++) {
    const f = form.get(`photo${i}`);
    if (f === null) continue;
    if (!(f instanceof File) || f.size === 0) continue;
    if (f.size > ID_MAX_BYTES) {
      fields[`photo${i}`] = "The photo is larger than 4 MB. Take it again.";
      continue;
    }
    const bytes = new Uint8Array(await f.arrayBuffer());
    const d = detectIdFile(bytes);
    if (!d || d.contentType === "application/pdf") {
      fields[`photo${i}`] = "Upload a photo (JPG, PNG or WebP).";
      continue;
    }
    photos.push({ bytes, ext: d.ext, contentType: d.contentType });
  }
  if (Object.keys(fields).length || !checked.ok || !job.ok) {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", fields);
  }

  const supabase = await createClient();
  const bookingId = randomUUID();
  const paths: string[] = [];
  for (const p of photos) {
    const path = `${user.id}/${bookingId}/${randomUUID()}.${p.ext}`;
    const { error } = await supabase.storage.from("booking-files").upload(path, p.bytes, { contentType: p.contentType, upsert: false });
    if (error) {
      console.error("[booking] photo upload failed:", error.message, "stored:", paths.join(", ") || "none");
      return failure(500, "upload_failed", process.env.NODE_ENV === "production" ? "The photos could not be uploaded. Please try again." : `Storage said: ${error.message} (was migration 008 run?)`);
    }
    paths.push(path);
  }

  const v = checked.value;
  const { data, error } = await supabase.rpc("create_booking", {
    p_id: bookingId,
    p_service_id: v.serviceId,
    p_preferred_date: v.preferredDate,
    p_preferred_time: v.preferredTime,
    p_barangay: v.barangay,
    p_address_line: v.addressLine,
    p_landmark: v.landmark,
    p_details: v.details,
    p_site_notes: v.siteNotes,
    p_job_details: job.value,
    p_photo_paths: paths,
    p_municipality: v.municipality,
    p_province: v.province,
    p_latitude: v.pin?.lat ?? null,
    p_longitude: v.pin?.lng ?? null,
  });
  if (error) {
    if (paths.length) console.error("[booking] request not saved; photos left in storage:", paths.join(", "));
    return rpcFailure(error, "booking create");
  }
  const row = (Array.isArray(data) ? data[0] : data) as { id: string; ref_no: number } | null;
  return success({ id: row?.id ?? bookingId, refNo: row?.ref_no ?? null }, 201);
}