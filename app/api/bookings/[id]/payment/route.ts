import { randomUUID } from "node:crypto";
import { failure, success } from "@/lib/http";
import { isSameOrigin } from "@/lib/same-origin";
import { getCurrentUser } from "@/lib/auth/service";
import { createClient } from "@/lib/supabase/server";
import { ID_MAX_BYTES } from "@/lib/id-types";
import { detectIdFile } from "@/lib/customer/id-file";
import { rpcFailure } from "@/lib/bookings/errors";
import { validatePaymentFields } from "@/lib/bookings/validation";

// POST /api/bookings/:id/payment   (multipart form: method, referenceNo, amount, receipt)
// The customer sends the receipt of the down payment, or of the balance after
// the job, for the business to check.
// Stored as booking-files/<customer id>/<booking id>/receipts/<random>.<ext>.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return failure(403, "bad_origin", "This request must come from the eServiceMo website.");
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "customer") return failure(403, "not_allowed", "Only the customer can pay.");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return failure(404, "not_found", "That booking was not found.");

  const supabase = await createClient();
  const { data: b, error: readError } = await supabase
    .from("bookings")
    .select("status, down_payment_amount, quote_total, final_total")
    .eq("id", id)
    .eq("customer_id", user.id)
    .maybeSingle();
  if (readError) console.error("[payment] read booking:", readError.message);
  if (!b) return failure(404, "not_found", "That booking was not found.");
  const balance = b.status === "balance_due";
  if (b.status !== "awaiting_down_payment" && !balance) return failure(409, "wrong_status", "This booking is not waiting for a payment. Refresh the page.");

  let min = Number(b.down_payment_amount);
  let max = Number(b.quote_total);
  if (balance) {
    const { data: pays, error: payError } = await supabase.from("booking_payments").select("amount").eq("booking_id", id).eq("status", "approved");
    if (payError) {
      console.error("[payment] read payments:", payError.message);
      return failure(500, "server_error", "Something went wrong. Please try again.");
    }
    const paid = (pays ?? []).reduce((t, p) => t + Number(p.amount), 0);
    min = max = Math.round((Number(b.final_total) - paid) * 100) / 100;
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return failure(400, "bad_form", "The upload could not be read. Please try again.");
  }
  const text = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };
  const checked = validatePaymentFields(
    { method: text("method"), referenceNo: text("referenceNo"), amount: text("amount") },
    min,
    max,
    balance
  );
  const fields = { ...checked.errors };

  const file = form.get("receipt");
  let bytes: Uint8Array | null = null;
  let detected: ReturnType<typeof detectIdFile> = null;
  if (!(file instanceof File) || file.size === 0) fields.receipt = "Add a photo or screenshot of the receipt.";
  else if (file.size > ID_MAX_BYTES) fields.receipt = "The photo is larger than 4 MB. Take it again.";
  else {
    bytes = new Uint8Array(await file.arrayBuffer());
    detected = detectIdFile(bytes);
    if (!detected || detected.contentType === "application/pdf") fields.receipt = "Upload a photo or screenshot (JPG, PNG or WebP).";
  }
  if (Object.keys(fields).length || !bytes || !detected) {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", fields);
  }

  const path = `${user.id}/${id}/receipts/${randomUUID()}.${detected.ext}`;
  const { error: uploadError } = await supabase.storage
    .from("booking-files")
    .upload(path, bytes, { contentType: detected.contentType, upsert: false });
  if (uploadError) {
    console.error("[payment] receipt upload failed:", uploadError.message);
    return failure(500, "upload_failed", "The receipt could not be uploaded. Please try again.");
  }

  const { error } = await supabase.rpc("customer_submit_payment", {
    p_payment_id: randomUUID(),
    p_booking_id: id,
    p_amount: checked.value.amount,
    p_method: checked.value.method,
    p_reference_no: checked.value.referenceNo,
    p_receipt_path: path,
  });
  if (error) {
    console.error("[payment] not saved; receipt left in storage:", path);
    return rpcFailure(error, "payment submit");
  }
  return success({ message: "Receipt sent. The business will check it." }, 201);
}