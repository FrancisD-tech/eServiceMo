import { createClient } from "@/lib/supabase/server";

// Server-only: star ratings (migration 024). The database checks who may see what.

export type RatingSummary = { average: number; total: number };
export type RatingComment = { id: string; stars: number; comment: string; name: string; ratedAt: string };
export type AdminRating = RatingComment & { hidden: boolean };
export type BookingRating = {
  stars: number;
  comment: string | null;
  // by the admin; the stars still count
  hidden: boolean;
  ratedAt: string;
  changeUntil: string;
  canChange: boolean;
};
export type BookingToRate = { id: string; service: string; business: string };

type SummaryRow = { establishment_id: string; average: number | string; total: number | string };
type CommentRow = { id: string; stars: number; comment: string; name: string; rated_at: string; hidden?: boolean };

function log(what: string, error: { message: string } | null) {
  if (error) console.error(`[ratings] ${what}:`, error.message, "(was migration 024 run?)");
}
const toComment = (r: CommentRow): RatingComment => ({ id: r.id, stars: r.stars, comment: r.comment, name: r.name, ratedAt: r.rated_at });

// all businesses, for the list. No rating yet = not in the map.
export async function loadRatingSummaries(): Promise<Map<string, RatingSummary>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rating_summary");
  log("summary", error);
  return new Map(((data ?? []) as SummaryRow[]).map((r) => [r.establishment_id, { average: Number(r.average), total: Number(r.total) }]));
}

// one business: the average and the latest 20 comments
export async function loadBusinessRatings(establishmentId: string): Promise<{ summary: RatingSummary | null; comments: RatingComment[] }> {
  const supabase = await createClient();
  const [sum, list] = await Promise.all([
    supabase.rpc("rating_summary", { p_establishment_id: establishmentId }),
    supabase.rpc("business_ratings", { p_establishment_id: establishmentId }),
  ]);
  log("business summary", sum.error);
  log("comments", list.error);
  const s = ((sum.data ?? []) as SummaryRow[])[0];
  return { summary: s ? { average: Number(s.average), total: Number(s.total) } : null, comments: ((list.data ?? []) as CommentRow[]).map(toComment) };
}

export async function loadBookingRating(bookingId: string): Promise<BookingRating | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("booking_rating", { p_booking_id: bookingId });
  log("booking", error);
  const r = data as { stars: number; comment: string | null; hidden: boolean; rated_at: string; change_until: string; can_change: boolean } | null;
  return r ? { stars: r.stars, comment: r.comment, hidden: r.hidden, ratedAt: r.rated_at, changeUntil: r.change_until, canChange: r.can_change } : null;
}

// the booking the pop-up asks about, or null
export async function loadBookingToRate(bookingId?: string): Promise<BookingToRate | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_booking_to_rate", { p_booking_id: bookingId ?? null });
  log("to rate", error);
  return (data as BookingToRate | null) ?? null;
}

export async function loadAdminRatings(establishmentId: string): Promise<{ items: AdminRating[]; error: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_ratings", { p_establishment_id: establishmentId });
  log("admin", error);
  return { items: ((data ?? []) as CommentRow[]).map((r) => ({ ...toComment(r), hidden: !!r.hidden })), error: !!error };
}