import { isPricing, isServiceKind, type DishSize, type Service } from "@/lib/business/format";

// One place for the services columns we read and how they map to Service.

export const SERVICE_COLUMNS =
  "id, name, description, category, pricing, price_from, duration_min_minutes, duration_minutes, needs_site_visit, is_active, kind, price_unit, min_guests, includes, sizes, addon_role";

export type ServiceRow = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  pricing: string | null;
  price_from: number | string;
  duration_min_minutes: number | null;
  duration_minutes: number;
  needs_site_visit: boolean;
  is_active: boolean;
  kind: string | null;
  price_unit: string | null;
  min_guests: number | null;
  includes: string | null;
  sizes: unknown;
  addon_role: string | null;
};

// the database checks sizes too; this just keeps bad data from crashing a page
function toSizes(raw: unknown): DishSize[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const out: DishSize[] = [];
  for (const x of raw) {
    const r = (x ?? {}) as Record<string, unknown>;
    const price = Number(r.price);
    if (typeof r.label !== "string" || !Number.isFinite(price)) return null;
    out.push({ label: r.label, serves: typeof r.serves === "number" ? r.serves : null, price });
  }
  return out;
}

export function toService(r: ServiceRow): Service {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    category: r.category,
    pricing: isPricing(r.pricing) ? r.pricing : "starts_at",
    priceFrom: Number(r.price_from),
    durationMinMinutes: r.duration_min_minutes,
    durationMinutes: r.duration_minutes,
    needsSiteVisit: r.needs_site_visit,
    isActive: r.is_active,
    kind: isServiceKind(r.kind) ? r.kind : "service",
    priceUnit: r.price_unit === "per_guest" ? "per_guest" : "fixed",
    minGuests: r.min_guests,
    includes: r.includes,
    sizes: toSizes(r.sizes),
    addonRole: r.addon_role === "crew" || r.addon_role === "decor" ? r.addon_role : null,
  };
}