// Places a customer or business can pick in the register form.
//
// The barangay list is the 28 barangays of Ipil, Zamboanga Sibugay. Spellings
// follow PhilAtlas and a DBM (2014) list for Ipil, which agree with each other;
// Wikipedia spells three of them differently, so those are kept as aliases.
// Confirm them against the latest PSA PSGC listing before going live.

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
  /** Shown in the list: "Brgy. Sanito, Ipil, Zamboanga Sibugay" */
  label: string;
  /** Goes into the field: "Sanito" */
  value: string;
};

export function formatBarangayLabel(name: string): string {
  return `Brgy. ${name}, ${MUNICIPALITY}, ${PROVINCE}`;
}

// Lower-case, no accents or apostrophes, punctuation turned into spaces.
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

// Words of the place we already know. Typing more than the word ("ipilit")
// still counts as the word. "ip" is NOT treated as "ipil", because it could be
// the start of the barangay "Ipil Heights".
function isPlaceToken(token: string): boolean {
  if (token.startsWith("ipil")) return true; // "ipil", "ipilit", ...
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

// Turns what the person typed into the official barangay name, or null.
// Accepts the name, an alias, or the full label ("Brgy. Sanito, Ipil, Zamboanga Sibugay").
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