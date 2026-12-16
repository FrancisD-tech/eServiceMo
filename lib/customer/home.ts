import { createClient } from "@/lib/supabase/server";
import { listCustomerBookings, type BookingListItem } from "@/lib/bookings/data";

// Everything the customer home page shows, read with the customer's own
// session, so the database access rules decide what they may see.

export type VerificationStatus = "none" | "pending" | "approved" | "rejected";

export type CustomerHomeData = {
  profile: {
    fullName: string | null;
    phone: string | null;
    barangay: string | null;
    addressLine: string | null;
  };
  verification: {
    status: VerificationStatus;
    idType: string | null;
    submittedAt: string | null;
    reviewNotes: string | null;
  };
  partners: { id: string; name: string; barangay: string | null; tradeSlug: string | null }[];
  partnersError: boolean;
  /** Latest 3 bookings (home page only). */
  recentBookings: BookingListItem[];
};

type TradeEmbed = { slug: string } | { slug: string }[] | null;

export async function loadCustomerHome(
  userId: string,
  { includePartners = true }: { includePartners?: boolean } = {}
): Promise<CustomerHomeData | null> {
  const supabase = await createClient();

  const [profileRes, verificationRes, partnersRes, bookingsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, phone, barangay, address_line")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("id_verifications")
      .select("status, id_type, created_at, review_notes")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    // Only approved businesses are visible to customers (migration 001 rules).
    includePartners
      ? supabase
          .from("establishments")
          .select("id, name, barangay, trade:service_trades(slug)")
          .eq("status", "approved")
          .order("name")
      : Promise.resolve({ data: [], error: null }),
    includePartners ? listCustomerBookings(userId, 3) : Promise.resolve({ items: [], error: false }),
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
  return {
    profile: {
      fullName: profileRes.data.full_name,
      phone: profileRes.data.phone,
      barangay: profileRes.data.barangay,
      addressLine: profileRes.data.address_line,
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
      return { id: row.id, name: row.name, barangay: row.barangay, tradeSlug: slug };
    }),
    partnersError: !!partnersRes.error,
    recentBookings: bookingsRes.items,
  };
}