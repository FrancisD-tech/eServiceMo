import { createClient } from "@/lib/supabase/server";

export type PendingId = {
  id: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  idType: string;
  submittedAt: string;
  frontUrl: string | null;
  backUrl: string | null;
  // Requests sent before migration 007 have one file, which may be a PDF.
  hasBack: boolean;
  frontIsPdf: boolean;
};

export type PendingPermit = {
  id: string;
  businessName: string;
  tradeName: string | null;
  barangay: string | null;
  permitNumber: string | null;
  // what the owner typed; the admin checks it on the photo
  expiresOn: string | null;
  isRenewal: boolean;
  ownerName: string | null;
  ownerEmail: string | null;
  submittedAt: string;
  fileUrl: string | null;
  isPdf: boolean;
};

const LINK_SECONDS = 10 * 60;

// Short-lived links to the private files (only the admin can create them).
async function signedUrls(bucket: string, paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (paths.length === 0) return out;
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paths, LINK_SECONDS);
  if (error) {
    console.error(`[admin] signed links for ${bucket}:`, error.message);
    return out;
  }
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) out.set(item.path, item.signedUrl);
  }
  return out;
}

export async function loadPendingReviews(): Promise<{ ids: PendingId[]; permits: PendingPermit[]; error: boolean }> {
  const supabase = await createClient();
  const [idsRes, permitsRes] = await Promise.all([
    supabase.rpc("admin_pending_ids"),
    supabase.rpc("admin_pending_permits"),
  ]);
  if (idsRes.error) console.error("[admin] pending ids:", idsRes.error.message, "(were migrations 006 and 007 run?)");
  if (permitsRes.error) console.error("[admin] pending permits:", permitsRes.error.message);

  type IdRow = { id: string; full_name: string | null; email: string | null; phone: string | null; id_type: string; file_path: string; back_file_path: string | null; created_at: string };
  type PermitRow = { id: string; business_name: string; trade_name: string | null; barangay: string | null; permit_number: string | null; owner_name: string | null; owner_email: string | null; file_path: string; created_at: string; expires_on: string | null; is_renewal: boolean };
  const idRows = (idsRes.data ?? []) as IdRow[];
  const permitRows = (permitsRes.data ?? []) as PermitRow[];

  const [idLinks, permitLinks] = await Promise.all([
    signedUrls(
      "id-documents",
      idRows.flatMap((r) => (r.back_file_path ? [r.file_path, r.back_file_path] : [r.file_path]))
    ),
    signedUrls("business-permits", permitRows.map((r) => r.file_path)),
  ]);

  return {
    ids: idRows.map((r) => ({
      id: r.id,
      fullName: r.full_name,
      email: r.email,
      phone: r.phone,
      idType: r.id_type,
      submittedAt: r.created_at,
      frontUrl: idLinks.get(r.file_path) ?? null,
      backUrl: r.back_file_path ? (idLinks.get(r.back_file_path) ?? null) : null,
      hasBack: !!r.back_file_path,
      frontIsPdf: r.file_path.toLowerCase().endsWith(".pdf"),
    })),
    permits: permitRows.map((r) => ({
      id: r.id,
      businessName: r.business_name,
      tradeName: r.trade_name,
      barangay: r.barangay,
      permitNumber: r.permit_number,
      expiresOn: r.expires_on,
      isRenewal: r.is_renewal,
      ownerName: r.owner_name,
      ownerEmail: r.owner_email,
      submittedAt: r.created_at,
      fileUrl: permitLinks.get(r.file_path) ?? null,
      isPdf: r.file_path.toLowerCase().endsWith(".pdf"),
    })),
    error: !!idsRes.error || !!permitsRes.error,
  };
}