import { randomUUID } from "node:crypto";
import { failure, success } from "@/lib/http";
import { isSameOrigin } from "@/lib/same-origin";
import { ownerOrError } from "@/lib/business/api-auth";
import { detectIdFile } from "@/lib/customer/id-file";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "business-logos";
const MAX_BYTES = 1024 * 1024;

// Saves the new logo (null = back to the icon) and deletes the old file.
async function setLogo(establishmentId: string, path: string | null) {
  const supabase = await createClient();
  const { data: old } = await supabase.from("establishments").select("logo_path").eq("id", establishmentId).maybeSingle();
  const { data, error } = await supabase.from("establishments").update({ logo_path: path }).eq("id", establishmentId).select("id");
  if (error || !data?.length) {
    console.error("[logo] save failed:", error?.message ?? "no row updated", "(was migration 018 run?)");
    if (path) await supabase.storage.from(BUCKET).remove([path]);
    return failure(500, "save_failed", "The logo could not be saved. Please try again.");
  }
  if (old?.logo_path) {
    const { error: removeError } = await supabase.storage.from(BUCKET).remove([old.logo_path]);
    if (removeError) console.error("[logo] old file not removed:", removeError.message);
  }
  return success({});
}

// POST /api/business/logo   (multipart form: file)
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return failure(403, "bad_origin", "This request must come from the eServiceMo website.");
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return failure(400, "bad_form", "The picture could not be read. Please try again.");
  }
  if (!(file instanceof File) || file.size === 0) return failure(400, "validation_failed", "Choose a picture first.");
  if (file.size > MAX_BYTES) return failure(400, "validation_failed", "The picture is larger than 1 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  // look at the file itself, not its name
  const type = detectIdFile(bytes);
  if (!type || type.contentType === "application/pdf") return failure(400, "validation_failed", "Use a JPG, PNG or WebP picture.");

  const supabase = await createClient();
  const path = `${auth.user.establishmentId}/${randomUUID()}.${type.ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: type.contentType, upsert: false });
  if (error) {
    console.error("[logo] upload failed:", error.message, "(was migration 018 run?)");
    return failure(500, "upload_failed", "The logo could not be uploaded. Please try again.");
  }
  return setLogo(auth.user.establishmentId, path);
}

// DELETE /api/business/logo   back to the default icon
export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return failure(403, "bad_origin", "This request must come from the eServiceMo website.");
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;
  return setLogo(auth.user.establishmentId, null);
}