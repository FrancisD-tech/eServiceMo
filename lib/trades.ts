export const TRADES = [
  { slug: "glass-aluminum", name: "Glass and aluminum" },
  { slug: "computer-cctv", name: "Computer and CCTV repair" },
  { slug: "catering", name: "Catering" },
  { slug: "air-conditioning", name: "Air-conditioning" },
  { slug: "beauty-wellness", name: "Beauty and wellness" },
] as const;

export function isTradeSlug(value: string): boolean {
  return TRADES.some((trade) => trade.slug === value);
}

export type BookingStyle = "menu" | "job" | "event";

export function bookingStyleOf(slug: string | null | undefined): BookingStyle {
  if (slug === "beauty-wellness") return "menu";
  if (slug === "catering") return "event";
  return "job";
}