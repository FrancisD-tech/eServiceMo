import { randomUUID } from "node:crypto";
import { failure, readJson, success } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth/service";
import { createClient } from "@/lib/supabase/server";
import { loadBusinessPublic } from "@/lib/bookings/data";
import { rpcFailure } from "@/lib/bookings/errors";
import { validateMenuBooking } from "@/lib/bookings/validation";
import { bookingStyleOf } from "@/lib/trades";

export async function POST(request: Request) {
  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const user = await getCurrentUser();
  if (!user) return failure(401, "not_authenticated", "Log in first.");
  if (user.role !== "customer" || !user.registrationCompleted) return failure(403, "not_allowed", "Only customer accounts can book.");

  const body = (parsed.body ?? {}) as Record<string, unknown>;
  const business = await loadBusinessPublic(typeof body.establishmentId === "string" ? body.establishmentId : "");
  if (!business) return failure(404, "service_unavailable", "This business is not taking bookings right now.");
  if (bookingStyleOf(business.tradeSlug) !== "menu") return failure(400, "wrong_style", "This business is booked one service at a time.");

  const checked = validateMenuBooking(body, business.policies);
  if (!checked.ok) return failure(400, "validation_failed", "Please fix the highlighted fields.", checked.errors);
  const v = checked.value;

  // every picked service must be one this business shows
  const offered = new Set(business.services.map((s) => s.id));
  const bad = v.persons.findIndex((p) => p.serviceIds.some((id) => !offered.has(id)));
  if (bad >= 0) {
    const msg = "One of these services is no longer offered. Pick again.";
    return failure(409, "service_unavailable", msg, { [`persons.${bad}.services`]: msg });
  }

  const id = randomUUID();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_menu_booking", {
    p_id: id,
    p_establishment_id: business.id,
    p_persons: v.persons.map((p) => ({ position: p.position, label: p.label })),
    p_items: v.persons.flatMap((p) => p.serviceIds.map((sid) => ({ person: p.position, service_id: sid }))),
    p_preferred_date: v.preferredDate,
    p_preferred_time: v.preferredTime,
    p_barangay: v.barangay,
    p_address_line: v.addressLine,
    p_landmark: v.landmark,
    p_notes: v.notes,
    p_site_notes: v.siteNotes,
    p_municipality: v.municipality,
    p_province: v.province,
    p_latitude: v.pin?.lat ?? null,
    p_longitude: v.pin?.lng ?? null,
  });
  if (error) return rpcFailure(error, "menu booking");
  const row = Array.isArray(data) ? data[0] : data;
  return success({ id: row?.id ?? id, refNo: row?.ref_no ?? null }, 201);
}