export type PresetService = {
  name: string;
  category: string;
  minMinutes: number;
  maxMinutes: number;
};

// Times are from Chines Quine Beauty & Wellness HUB (interview, Dec 2026).
const BEAUTY: PresetService[] = [
  { name: "Hair rebond", category: "Hair", minMinutes: 300, maxMinutes: 360 },
  { name: "Manicure", category: "Nails", minMinutes: 60, maxMinutes: 120 },
  { name: "Pedicure", category: "Nails", minMinutes: 60, maxMinutes: 120 },
  { name: "Nail extension", category: "Nails", minMinutes: 60, maxMinutes: 120 },
  { name: "Facial", category: "Face & lashes", minMinutes: 120, maxMinutes: 180 },
  { name: "Lash extension", category: "Face & lashes", minMinutes: 120, maxMinutes: 180 },
  { name: "Waxing", category: "Waxing", minMinutes: 30, maxMinutes: 90 },
  { name: "Make-up", category: "Make-up", minMinutes: 120, maxMinutes: 180 },
];

const PRESETS: Record<string, PresetService[]> = {
  "beauty-wellness": BEAUTY,
};

export function presetsFor(tradeSlug: string | null | undefined): PresetService[] {
  return PRESETS[tradeSlug ?? ""] ?? [];
}

// Category choices in the service form, in menu order.
export function categoriesFor(tradeSlug: string | null | undefined): string[] {
  return [...new Set(presetsFor(tradeSlug).map((p) => p.category))];
}

// Group services by category, in the trade's menu order; unknown ones go last.
export function groupByCategory<T extends { category: string | null }>(items: T[], tradeSlug: string | null | undefined): { category: string; items: T[] }[] {
  const order = categoriesFor(tradeSlug);
  const groups = new Map<string, T[]>();
  for (const it of items) {
    const key = it.category?.trim() || "Other";
    groups.set(key, [...(groups.get(key) ?? []), it]);
  }
  const rank = (c: string) => (order.includes(c) ? order.indexOf(c) : c === "Other" ? 999 : 500);
  return [...groups.entries()]
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]))
    .map(([category, list]) => ({ category, items: list }));
}