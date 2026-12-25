import { createClient } from "@/lib/supabase/server";
import type { Service } from "@/lib/business/format";
import { SERVICE_COLUMNS, toService, type ServiceRow } from "@/lib/business/service-row";

export type { Service };

// Everything the business owner pages show, read with the owner's session.

export type PermitStatus = "none" | "pending" | "approved" | "rejected";

export type BusinessHomeData = {
  establishment: {
    id: string;
    name: string;
    status: "pending" | "approved" | "rejected";
    tradeName: string | null;
    tradeSlug: string | null;
    barangay: string | null;
    address: string | null;
    phone: string | null;
    permitNumber: string | null;
    description: string | null;
  };
  permit: { status: PermitStatus; submittedAt: string | null; reviewNotes: string | null };
  services: Service[];
};

type TradeEmbed = { name: string; slug: string } | { name: string; slug: string }[] | null;

export async function loadBusinessHome(establishmentId: string): Promise<BusinessHomeData | null> {
  const supabase = await createClient();
  const [estRes, permitRes, servicesRes] = await Promise.all([
    supabase
      .from("establishments")
      .select("id, name, status, barangay, address, phone, permit_number, description, trade:service_trades(name, slug)")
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
      .select(SERVICE_COLUMNS)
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
  const t = Array.isArray(trade) ? (trade[0] ?? null) : trade;
  return {
    establishment: {
      id: e.id,
      name: e.name,
      status: e.status,
      tradeName: t?.name ?? null,
      tradeSlug: t?.slug ?? null,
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
    services: ((servicesRes.data ?? []) as ServiceRow[]).map(toService),
  };
}

// Just the kind of business (e.g. "beauty-wellness"), for pages that change by trade.
export async function loadTradeSlug(establishmentId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("establishments")
    .select("trade:service_trades(slug)")
    .eq("id", establishmentId)
    .maybeSingle();
  if (error) console.error("[business] trade:", error.message);
  const t = data?.trade as { slug: string } | { slug: string }[] | null | undefined;
  return (Array.isArray(t) ? t[0]?.slug : t?.slug) ?? null;
}