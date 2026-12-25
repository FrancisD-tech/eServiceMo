export const MUNICIPALITY = "Ipil";
export const PROVINCE = "Zamboanga Sibugay";

type Barangay = { name: string; aliases?: string[] };

export const BARANGAYS: readonly Barangay[] = [
  { name: "Bacalan" },
  { name: "Bangkerohan" },
  { name: "Bulu-an", aliases: ["Buluan"] },
  { name: "Caparan" },
  { name: "Domandan" },
  { name: "Don Andres" },
  { name: "Doña Josefa" },
  { name: "Guituan" },
  { name: "Ipil Heights" },
  { name: "Labi", aliases: ["Labe"] },
  { name: "Logan" },
  { name: "Lower Ipil Heights", aliases: ["Tirso Babiera"] },
  { name: "Lower Taway" },
  { name: "Lumbia" },
  { name: "Maasin" },
  { name: "Magdaup" },
  { name: "Makilas" },
  { name: "Pangi" },
  { name: "Poblacion" },
  { name: "Sanito" },
  { name: "Suclema" },
  { name: "Taway" },
  { name: "Tenan" },
  { name: "Tiayon" },
  { name: "Timalang" },
  { name: "Tomitom" },
  { name: "Upper Pangi" },
  { name: "Veteran's Village", aliases: ["Veterans Village", "Ruiz"] },
];

export type BarangaySuggestion = {
  id: string;
  label: string;
  value: string;
};

export function formatBarangayLabel(name: string): string {
  return `Brgy. ${name}, ${MUNICIPALITY}, ${PROVINCE}`;
}

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// People abbreviate "barangay" many ways: brgy, bgry, bgy, brg ...
const NOISE = new Set(["brgy", "bgry", "bgy", "brg", "barangay", "ph", "philippines"]);

function isPlaceToken(token: string): boolean {
  if (token.startsWith("ipil")) return true;
  return (
    (token.length >= 3 && "zamboanga".startsWith(token)) ||
    (token.length >= 3 && "sibugay".startsWith(token)) ||
    token.startsWith("zamboanga") ||
    token.startsWith("sibugay")
  );
}

function tokens(text: string): string[] {
  return normalize(text)
    .split(" ")
    .filter((t) => t && !NOISE.has(t));
}

function candidatesOf(b: Barangay): string[] {
  return [b.name, ...(b.aliases ?? [])].map(normalize);
}

export function searchBarangays(query: string, limit = 6): BarangaySuggestion[] {
  const all = tokens(query);
  const nameTokens = all.filter((t) => !isPlaceToken(t));
  if (nameTokens.length === 0) return [];
  const full = all.join(" ");

  const scored: { barangay: Barangay; score: number }[] = [];
  for (const barangay of BARANGAYS) {
    let best = Infinity;
    for (const candidate of candidatesOf(barangay)) {
      const words = candidate.split(" ");
      let score = Infinity;
      if (candidate === full) score = 0;
      else if (candidate.startsWith(full)) score = 1;
      else if (nameTokens.every((t) => words.some((w) => w.startsWith(t)))) score = 2;
      best = Math.min(best, score);
    }
    if (best < Infinity) scored.push({ barangay, score: best });
  }

  scored.sort((a, b) => a.score - b.score || a.barangay.name.localeCompare(b.barangay.name));
  return scored.slice(0, limit).map(({ barangay }) => ({
    id: barangay.name,
    label: formatBarangayLabel(barangay.name),
    value: barangay.name,
  }));
}

export function resolveBarangay(input: string): string | null {
  const all = tokens(input);
  if (all.length === 0) return null;
  const attempts = [all.join(" "), all.filter((t) => !isPlaceToken(t)).join(" ")];
  for (const attempt of attempts) {
    if (!attempt) continue;
    const hit = BARANGAYS.find((b) => candidatesOf(b).includes(attempt));
    if (hit) return hit.name;
  }
  return null;
}


export function isIpil(town: string | null | undefined): boolean {
  return normalize(town ?? "") === "ipil";
}

export function formatAddress(a: {
  addressLine?: string | null;
  barangay?: string | null;
  municipality?: string | null;
  province?: string | null;
}): string {
  const town = a.municipality || (a.barangay && resolveBarangay(a.barangay) ? MUNICIPALITY : null);
  const province = a.province || (isIpil(town) ? PROVINCE : null);
  const brgy = a.barangay ? (/^(brgy|barangay)\b/i.test(a.barangay.trim()) ? a.barangay : `Brgy. ${a.barangay}`) : null;
  return [a.addressLine, brgy, town, province].filter(Boolean).join(", ");
}