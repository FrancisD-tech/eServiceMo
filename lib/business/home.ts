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
    // by the admin (migration 020)
    suspended: boolean;
    tradeName: string | null;
    tradeSlug: string | null;
    barangay: string | null;
    address: string | null;
    phone: string | null;
    permitNumber: string | null;
    description: string | null;
    logoPath: string | null;
  };
  permit: {
    status: PermitStatus;
    submittedAt: string | null;
    reviewNotes: string | null;
    // "2026-12-31", or null when the admin has not added it yet
    expiresOn: string | null;
    // a newer permit sent while the approved one is still in use
    renewal: "pending" | "rejected" | null;
    renewalSentAt: string | null;
    renewalNotes: string | null;
  };
  services: Service[];
};

type TradeEmbed = { name: string; slug: string } | { name: string; slug: string }[] | null;

export async function loadBusinessHome(establishmentId: string): Promise<BusinessHomeData | null> {
  const supabase = await createClient();
  const [estRes, permitRes, servicesRes] = await Promise.all([
    supabase
      .from("establishments")
      .select("id, name, status, suspended_at, barangay, address, phone, permit_number, description, logo_path, trade:service_trades(name, slug)")
      .eq("id", establishmentId)
      .maybeSingle(),
    supabase
      .from("business_permits")
      .select("status, created_at, review_notes, expires_on, replaced_at")
      .eq("establishment_id", establishmentId)
      .order("created_at", { ascending: false })
      .limit(20),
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
  if (permitRes.error) console.error("[business] permit:", permitRes.error.message, "(was migration 021 run?)");
  if (servicesRes.error) console.error("[business] services:", servicesRes.error.message, "(was migration 006 run?)");

  const permits = (permitRes.data ?? []) as { status: "pending" | "approved" | "rejected"; created_at: string; review_notes: string | null; expires_on: string | null; replaced_at: string | null }[];
  const latest = permits[0];
  // the approved one in use, or the last one sent
  const current = permits.find((p) => p.status === "approved" && !p.replaced_at);
  const shown = current ?? latest;
  const newer = current && latest !== current && latest.status !== "approved" ? latest : null;

  const e = estRes.data;
  const trade = e.trade as TradeEmbed;
  const t = Array.isArray(trade) ? (trade[0] ?? null) : trade;
  return {
    establishment: {
      id: e.id,
      name: e.name,
      status: e.status,
      suspended: !!e.suspended_at,
      tradeName: t?.name ?? null,
      tradeSlug: t?.slug ?? null,
      barangay: e.barangay,
      address: e.address,
      phone: e.phone,
      permitNumber: e.permit_number,
      description: e.description ?? null,
      logoPath: e.logo_path ?? null,
    },
    permit: {
      status: shown?.status ?? "none",
      submittedAt: shown?.created_at ?? null,
      reviewNotes: shown?.review_notes ?? null,
      expiresOn: shown?.expires_on ?? null,
      renewal: newer && newer.status !== "approved" ? newer.status : null,
      renewalSentAt: newer?.created_at ?? null,
      renewalNotes: newer?.review_notes ?? null,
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