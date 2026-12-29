import { createClient } from "@/lib/supabase/server";
import type { Service } from "@/lib/business/format";
import { SERVICE_COLUMNS, toService, type ServiceRow } from "@/lib/business/service-row";
import { POLICY_COLUMNS, policiesFromRow, type Policies } from "@/lib/bookings/policies";
import { isBookingStatus, type BookingStatus } from "@/lib/bookings/status";
import { isPhoneStatus, type PhoneStatus } from "@/lib/phone";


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
  logoPath: string | null;
  pin: { lat: number; lng: number } | null;
  policies: Policies;
  services: Service[];
};

type EstRow = {
  id: string;
  name: string;
  logo_path: string | null;
  description: string | null;
  barangay: string | null;
  address: string | null;
  phone: string | null;
  latitude: number | null;
  longitude: number | null;
  trade: One<{ slug: string; name: string }>;
};

// An approved business as customers see it.
export async function loadBusinessPublic(establishmentId: string): Promise<BusinessPublic | null> {
  if (!/^[0-9a-f-]{36}$/i.test(establishmentId)) return null;
  const supabase = await createClient();
  const [estRes, polRes, svcRes] = await Promise.all([
    supabase
      .from("establishments")
      .select("id, name, logo_path, description, barangay, address, phone, latitude, longitude, trade:service_trades(slug, name)")
      .eq("id", establishmentId)
      .eq("status", "approved")
      .is("suspended_at", null)
      .maybeSingle(),
    supabase.from("establishment_policies").select(POLICY_COLUMNS).eq("establishment_id", establishmentId).maybeSingle(),
    supabase
      .from("services")
      .select(SERVICE_COLUMNS)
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
    logoPath: e.logo_path,
    pin: typeof e.latitude === "number" && typeof e.longitude === "number" ? { lat: e.latitude, lng: e.longitude } : null,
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
  // the agreed date, once it is set
  scheduledAt: string | null;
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
  scheduled_at: string | null;
  barangay: string;
  quote_total: number | string | null;
  created_at: string;
  updated_at: string;
  establishment?: One<{ name: string }>;
};

const LIST_COLUMNS =
    "id, ref_no, status, service_name, customer_name, preferred_date, preferred_time, scheduled_at, barangay, quote_total, created_at, updated_at";

function toListItem(r: ListRow, side: "customer" | "business"): BookingListItem {
  return {
    id: r.id,
    refNo: r.ref_no,
    status: isBookingStatus(r.status) ? r.status : "requested",
    serviceName: r.service_name,
    otherParty: side === "customer" ? (one(r.establishment ?? null)?.name ?? "Business") : r.customer_name,
    preferredDate: r.preferred_date,
    preferredTime: r.preferred_time.slice(0, 5),
    scheduledAt: r.scheduled_at,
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
// an extra charge; it counts only when the customer agreed
export type BookingCharge = { id: string; label: string; amount: number; reason: string; status: "pending" | "agreed" | "refused" };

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

// who was chosen for the job (migration 016)
export type CrewMember = { staffId: string; name: string; skill: string; label: string };

export type BookingItem = {
  // null when the service was deleted
  serviceId: string | null;
  serviceName: string;
  category: string | null;
  pricing: "fixed" | "starts_at";
  price: number;
  minMinutes: number | null;
  maxMinutes: number;
  // catering (migration 014): what it is, how many, which size, and the line total
  kind: "service" | "package" | "dish" | "addon";
  quantity: number;
  sizeLabel: string | null;
  unit: "fixed" | "per_guest";
  lineTotal: number;
};

export type BookingPerson = { position: number; label: string | null; items: BookingItem[] };

export type BookingDetail = BookingListItem & {
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  // set by businesses after they call (migration 012)
  customerPhoneStatus: PhoneStatus;
  needsSiteVisit: boolean;
  addressLine: string;
  municipality: string | null;
  province: string | null;
  pin: { lat: number; lng: number } | null;
  landmark: string | null;
  details: string;
  siteNotes: string | null;
  jobDetails: Record<string, unknown>;
  photoUrls: string[];
  // menu bookings: who is booked and what each person picked
  persons: BookingPerson[];
  distanceKm: number | null;
  transportEstimate: number | null;
  // catering: number of guests, and the two questions (null = not asked)
  guests: number | null;
  wantsCrew: boolean | null;
  wantsDecor: boolean | null;
  decorNotes: string | null;
  // the job (migration 015)
  scheduledAt: string | null;
  // a new date waiting for the customer's answer
  offerAt: string | null;
  offerNote: string | null;
  // ticked steps and when: { supplies: "2026-12-26T02:10:00Z" }
  checklist: Record<string, string>;
  charges: BookingCharge[];
  crew: CrewMember[];
  // the owner said this job needs no staff (migration 025)
  noCrew: boolean;
  finalTotal: number | null;
  // confirmed payments, and what is still to pay
  paid: number;
  balance: number;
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
  business: { id: string; name: string; phone: string | null; barangay: string | null; address: string | null; tradeSlug: string | null; suspended: boolean } | null;
  policies: Policies;
  events: { id: number; kind: string; note: string | null; createdAt: string }[];
  payments: BookingPayment[];
};

const DETAIL_COLUMNS = `${LIST_COLUMNS}, customer_id, customer_phone, establishment_id, needs_site_visit, address_line, landmark,
  municipality, province, latitude, longitude, distance_km, transport_estimate, guests,
  wants_crew, wants_decor, decor_notes, no_crew, scheduled_at, offer_at, offer_note, checklist, final_total,
  details, site_notes, job_details, photo_paths, survey_at, survey_note, quote_items, quote_note, quote_duration_minutes,
  quote_valid_until, quoted_at, down_payment_percent, down_payment_amount, decline_reason, cancel_reason,
  establishment:establishments(id, name, phone, barangay, address, suspended_at, trade:service_trades(slug))`;

type DetailRow = Omit<ListRow, "establishment"> & {
  customer_id: string;
  // catering (migration 014)
  guests: number | null;
  // migration 015
  wants_crew: boolean | null;
  no_crew: boolean | null;
  wants_decor: boolean | null;
  decor_notes: string | null;
  scheduled_at: string | null;
  offer_at: string | null;
  offer_note: string | null;
  checklist: Record<string, string> | null;
  final_total: number | string | null;
  customer_phone: string | null;
  establishment_id: string;
  needs_site_visit: boolean;
  address_line: string;
  municipality: string | null;
  province: string | null;
  latitude: number | null;
  longitude: number | null;
  distance_km: number | string | null;
  transport_estimate: number | string | null;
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
  establishment: One<{ id: string; name: string; phone: string | null; barangay: string | null; address: string | null; suspended_at: string | null; trade: One<{ slug: string }> }>;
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

  const [eventsRes, paymentsRes, polRes, personsRes, itemsRes, phoneRes, chargesRes, crewRes] = await Promise.all([
    supabase.from("booking_events").select("id, kind, note, created_at").eq("booking_id", r.id).order("id"),
    supabase
      .from("booking_payments")
      .select("id, kind, amount, method, reference_no, status, review_notes, created_at, receipt_path")
      .eq("booking_id", r.id)
      .order("created_at"),
    supabase.from("establishment_policies").select(POLICY_COLUMNS).eq("establishment_id", r.establishment_id).maybeSingle(),
    supabase.from("booking_persons").select("position, label").eq("booking_id", r.id).order("position"),
    supabase
      .from("booking_items")
      .select("person_position, service_id, service_name, category, pricing, price, duration_min_minutes, duration_max_minutes, kind, quantity, size_label, unit, line_total")
      .eq("booking_id", r.id),
    supabase.rpc("booking_customer_phone_status", { p_booking_id: r.id }),
    supabase.from("booking_charges").select("id, label, amount, reason, status").eq("booking_id", r.id).order("created_at"),
    supabase.rpc("booking_crew_list", { p_booking_id: r.id }),
  ]);
  if (crewRes.error) console.error("[bookings] crew:", crewRes.error.message, "(was migration 016 run?)");
  if (chargesRes.error) console.error("[bookings] charges:", chargesRes.error.message, "(was migration 015 run?)");
  if (phoneRes.error) console.error("[bookings] phone status:", phoneRes.error.message, "(was migration 012 run?)");
  if (personsRes.error) console.error("[bookings] persons:", personsRes.error.message, "(was migration 011 run?)");
  if (itemsRes.error) console.error("[bookings] items:", itemsRes.error.message, "(was migration 011 run?)");
  if (eventsRes.error) console.error("[bookings] events:", eventsRes.error.message);
  if (paymentsRes.error) console.error("[bookings] payments:", paymentsRes.error.message);

  type PayRow = { id: string; kind: "down_payment" | "balance"; amount: number | string; method: string; reference_no: string | null; status: "pending" | "approved" | "rejected"; review_notes: string | null; created_at: string; receipt_path: string | null };
  const payRows = (paymentsRes.data ?? []) as PayRow[];
  const photoPaths = r.photo_paths ?? [];
  const links = await signed([...photoPaths, ...payRows.flatMap((p) => p.receipt_path ?? [])]);
  const est = one(r.establishment);

  type ItemRow = {
    person_position: number;
    service_id: string | null;
    service_name: string;
    category: string | null;
    pricing: string;
    price: number | string;
    duration_min_minutes: number | null;
    duration_max_minutes: number;
    kind: string | null;
    quantity: number | null;
    size_label: string | null;
    unit: string | null;
    line_total: number | string | null;
  };
  const itemRows = (itemsRes.data ?? []) as ItemRow[];
  const persons: BookingPerson[] = ((personsRes.data ?? []) as { position: number; label: string | null }[]).map((p) => ({
    position: p.position,
    label: p.label,
    items: itemRows
      .filter((i) => i.person_position === p.position)
      .map((i) => ({
        serviceId: i.service_id,
        serviceName: i.service_name,
        category: i.category,
        pricing: i.pricing === "fixed" ? "fixed" : "starts_at",
        price: Number(i.price),
        minMinutes: i.duration_min_minutes,
        maxMinutes: i.duration_max_minutes,
        kind: i.kind === "package" || i.kind === "dish" || i.kind === "addon" ? i.kind : "service",
        quantity: i.quantity ?? 1,
        sizeLabel: i.size_label,
        unit: i.unit === "per_guest" ? "per_guest" : "fixed",
        lineTotal: i.line_total == null ? Number(i.price) : Number(i.line_total),
      })),
  }));
  const num = (v: number | string | null) => (v === null ? null : Number(v));
  const charges = ((chargesRes.data ?? []) as (Omit<BookingCharge, "amount"> & { amount: number | string })[]).map((c) => ({ ...c, amount: Number(c.amount) }));
  const paid = payRows.filter((p) => p.status === "approved").reduce((t, p) => t + Number(p.amount), 0);
  // before the final bill: quotation + agreed extras
  const total = num(r.final_total ?? null) ?? charges.filter((c) => c.status === "agreed").reduce((t, c) => t + c.amount, Number(r.quote_total ?? 0));

  return {
    ...toListItem({ ...r, establishment: est ? { name: est.name } : null }, "customerId" in side ? "customer" : "business"),
    customerId: r.customer_id,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    customerPhoneStatus: isPhoneStatus(phoneRes.data) ? phoneRes.data : "unconfirmed",
    needsSiteVisit: r.needs_site_visit,
    addressLine: r.address_line,
    municipality: r.municipality,
    province: r.province,
    pin: typeof r.latitude === "number" && typeof r.longitude === "number" ? { lat: r.latitude, lng: r.longitude } : null,
    landmark: r.landmark,
    details: r.details,
    siteNotes: r.site_notes,
    jobDetails: r.job_details ?? {},
    photoUrls: photoPaths.map((p) => links.get(p)).filter((u): u is string => !!u),
    persons,
    distanceKm: num(r.distance_km),
    transportEstimate: num(r.transport_estimate),
    guests: r.guests ?? null,
    wantsCrew: r.wants_crew ?? null,
    wantsDecor: r.wants_decor ?? null,
    decorNotes: r.decor_notes ?? null,
    noCrew: r.no_crew ?? false,
    scheduledAt: r.scheduled_at ?? null,
    offerAt: r.offer_at ?? null,
    offerNote: r.offer_note ?? null,
    checklist: r.checklist ?? {},
    charges,
    crew: ((crewRes.data ?? []) as { staff_id: string; name: string; skill: string; label: string }[]).map((c) => ({ staffId: c.staff_id, name: c.name, skill: c.skill, label: c.label })),
    finalTotal: num(r.final_total ?? null),
    paid: Math.round(paid * 100) / 100,
    balance: Math.max(0, Math.round((total - paid) * 100) / 100),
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
      ? { id: est.id, name: est.name, phone: est.phone, barangay: est.barangay, address: est.address, tradeSlug: one(est.trade)?.slug ?? null, suspended: !!est.suspended_at }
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
      referenceNo: p.reference_no ?? "",
      status: p.status,
      reviewNotes: p.review_notes,
      createdAt: p.created_at,
      receiptUrl: p.receipt_path ? (links.get(p.receipt_path) ?? null) : null,
    })),
  };
}