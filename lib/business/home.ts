import { createClient } from "@/lib/supabase/server";
import type { Service } from "@/lib/business/format";

export type { Service };


export type PermitStatus = "none" | "pending" | "approved" | "rejected";

export type BusinessHomeData = {
  establishment: {
    id: string;
    name: string;
    status: "pending" | "approved" | "rejected";
    tradeName: string | null;
    barangay: string | null;
    address: string | null;
    phone: string | null;
    permitNumber: string | null;
    description: string | null;
  };
  permit: { status: PermitStatus; submittedAt: string | null; reviewNotes: string | null };
  services: Service[];
};

type TradeEmbed = { name: string } | { name: string }[] | null;

export async function loadBusinessHome(establishmentId: string): Promise<BusinessHomeData | null> {
  const supabase = await createClient();
  const [estRes, permitRes, servicesRes] = await Promise.all([
    supabase
      .from("establishments")
      .select("id, name, status, barangay, address, phone, permit_number, description, trade:service_trades(name)")
      .eq("id", establishmentId)
      .maybeSingle(),
    supabase
      .from("business_permits")
      .select("status, created_at, review_notes")
      .eq("establishment_id", establishmentId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("services")
      .select("id, name, description, price_from, duration_minutes, needs_site_visit, is_active")
      .eq("establishment_id", establishmentId)
      .order("created_at"),
  ]);

  if (estRes.error || !estRes.data) {
    console.error("[business] establishment:", estRes.error?.message ?? "no row");
    return null;
  }
  if (permitRes.error) console.error("[business] permit:", permitRes.error.message);
  if (servicesRes.error) console.error("[business] services:", servicesRes.error.message, "(was migration 006 run?)");

  const e = estRes.data;
  const trade = e.trade as TradeEmbed;
  return {
    establishment: {
      id: e.id,
      name: e.name,
      status: e.status,
      tradeName: Array.isArray(trade) ? trade[0]?.name ?? null : trade?.name ?? null,
      barangay: e.barangay,
      address: e.address,
      phone: e.phone,
      permitNumber: e.permit_number,
      description: e.description ?? null,
    },
    permit: {
      status: (permitRes.data?.status as PermitStatus | undefined) ?? "none",
      submittedAt: permitRes.data?.created_at ?? null,
      reviewNotes: permitRes.data?.review_notes ?? null,
    },
    services: (servicesRes.data ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      priceFrom: Number(s.price_from),
      durationMinutes: s.duration_minutes,
      needsSiteVisit: s.needs_site_visit,
      isActive: s.is_active,
    })),
  };
}