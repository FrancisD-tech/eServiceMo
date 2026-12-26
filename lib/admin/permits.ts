import { createClient } from "@/lib/supabase/server";

// Server-only: permits with no date yet, expired, or expiring in 30 days (migration 021).

export type WatchedPermit = {
  id: string; // the business
  name: string;
  permitNumber: string | null;
  // "2026-12-31"; null = no date yet
  expiresOn: string | null;
  renewBy: string | null;
  suspended: boolean;
  // the renewed one waits in Reviews
  renewalWaiting: boolean;
  owner: string | null;
  phone: string | null;
  email: string | null;
  // photo or PDF of the approved permit, link works for 10 minutes
  fileUrl: string | null;
};

type Raw = {
  grace_days: number;
  today: string;
  items: { id: string; name: string; permit_number: string | null; expires_on: string | null; renew_by: string | null; suspended: boolean; renewal_waiting: boolean; owner: string | null; phone: string | null; email: string | null }[];
};

// Links to the approved permits, by business.
async function permitLinks(ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!ids.length) return out;
  const supabase = await createClient();
  const { data: rows, error } = await supabase.from("business_permits").select("establishment_id, file_path").eq("status", "approved").is("replaced_at", null).in("establishment_id", ids);
  if (error) console.error("[admin] permit files:", error.message);
  if (!rows?.length) return out;
  const { data: links, error: linkError } = await supabase.storage.from("business-permits").createSignedUrls(rows.map((r) => r.file_path as string), 600);
  if (linkError) console.error("[admin] permit links:", linkError.message);
  for (const r of rows) {
    const url = links?.find((l) => l.path === r.file_path)?.signedUrl;
    if (url) out.set(r.establishment_id as string, url);
  }
  return out;
}

export async function loadPermitsToWatch(): Promise<{ graceDays: number; today: string; items: WatchedPermit[] } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_permits_to_watch");
  if (error || !data) {
    console.error("[admin] permits:", error?.message, "(was migration 021 run?)");
    return null;
  }
  const raw = data as Raw;
  const links = await permitLinks(raw.items.map((p) => p.id));
  return {
    graceDays: raw.grace_days,
    today: raw.today,
    items: raw.items.map((p) => ({
      id: p.id,
      name: p.name,
      permitNumber: p.permit_number,
      expiresOn: p.expires_on,
      renewBy: p.renew_by,
      suspended: p.suspended,
      renewalWaiting: p.renewal_waiting,
      owner: p.owner,
      phone: p.phone,
      email: p.email,
      fileUrl: links.get(p.id) ?? null,
    })),
  };
}