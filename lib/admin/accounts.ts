//import { isBookingStatus, type BookingStatus } from "@/lib/bookings/status";
import { createClient } from "@/lib/supabase/server";

// Server-only: the customers and businesses the admin sees (migration 020).

export type AccountKind = "customer" | "business";

// none = no ID or permit sent yet
export type CheckStatus = "none" | "pending" | "approved" | "rejected";
export const FILTERS = ["all", "pending", "approved", "rejected", "none", "suspended"] as const;
export type Filter = (typeof FILTERS)[number];
export const PAGE_SIZE = 20;

export type Account = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  status: CheckStatus;
  suspendedAt: string | null;
  createdAt: string;
  bookings: number;
  // businesses only
  trade: string | null;
  ownerName: string | null;
  permitNumber: string | null;
};

type Row = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  status: CheckStatus;
  suspended_at: string | null;
  created_at: string;
  bookings: number;
  total: number;
  trade?: string | null;
  owner_name?: string | null;
  permit_number?: string | null;
};

async function load(kind: AccountKind, args: { search: string; filter: Filter; page: number; id: string | null }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(kind === "customer" ? "admin_customers" : "admin_businesses", {
    p_search: args.search,
    p_filter: args.filter,
    p_page: args.page,
    p_id: args.id,
  });
  if (error) console.error("[admin] accounts:", error.message, "(was migration 020 run?)");
  const rows = (data ?? []) as Row[];
  return {
    error: !!error,
    total: Number(rows[0]?.total ?? 0),
    items: rows.map(
      (r): Account => ({
        id: r.id,
        name: r.name ?? "No name",
        email: r.email,
        phone: r.phone,
        address: r.address || null,
        status: r.status,
        suspendedAt: r.suspended_at,
        createdAt: r.created_at,
        bookings: Number(r.bookings),
        trade: r.trade ?? null,
        ownerName: r.owner_name ?? null,
        permitNumber: r.permit_number ?? null,
      })
    ),
  };
}

export function listAccounts(kind: AccountKind, search: string, filter: Filter, page: number) {
  return load(kind, { search, filter, page, id: null });
}

export type ReviewRequest = {
  id: string;
  message: string;
  files: { url: string | null; isPdf: boolean }[];
  status: "pending" | "accepted" | "refused";
  answer: string | null;
  at: string;
};

export type AccountHistory = {
  today: string;
  // the permit in use (businesses); dates are null when the admin has not added one
  permit: { expiresOn: string | null; renewBy: string | null } | null;
  checks: { label: string; status: CheckStatus; note: string | null; sentAt: string; reviewedAt: string | null; expiresOn: string | null }[];
  suspensions: { reason: string; by: string | null; at: string; liftedBy: string | null; liftedAt: string | null; requests: ReviewRequest[] }[];
  //bookings: { id: string; refNo: number; service: string; other: string; date: string; status: BookingStatus }[];
};

type HistoryRow = {
  today: string;
  permit: { expires_on: string | null; renew_by: string | null } | null;
  checks: { label: string; status: CheckStatus; note: string | null; sent_at: string; reviewed_at: string | null; expires_on: string | null }[];
  suspensions: {
    reason: string;
    by: string | null;
    at: string;
    lifted_by: string | null;
    lifted_at: string | null;
    requests: { id: string; message: string; files: string[]; status: ReviewRequest["status"]; answer: string | null; at: string }[];
  }[];
  //bookings: { id: string; ref_no: number; service: string; other: string; date: string; status: string }[];
};

// Links to the private documents, for 10 minutes.
async function fileLinks(paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!paths.length) return out;
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("review-files").createSignedUrls(paths, 600);
  if (error) console.error("[admin] review files:", error.message);
  for (const f of data ?? []) if (f.path && f.signedUrl) out.set(f.path, f.signedUrl);
  return out;
}

// null = not found
export async function loadAccount(kind: AccountKind, id: string): Promise<{ account: Account; history: AccountHistory; error: boolean } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const [found, historyRes] = await Promise.all([load(kind, { search: "", filter: "all", page: 1, id }), supabase.rpc("admin_account_history", { p_kind: kind, p_id: id })]);
  if (historyRes.error) console.error("[admin] history:", historyRes.error.message, "(was migration 021 run?)");
  const account = found.items[0];
  if (!account) return null;
  const h = historyRes.data as HistoryRow | null;
  const links = await fileLinks((h?.suspensions ?? []).flatMap((s) => s.requests.flatMap((r) => r.files)));
  return {
    account,
    error: !!historyRes.error,
    history: {
      today: h?.today ?? "",
      permit: h?.permit ? { expiresOn: h.permit.expires_on, renewBy: h.permit.renew_by } : null,
      checks: (h?.checks ?? []).map((c) => ({ label: c.label, status: c.status, note: c.note, sentAt: c.sent_at, reviewedAt: c.reviewed_at, expiresOn: c.expires_on })),
      suspensions: (h?.suspensions ?? []).map((s) => ({
        reason: s.reason,
        by: s.by,
        at: s.at,
        liftedBy: s.lifted_by,
        liftedAt: s.lifted_at,
        requests: s.requests.map((r) => ({ id: r.id, message: r.message, status: r.status, answer: r.answer, at: r.at, files: r.files.map((f) => ({ url: links.get(f) ?? null, isPdf: f.toLowerCase().endsWith(".pdf") })) })),
      })),
      //bookings: (h?.bookings ?? []).map((b) => ({ id: b.id, refNo: b.ref_no, service: b.service, other: b.other, date: b.date, status: isBookingStatus(b.status) ? b.status : "requested" })),
    },
  };
}