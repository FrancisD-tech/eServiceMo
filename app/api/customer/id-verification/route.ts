import { randomUUID } from "node:crypto";
import { failure, success } from "@/lib/http";
import { isSameOrigin } from "@/lib/same-origin";
import { getCurrentUser } from "@/lib/auth/service";
import { createClient } from "@/lib/supabase/server";
import { ID_MAX_BYTES, isIdType } from "@/lib/id-types";
import { detectIdFile, type DetectedFile } from "@/lib/customer/id-file";

// POST /api/customer/id-verification   (multipart form: idType, front, back)
// A signed-in customer sends photos of the FRONT and BACK of a valid ID for
// the administrator to check. Photos only (JPG, PNG or WebP), 4 MB each.

type Checked = { bytes: Uint8Array; detected: DetectedFile };

async function checkPhoto(value: FormDataEntryValue | null, side: "front" | "back"): Promise<Checked | string> {
  if (!(value instanceof File) || value.size === 0) return `Add a photo of the ${side} of your ID.`;
  if (value.size > ID_MAX_BYTES) return "The photo is larger than 4 MB. Take the photo again.";
  const bytes = new Uint8Array(await value.arrayBuffer());
  const detected = detectIdFile(bytes);
  if (!detected || detected.contentType === "application/pdf") return "Upload a photo (JPG, PNG or WebP).";
  return { bytes, detected };
}

export async function POST(request: Request) {
  // A file upload can't require JSON, so cross-site posts are blocked by
  // checking that the request came from our own pages.
  if (!isSameOrigin(request)) {
    return failure(403, "bad_origin", "This request must come from the eServiceMo website.");
  }

  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "customer" || !user.registrationCompleted) {
    return failure(403, "not_allowed", "Only customer accounts upload an ID here.");
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return failure(400, "bad_form", "The upload could not be read. Please try again.");
  }

  const fields: Record<string, string> = {};
  const idType = String(form.get("idType") ?? "");
  if (!isIdType(idType)) fields.idType = "Choose the type of ID.";
  const front = await checkPhoto(form.get("front"), "front");
  const back = await checkPhoto(form.get("back"), "back");
  if (typeof front === "string") fields.front = front;
  if (typeof back === "string") fields.back = back;
  if (Object.keys(fields).length > 0 || typeof front === "string" || typeof back === "string") {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", fields);
  }

  const supabase = await createClient();

  // Only one ID may be waiting or approved at a time (the database also enforces this).
  const { data: open, error: openError } = await supabase
    .from("id_verifications")
    .select("status")
    .eq("user_id", user.id)
    .in("status", ["pending", "approved"])
    .limit(1)
    .maybeSingle();
  if (openError) {
    console.error("[id-upload] check failed:", openError.message);
    return failure(500, "check_failed", "Something went wrong. Please try again.");
  }
  if (open) {
    return failure(
      409,
      "already_submitted",
      open.status === "approved" ? "Your ID is already verified." : "Your ID is already waiting for review."
    );
  }

  const uploaded: string[] = [];
  for (const photo of [front, back]) {
    const path = `${user.id}/${randomUUID()}.${photo.detected.ext}`;
    const { error } = await supabase.storage
      .from("id-documents")
      .upload(path, photo.bytes, { contentType: photo.detected.contentType, upsert: false });
    if (error) {
      // Customers can't delete files, so a photo already stored is only logged.
      console.error("[id-upload] storage upload failed:", error.message, "already stored:", uploaded.join(", ") || "none");
      return failure(
        500,
        "upload_failed",
        process.env.NODE_ENV === "production"
          ? "The photos could not be uploaded. Please try again."
          : `Storage said: ${error.message} (was migration 005 run?)`
      );
    }
    uploaded.push(path);
  }

  const { data: row, error: insertError } = await supabase
    .from("id_verifications")
    .insert({ user_id: user.id, id_type: idType, file_path: uploaded[0], back_file_path: uploaded[1] })
    .select("status, id_type, created_at")
    .single();
  if (insertError) {
    console.error("[id-upload] insert failed:", insertError.code, insertError.message, "files:", uploaded.join(", "));
    if (insertError.code === "23505") {
      return failure(409, "already_submitted", "Your ID is already waiting for review.");
    }
    if (insertError.code === "PGRST204" || insertError.code === "42703") {
      return failure(500, "save_failed", "The server is missing an update (migration 007). Please tell the administrator.");
    }
    return failure(500, "save_failed", "Your photos were uploaded but could not be saved. Please try again.");
  }

  return success({ verification: row }, 201);
}