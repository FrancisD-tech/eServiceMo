import { randomUUID } from "node:crypto";
import { failure, success } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/service";
import { loadAccountNotice } from "@/lib/account-notice";
import { detectIdFile } from "@/lib/customer/id-file";
import { ID_MAX_BYTES } from "@/lib/id-types";
import { isSameOrigin } from "@/lib/same-origin";
import { createClient } from "@/lib/supabase/server";

// POST /api/account/review-request   (multipart form: message, files up to 3)
// A suspended customer or owner asks to come back.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return failure(403, "bad_origin", "This request must come from the eServiceMo website.");
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return failure(400, "bad_form", "The message could not be read. Please try again.");
  }
  const message = String(form.get("message") ?? "").trim();
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  const fields: Record<string, string> = {};
  if (message.length < 10 || message.length > 1000) fields.message = "Write 10 to 1000 characters.";
  if (files.length > 3) fields.files = "Add up to 3 files.";
  if (files.some((f) => f.size > ID_MAX_BYTES)) fields.files = "Each file must be 4 MB or smaller.";
  const ready = fields.files ? [] : await Promise.all(files.map(async (f) => { const bytes = new Uint8Array(await f.arrayBuffer()); return { bytes, type: detectIdFile(bytes) }; }));
  if (ready.some((f) => !f.type)) fields.files = "Use JPG, PNG, WebP or PDF files.";
  if (Object.keys(fields).length) return failure(400, "validation_failed", "Please fix the highlighted fields.", fields);

  // checked before the files are uploaded; the database checks it again
  const { suspension } = await loadAccountNotice();
  if (!suspension) return failure(409, "not_suspended", "Your account is not suspended. Refresh the page.");
  if (suspension.request?.status === "pending") return failure(409, "already_asked", "Your request is already being checked.");

  const supabase = await createClient();
  const id = randomUUID();
  const paths: string[] = [];
  for (const f of ready) {
    const path = `${user.id}/${id}/${randomUUID()}.${f.type!.ext}`;
    const { error } = await supabase.storage.from("review-files").upload(path, f.bytes, { contentType: f.type!.contentType, upsert: false });
    if (error) {
      console.error("[review request] upload:", error.message, "(was migration 021 run?)");
      return failure(500, "upload_failed", "A file could not be uploaded. Please try again.");
    }
    paths.push(path);
  }

  const { error } = await supabase.rpc("ask_for_review", { p_id: id, p_message: message, p_file_paths: paths });
  if (!error) return success({}, 201);
  if (error.message === "already_asked") return failure(409, "already_asked", "Your request is already being checked.");
  if (error.message === "not_suspended") return failure(409, "not_suspended", "Only the owner of a suspended account can ask. Refresh the page.");
  console.error("[review request]", error.code, error.message);
  return failure(500, "save_failed", "It could not be sent. Please try again.");
}