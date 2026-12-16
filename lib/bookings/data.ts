import { createClient } from "@/lib/supabase/server";
import type { Service } from "@/lib/business/format";
import { POLICY_COLUMNS, policiesFromRow, type Policies } from "@/lib/bookings/policies";
import { isBookingStatus, type BookingStatus } from "@/lib/bookings/status";

// Server-only loaders for the booking pages. They read with the signed-in
// person's session, so the database rules decide what each person sees.

const LINK_SECONDS = 10 * 60;

type One<T> = T | T[] | null;
function one<T>(v: One<T>): T | null {
  return Array.isArray(v) ? (v[0] ?? null) : v;
}

export type BusinessPublic = {
  id: string;
  name: string;
  description: string | null;
  barangay: string | null;
  address: string | null;
  phone: string | null;
  tradeSlug: string | null;
  tradeName: string | null;
  policies: Policies;
  services: Service[];
};

type EstRow = {
  id: string;
  name: string;
  description: string | null;
  barangay: string | null;
  address: string | null;
  phone: string | null;
  trade: One<{ slug: string; name: string }>;
};

type ServiceRow = {
  id: string;
  name: string;
  description: string | null;
  price_from: number | string;
  duration_minutes: number;
  needs_site_visit: boolean;
  is_active: boolean;
};

function toService(r: ServiceRow): Service {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    priceFrom: Number(r.price_from),
    durationMinutes: r.duration_minutes,
    needsSiteVisit: r.needs_site_visit,
    isActive: r.is_active,
  };
}

// An approved business as customers see it.
export async function loadBusinessPublic(establishmentId: string): Promise<BusinessPublic | null> {
  if (!/^[0-9a-f-]{36}$/i.test(establishmentId)) return null;
  const supabase = await createClient();
  const [estRes, polRes, svcRes] = await Promise.all([
    supabase
      .from("establishments")
      .select("id, name, description, barangay, address, phone, trade:service_trades(slug, name)")
      .eq("id", establishmentId)
      .eq("status", "approved")
      .maybeSingle(),
    supabase.from("establishment_policies").select(POLICY_COLUMNS).eq("establishment_id", establishmentId).maybeSingle(),
    supabase
      .from("services")
      .select("id, name, description, price_from, duration_minutes, needs_site_visit, is_active")
      .eq("establishment_id", establishmentId)
      .eq("is_active", true)
      .order("name"),
  ]);
  if (estRes.error) console.error("[bookings] business:", estRes.error.message);
  if (polRes.error) console.error("[bookings] policies:", polRes.error.message, "(was migration 008 run?)");
  if (svcRes.error) console.error("[bookings] services:", svcRes.error.message);
  const e = estRes.data as EstRow | null;
  if (!e) return null;
  const trade = one(e.trade);
  return {
    id: e.id,
    name: e.name,
    description: e.description,
    barangay: e.barangay,
    address: e.address,
    phone: e.phone,
    tradeSlug: trade?.slug ?? null,
    tradeName: trade?.name ?? null,
    policies: policiesFromRow(polRes.data),
    services: ((svcRes.data ?? []) as ServiceRow[]).map(toService),
  };
}

export async function loadServiceForBooking(serviceId: string): Promise<{ service: Service; business: BusinessPublic } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(serviceId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("services")
    .select("establishment_id")
    .eq("id", serviceId)
    .eq("is_active", true)
    .maybeSingle();
  if (error) console.error("[bookings] service:", error.message);
  if (!data) return null;
  const business = await loadBusinessPublic(data.establishment_id);
  const service = business?.services.find((s) => s.id === serviceId);
  return business && service ? { service, business } : null;
}

export async function loadOwnPolicies(establishmentId: string): Promise<{ policies: Policies; error: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("establishment_policies")
    .select(POLICY_COLUMNS)
    .eq("establishment_id", establishmentId)
    .maybeSingle();
  if (error) console.error("[bookings] own policies:", error.message, "(was migration 008 run?)");
  return { policies: policiesFromRow(data), error: !!error || !data };
}

// ---------- Lists ----------
export type BookingListItem = {
  id: string;
  refNo: number;
  status: BookingStatus;
  serviceName: string;
  otherParty: string; // business name for customers, customer name for businesses
  preferredDate: string;
  preferredTime: string;
  barangay: string;
  quoteTotal: number | null;
  createdAt: string;
  updatedAt: string;
};

