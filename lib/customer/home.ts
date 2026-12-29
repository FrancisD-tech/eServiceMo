import { OPEN_STATUSES, STATUS_INFO } from "@/lib/bookings/status";
import { loadRatingSummaries, type RatingSummary } from "@/lib/ratings";
import { createClient } from "@/lib/supabase/server";
import { isPhoneStatus, type PhoneStatus } from "@/lib/phone";
import { listCustomerBookings, type BookingListItem } from "@/lib/bookings/data";

// Data for the customer pages. Uses the customer's own login, so they only
// get what the database allows them to see.

export type VerificationStatus = "none" | "pending" | "approved" | "rejected";

export type CustomerHomeData = {
  profile: {
    fullName: string | null;
    phone: string | null;
    // set by businesses after they call (migration 012)
    phoneStatus: PhoneStatus;
    suspended: boolean;
    barangay: string | null;
    addressLine: string | null;
    municipality: string | null;
    province: string | null;
    pin: { lat: number; lng: number } | null;
  };
  verification: {
    status: VerificationStatus;
    idType: string | null;
    submittedAt: string | null;
    reviewNotes: string | null;
  };
    partners: { id: string; name: string; barangay: string | null; tradeSlug: string | null; logoPath: string | null; rating: RatingSummary | null }[];
  partnersError: boolean;
  /** The booking that matters most now (home page only). */
  currentBooking: BookingListItem | null;
  /** How many bookings wait for the customer to do something. */
  needYou: number;
  /** Latest 3 of the other bookings (home page only). */
  recentBookings: BookingListItem[];
};

const needsCustomer = (b: BookingListItem) => STATUS_INFO[b.status].customerTone === "action";

// Something to do comes first, then a job that is happening, then a confirmed one.
function rank(b: BookingListItem): number {
  if (needsCustomer(b)) return 0;
  if (b.status === "on_the_way" || b.status === "in_progress") return 1;
  if (b.status === "scheduled" || b.status === "ready_to_schedule") return 2;
  return 3;
}

type TradeEmbed = { slug: string } | { slug: string }[] | null;

export async function loadCustomerHome(
  userId: string,
  { includePartners = true }: { includePartners?: boolean } = {}
): Promise<CustomerHomeData | null> {
  const supabase = await createClient();

  const [profileRes, verificationRes, partnersRes, bookingsRes, ratings] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, phone, phone_status, barangay, address_line, municipality, province, latitude, longitude, suspended_at")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("id_verifications")
      .select("status, id_type, created_at, review_notes")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    // customers only see approved businesses
    includePartners
      ? supabase
          .from("establishments")
          .select("id, name, barangay, logo_path, trade:service_trades(slug)")
          .eq("status", "approved")
          .is("suspended_at", null)
          .order("name")
      : Promise.resolve({ data: [], error: null }),
    includePartners ? listCustomerBookings(userId, 50) : Promise.resolve({ items: [], error: false }),
    includePartners ? loadRatingSummaries() : Promise.resolve(new Map<string, RatingSummary>()),
  ]);

  if (profileRes.error || !profileRes.data) {
    console.error("[customer] profile:", profileRes.error?.message ?? "no row");
    return null;
  }
  if (verificationRes.error) {
    console.error("[customer] id_verifications:", verificationRes.error.message);
  }
  if (partnersRes.error) {
    console.error("[customer] establishments:", partnersRes.error.message);
  }

  const v = verificationRes.data;
  const bookings = bookingsRes.items;
  // the newest one wins when two are equally important
  const current = bookings.filter((b) => OPEN_STATUSES.includes(b.status)).sort((a, b) => rank(a) - rank(b))[0] ?? null;
  return {
    profile: {
      fullName: profileRes.data.full_name,
      phone: profileRes.data.phone,
      phoneStatus: isPhoneStatus(profileRes.data.phone_status) ? profileRes.data.phone_status : "unconfirmed",
      suspended: !!profileRes.data.suspended_at,
      barangay: profileRes.data.barangay,
      addressLine: profileRes.data.address_line,
      municipality: profileRes.data.municipality,
      province: profileRes.data.province,
      pin:
        typeof profileRes.data.latitude === "number" && typeof profileRes.data.longitude === "number"
          ? { lat: profileRes.data.latitude, lng: profileRes.data.longitude }
          : null,
    },
    verification: {
      status: (v?.status as VerificationStatus | undefined) ?? "none",
      idType: v?.id_type ?? null,
      submittedAt: v?.created_at ?? null,
      reviewNotes: v?.review_notes ?? null,
    },
    partners: (partnersRes.data ?? []).map((row) => {
      const trade = row.trade as TradeEmbed;
      const slug = Array.isArray(trade) ? trade[0]?.slug ?? null : trade?.slug ?? null;
      return { id: row.id, name: row.name, barangay: row.barangay, tradeSlug: slug, logoPath: row.logo_path, rating: ratings.get(row.id) ?? null };
    }),
    partnersError: !!partnersRes.error,
    currentBooking: current,
    needYou: bookings.filter(needsCustomer).length,
    recentBookings: bookings.filter((b) => b.id !== current?.id).slice(0, 3),
  };
}