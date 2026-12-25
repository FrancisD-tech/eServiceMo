import { formatPeso, formatTimeRange, type Pricing } from "@/lib/business/format";

export type Pick = { price: number; pricing: Pricing; minMinutes: number | null; maxMinutes: number };

export type Totals = { price: number; minMinutes: number; maxMinutes: number; startsAt: boolean };

export function sumPicks(picks: Pick[]): Totals {
  return picks.reduce<Totals>(
    (t, p) => ({
      price: Math.round((t.price + p.price) * 100) / 100,
      minMinutes: t.minMinutes + (p.minMinutes ?? p.maxMinutes),
      maxMinutes: t.maxMinutes + p.maxMinutes,
      // one "from" price makes the whole total a "from" total
      startsAt: t.startsAt || p.pricing === "starts_at",
    }),
    { price: 0, minMinutes: 0, maxMinutes: 0, startsAt: false }
  );
}

export function formatTotal(t: Totals): string {
  return t.startsAt ? `From ${formatPeso(t.price)}` : formatPeso(t.price);
}

export function formatTotalTime(t: Totals): string {
  return t.maxMinutes ? formatTimeRange(t.minMinutes, t.maxMinutes) : "";
}

// "Person 1", or "Person 1 (Me)" when a label was given
export function personName(position: number, label: string | null | undefined): string {
  const l = label?.trim();
  return l ? `Person ${position} (${l})` : `Person ${position}`;
}