type ListRow = {
  id: string;
  ref_no: number;
  status: string;
  service_name: string;
  customer_name: string;
  preferred_date: string;
  preferred_time: string;
  barangay: string;
  quote_total: number | string | null;
  created_at: string;
  updated_at: string;
  establishment?: One<{ name: string }>;
};

const LIST_COLUMNS =
  "id, ref_no, status, service_name, customer_name, preferred_date, preferred_time, barangay, quote_total, created_at, updated_at";

function toListItem(r: ListRow, side: "customer" | "business"): BookingListItem {
  return {
    id: r.id,
    refNo: r.ref_no,
    status: isBookingStatus(r.status) ? r.status : "requested",
    serviceName: r.service_name,
    otherParty: side === "customer" ? (one(r.establishment ?? null)?.name ?? "Business") : r.customer_name,
    preferredDate: r.preferred_date,
    preferredTime: r.preferred_time.slice(0, 5),
    barangay: r.barangay,
    quoteTotal: r.quote_total === null ? null : Number(r.quote_total),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function listCustomerBookings(userId: string, limit = 100): Promise<{ items: BookingListItem[]; error: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select(`${LIST_COLUMNS}, establishment:establishments(name)`)
    .eq("customer_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) console.error("[bookings] customer list:", error.message, "(was migration 008 run?)");
  return { items: ((data ?? []) as ListRow[]).map((r) => toListItem(r, "customer")), error: !!error };
}

// Oldest first: requests are handled first come, first served.
export async function listBusinessBookings(establishmentId: string): Promise<{ items: BookingListItem[]; error: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select(LIST_COLUMNS)
    .eq("establishment_id", establishmentId)
    .order("created_at", { ascending: true })
    .limit(500);
  if (error) console.error("[bookings] business list:", error.message, "(was migration 008 run?)");
  return { items: ((data ?? []) as ListRow[]).map((r) => toListItem(r, "business")), error: !!error };
}

// ---------- One booking ----------
export type BookingPayment = {
  id: string;
  kind: "down_payment" | "balance";
  amount: number;
  method: string;
  referenceNo: string;
  status: "pending" | "approved" | "rejected";
  reviewNotes: string | null;
  createdAt: string;
  receiptUrl: string | null;
};

export type BookingDetail = BookingListItem & {
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  needsSiteVisit: boolean;
  addressLine: string;
  landmark: string | null;
  details: string;
  siteNotes: string | null;
  jobDetails: Record<string, unknown>;
  photoUrls: string[];
  surveyAt: string | null;
  /** true once the visit time has passed */
  surveyPassed: boolean;
  surveyNote: string | null;
  quoteItems: { label: string; amount: number }[];
  quoteNote: string | null;
  quoteDurationMinutes: number | null;
  quoteValidUntil: string | null;
  quotedAt: string | null;
  downPaymentPercent: number | null;
  downPaymentAmount: number | null;
  declineReason: string | null;
  cancelReason: string | null;
  business: { id: string; name: string; phone: string | null; barangay: string | null; address: string | null; tradeSlug: string | null } | null;
  policies: Policies;
  events: { id: number; kind: string; note: string | null; createdAt: string }[];
  payments: BookingPayment[];
};

const DETAIL_COLUMNS = `${LIST_COLUMNS}, customer_id, customer_phone, establishment_id, needs_site_visit, address_line, landmark,
  details, site_notes, job_details, photo_paths, survey_at, survey_note, quote_items, quote_note, quote_duration_minutes,
  quote_valid_until, quoted_at, down_payment_percent, down_payment_amount, decline_reason, cancel_reason,
  establishment:establishments(id, name, phone, barangay, address, trade:service_trades(slug))`;

type DetailRow = Omit<ListRow, "establishment"> & {
  customer_id: string;
  customer_phone: string | null;
  establishment_id: string;
  needs_site_visit: boolean;
  address_line: string;
  landmark: string | null;
  details: string;
  site_notes: string | null;
  job_details: Record<string, unknown> | null;
  photo_paths: string[] | null;
  survey_at: string | null;
  survey_note: string | null;
  quote_items: { label: string; amount: number | string }[] | null;
  quote_note: string | null;
  quote_duration_minutes: number | null;
  quote_valid_until: string | null;
  quoted_at: string | null;
  down_payment_percent: number | null;
  down_payment_amount: number | string | null;
  decline_reason: string | null;
  cancel_reason: string | null;
  establishment: One<{ id: string; name: string; phone: string | null; barangay: string | null; address: string | null; trade: One<{ slug: string }> }>;
};

async function signed(paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (paths.length === 0) return out;
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("booking-files").createSignedUrls(paths, LINK_SECONDS);
  if (error) {
    console.error("[bookings] signed links:", error.message);
    return out;
  }
  for (const item of data ?? []) if (item.path && item.signedUrl) out.set(item.path, item.signedUrl);
  return out;
}

// side = who is looking; the query is limited to their own bookings.
export async function loadBooking(
  bookingId: string,
  side: { customerId: string } | { establishmentId: string }
): Promise<BookingDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(bookingId)) return null;
  const supabase = await createClient();
  let query = supabase.from("bookings").select(DETAIL_COLUMNS).eq("id", bookingId);
  query = "customerId" in side ? query.eq("customer_id", side.customerId) : query.eq("establishment_id", side.establishmentId);
  const { data, error } = await query.maybeSingle();
  if (error) console.error("[bookings] detail:", error.message);
  const r = data as DetailRow | null;
  if (!r) return null;

  const [eventsRes, paymentsRes, polRes] = await Promise.all([
    supabase.from("booking_events").select("id, kind, note, created_at").eq("booking_id", r.id).order("id"),
    supabase
      .from("booking_payments")
      .select("id, kind, amount, method, reference_no, status, review_notes, created_at, receipt_path")
      .eq("booking_id", r.id)
      .order("created_at"),
    supabase.from("establishment_policies").select(POLICY_COLUMNS).eq("establishment_id", r.establishment_id).maybeSingle(),
  ]);
  if (eventsRes.error) console.error("[bookings] events:", eventsRes.error.message);
  if (paymentsRes.error) console.error("[bookings] payments:", paymentsRes.error.message);

  type PayRow = { id: string; kind: "down_payment" | "balance"; amount: number | string; method: string; reference_no: string; status: "pending" | "approved" | "rejected"; review_notes: string | null; created_at: string; receipt_path: string };
  const payRows = (paymentsRes.data ?? []) as PayRow[];
  const photoPaths = r.photo_paths ?? [];
  const links = await signed([...photoPaths, ...payRows.map((p) => p.receipt_path)]);
  const est = one(r.establishment);

  return {
    ...toListItem({ ...r, establishment: est ? { name: est.name } : null }, "customerId" in side ? "customer" : "business"),
    customerId: r.customer_id,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    needsSiteVisit: r.needs_site_visit,
    addressLine: r.address_line,
    landmark: r.landmark,
    details: r.details,
    siteNotes: r.site_notes,
    jobDetails: r.job_details ?? {},
    photoUrls: photoPaths.map((p) => links.get(p)).filter((u): u is string => !!u),
    surveyAt: r.survey_at,
    surveyPassed: !!r.survey_at && new Date(r.survey_at).getTime() <= Date.now(),
    surveyNote: r.survey_note,
    quoteItems: (r.quote_items ?? []).map((i) => ({ label: i.label, amount: Number(i.amount) })),
    quoteNote: r.quote_note,
    quoteDurationMinutes: r.quote_duration_minutes,
    quoteValidUntil: r.quote_valid_until,
    quotedAt: r.quoted_at,
    downPaymentPercent: r.down_payment_percent,
    downPaymentAmount: r.down_payment_amount === null ? null : Number(r.down_payment_amount),
    declineReason: r.decline_reason,
    cancelReason: r.cancel_reason,
    business: est
      ? { id: est.id, name: est.name, phone: est.phone, barangay: est.barangay, address: est.address, tradeSlug: one(est.trade)?.slug ?? null }
      : null,
    policies: policiesFromRow(polRes.data),
    events: ((eventsRes.data ?? []) as { id: number; kind: string; note: string | null; created_at: string }[]).map((e) => ({
      id: e.id,
      kind: e.kind,
      note: e.note,
      createdAt: e.created_at,
    })),
    payments: payRows.map((p) => ({
      id: p.id,
      kind: p.kind,
      amount: Number(p.amount),
      method: p.method,
      referenceNo: p.reference_no,
      status: p.status,
      reviewNotes: p.review_notes,
      createdAt: p.created_at,
      receiptUrl: links.get(p.receipt_path) ?? null,
    })),
  };
}