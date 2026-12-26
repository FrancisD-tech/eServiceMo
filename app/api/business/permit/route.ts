import { randomUUID } from "node:crypto";
import { failure, success } from "@/lib/http";
import { isSameOrigin } from "@/lib/same-origin";
import { ownerOrError } from "@/lib/business/api-auth";
import { createClient } from "@/lib/supabase/server";
import { ID_MAX_BYTES } from "@/lib/id-types";
import { detectIdFile } from "@/lib/customer/id-file";
import { manilaToday } from "@/lib/bookings/status";
import { checkExpiry } from "@/lib/permits";

// POST /api/business/permit   (multipart form: permitNumber, expiresOn, file)
// The owner uploads the business permit, or the renewed one, for the administrator to check.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return failure(403, "bad_origin", "This request must come from the eServiceMo website.");
  }
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;
  const estId = auth.user.establishmentId;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return failure(400, "bad_form", "The upload could not be read. Please try again.");
  }

  const fields: Record<string, string> = {};
  const permitNumber = String(form.get("permitNumber") ?? "").trim().replace(/\s+/g, " ");
  if (permitNumber.length < 2) fields.permitNumber = "Enter the permit number.";
  else if (permitNumber.length > 60) fields.permitNumber = "Keep the permit number to 60 characters or fewer.";

  const expiry = checkExpiry(form.get("expiresOn"), manilaToday());
  if (!expiry.ok) fields.expiresOn = expiry.error;

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) fields.file = "Choose a photo or PDF of your permit.";
  else if (file.size > ID_MAX_BYTES) fields.file = "The file is larger than 4 MB. Take a smaller photo or compress it.";
  if (Object.keys(fields).length > 0 || !(file instanceof File) || !expiry.ok) {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", fields);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectIdFile(bytes);
  if (!detected) {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", {
      file: "Upload a JPG, PNG, WebP or PDF file.",
    });
  }

  const supabase = await createClient();
  // an approved permit can be renewed any time, but only one can wait for a check
  const { data: open, error: openError } = await supabase
    .from("business_permits")
    .select("status")
    .eq("establishment_id", estId)
    .eq("status", "pending")
    .limit(1)
    .maybeSingle();
  if (openError) {
    console.error("[permit] check failed:", openError.message);
    return failure(500, "check_failed", "Something went wrong. Please try again.");
  }
  if (open) {
    return failure(409, "already_submitted", "Your permit is already waiting for review.");
  }

  const path = `${estId}/${randomUUID()}.${detected.ext}`;
  const { error: uploadError } = await supabase.storage
    .from("business-permits")
    .upload(path, bytes, { contentType: detected.contentType, upsert: false });
  if (uploadError) {
    console.error("[permit] storage upload failed:", uploadError.message);
    return failure(
      500,
      "upload_failed",
      process.env.NODE_ENV === "production"
        ? "The file could not be uploaded. Please try again."
        : `Storage said: ${uploadError.message} (was migration 006 run?)`
    );
  }

  const { error: insertError } = await supabase.from("business_permits").insert({
    establishment_id: estId,
    submitted_by: auth.user.id,
    permit_number: permitNumber,
    expires_on: expiry.value,
    file_path: path,
  });
  if (insertError) {
    console.error("[permit] insert failed:", insertError.code, insertError.message, "file:", path);
    if (insertError.code === "23505") {
      return failure(409, "already_submitted", "Your permit is already waiting for review.");
    }
    return failure(500, "save_failed", "Your file was uploaded but could not be saved. Please try again.");
  }

  return success({ message: "Permit sent for review." }, 201);
}