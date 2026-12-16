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