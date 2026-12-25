export type Pricing = "fixed" | "starts_at";

// catering items are packages, dishes or add-ons; other trades use "service"
export type ServiceKind = "service" | "package" | "dish" | "addon";
export type AddonRole = "crew" | "decor";
export type PriceUnit = "fixed" | "per_guest";
// one size of a dish, e.g. { label: "Large", serves: 60, price: 10000 }
export type DishSize = { label: string; serves: number | null; price: number };

export type Service = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  pricing: Pricing;
  priceFrom: number;
  // shortest time, if set; durationMinutes is the longest
  durationMinMinutes: number | null;
  durationMinutes: number;
  needsSiteVisit: boolean;
  isActive: boolean;
  // catering (migration 014)
  kind: ServiceKind;
  priceUnit: PriceUnit;
  minGuests: number | null;
  includes: string | null;
  sizes: DishSize[] | null;
  // serving crew or decorator, asked as a yes/no question (migration 015)
  addonRole: AddonRole | null;
};

export function formatPeso(n: number): string {
  return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(n);
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} ${h === 1 ? "hour" : "hours"}` : `${h} h ${m} min`;
}

// "1–2 hours", "30 min – 1 h 30 min", or just "2 hours"
export function formatTimeRange(minMinutes: number | null, maxMinutes: number): string {
  if (!minMinutes || minMinutes >= maxMinutes) return formatDuration(maxMinutes);
  if (minMinutes % 60 === 0 && maxMinutes % 60 === 0) return `${minMinutes / 60}–${maxMinutes / 60} hours`;
  return `${formatDuration(minMinutes)} – ${formatDuration(maxMinutes)}`;
}

// "₱150.00" for fixed prices, "From ₱150.00" otherwise
export function formatPrice(pricing: Pricing, amount: number): string {
  return pricing === "fixed" ? formatPeso(amount) : `From ${formatPeso(amount)}`;
}

export function isPricing(v: unknown): v is Pricing {
  return v === "fixed" || v === "starts_at";
}

export function isServiceKind(v: unknown): v is ServiceKind {
  return v === "service" || v === "package" || v === "dish" || v === "addon";
}

// "₱350.00 per guest" or "₱1,500.00"
export function formatUnitPrice(amount: number, unit: PriceUnit): string {
  return unit === "per_guest" ? `${formatPeso(amount)} per guest` : formatPeso(amount);
}