export type Service = {
  id: string;
  name: string;
  description: string | null;
  priceFrom: number;
  durationMinutes: number;
  needsSiteVisit: boolean;
  isActive: boolean;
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