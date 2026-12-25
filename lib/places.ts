import { findBarangay } from "@/lib/barangay-boundaries";

const ENDPOINT = "https://api.geoapify.com/v1/geocode/autocomplete";

const CENTER = { lat: 7.7822222, lon: 122.5866667 };
const RADIUS_METERS = 12000;

export type PlaceSuggestion = { id: string; label: string; value: string; lat?: number; lng?: number };
export type PlaceSearch = { enabled: boolean; suggestions: PlaceSuggestion[] };

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;
const cache = new Map<string, { at: number; suggestions: PlaceSuggestion[] }>();

// Limit searches per visitor so we stay inside the free quota.
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX = 40;
const hits = new Map<string, number[]>();

export function allowSearch(visitor: string): boolean {
  const now = Date.now();
  const recent = (hits.get(visitor) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) {
    hits.set(visitor, recent);
    return false;
  }
  recent.push(now);
  hits.set(visitor, recent);
  if (hits.size > 5000) {
    for (const [key, times] of hits) {
      if (times.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(key);
    }
  }
  return true;
}

function tidy(formatted: string): string {
  return formatted.replace(/,\s*Philippines\s*$/i, "").trim();
}

type GeoapifyFeature = { properties?: { formatted?: string; lat?: number; lon?: number } };

// scope "ipil": only around Ipil (businesses). "ph": anywhere in the Philippines,
// Ipil results first (customers and job sites).
export async function searchPlaces(query: string, barangay: string | null, scope: "ipil" | "ph" = "ipil"): Promise<PlaceSearch> {
  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) return { enabled: false, suggestions: [] };

  const key = `${scope}|${query.toLowerCase()}|${(barangay ?? "").toLowerCase()}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return { enabled: true, suggestions: cached.suggestions };
  }

  const url = new URL(ENDPOINT);
  url.searchParams.set("text", query);
  url.searchParams.set("filter", scope === "ipil" ? `circle:${CENTER.lon},${CENTER.lat},${RADIUS_METERS}` : "countrycode:ph");
  url.searchParams.set("bias", `proximity:${CENTER.lon},${CENTER.lat}`);
  url.searchParams.set("lang", "en");
  url.searchParams.set("limit", "6");
  url.searchParams.set("format", "geojson");
  url.searchParams.set("apiKey", apiKey);

  let features: GeoapifyFeature[] = [];
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) {
      console.error("[places] Geoapify answered", res.status);
      return { enabled: true, suggestions: [] };
    }
    const json = (await res.json()) as { features?: GeoapifyFeature[] };
    features = json.features ?? [];
  } catch (error) {
    // don't log the URL, it has the key in it
    console.error("[places] request failed:", error instanceof Error ? error.name : "unknown");
    return { enabled: true, suggestions: [] };
  }

  const seen = new Set<string>();
  let suggestions: PlaceSuggestion[] = [];
  for (const feature of features) {
    const formatted = feature.properties?.formatted;
    if (!formatted) continue;
    const label = tidy(formatted).slice(0, 200);
    if (seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    const lat = feature.properties?.lat;
    const lng = feature.properties?.lon;
    suggestions.push(
      typeof lat === "number" && typeof lng === "number" ? { id: label, label, value: label, lat, lng } : { id: label, label, value: label }
    );
  }

  // results that mention the chosen barangay go first
  if (barangay) {
    const b = barangay.toLowerCase();
    suggestions = [
      ...suggestions.filter((s) => s.label.toLowerCase().includes(b)),
      ...suggestions.filter((s) => !s.label.toLowerCase().includes(b)),
    ];
  }

  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: Date.now(), suggestions });
  return { enabled: true, suggestions };
}

// ---------- Map pin -> address ----------
// Two Geoapify lookups (both use OpenStreetMap data):
//  1. Boundaries "part-of": which areas contain the pin. In OSM a barangay is an
//     admin_level 10 boundary, a town 6, a province 4. If the map has the
//     barangay boundary there, this answer is exact.
//  2. Reverse geocode: street, house number, and the nearest named places.
//     The barangay name here comes from a point at the barangay center, so near
//     a border it is often the neighbour. We only offer it as a guess.
// We could not check how many Ipil barangays have boundaries in OSM.

const REVERSE_ENDPOINT = "https://api.geoapify.com/v1/geocode/reverse";
const BOUNDARY_ENDPOINT = "https://api.geoapify.com/v1/boundaries/part-of";
const reverseCache = new Map<string, { at: number; result: ReverseResult }>();

export type ReverseResult = {
  addressLine: string | null;
  // only when the pin is inside a barangay boundary on the map
  barangay: string | null;
  // nearest barangay on the map, for the person to check (only when barangay is null)
  barangayGuess: string | null;
  town: string | null;
  province: string | null;
  label: string | null;
};
export type ReverseProps = Partial<
  Record<
    "formatted" | "street" | "housenumber" | "name" | "suburb" | "quarter" | "neighbourhood" | "village" | "hamlet" | "district" | "city" | "town" | "municipality" | "county" | "state",
    string
  >
>;
// admin_level -> name, e.g. 10 -> "Sanito", 6 -> "Ipil", 4 -> "Zamboanga Sibugay"
export type AdminAreas = Map<number, string>;

type BoundaryFeature = {
  properties?: { name?: string; datasource?: { raw?: { admin_level?: number | string; name?: string } } };
};

const isIpilName = (t: string | null) => !!t && t.trim().toLowerCase() === "ipil";

// Turns both answers into the address fields. Kept separate so it can be tested.
export function pickAddress(p: ReverseProps, areas: AdminAreas, matchIpilBarangay: (text: string) => string | null): ReverseResult {
  const town = areas.get(6) || p.city || p.town || p.municipality || null;
  const province = areas.get(4) || p.county || p.state || null;
  const inIpil = isIpilName(town);

  let barangay: string | null = null;
  let barangayGuess: string | null = null;

  // 1. the boundary that holds the pin
  const level10 = areas.get(10) ?? null;
  if (level10) {
    if (inIpil) {
      // use our spelling; a name we don't know becomes a guess to check
      const official = matchIpilBarangay(level10);
      if (official) barangay = official;
      else barangayGuess = level10;
    } else {
      barangay = level10;
    }
  }

  // 2. no boundary: the nearest barangay point. Purok and sitio names
  // (hamlet, neighbourhood) are never used as the barangay.
  if (!barangay && !barangayGuess) {
    const near = [p.village, p.quarter, p.suburb].filter((x): x is string => !!x);
    if (inIpil) {
      for (const text of near) {
        const official = matchIpilBarangay(text);
        if (official) {
          barangayGuess = official;
          break;
        }
      }
    } else {
      barangayGuess = near[0] ?? null;
    }
  }

  const streetPart = [p.housenumber, p.street].filter(Boolean).join(" ").trim();
  const named = p.name && p.name !== town && p.name !== barangay && p.name !== barangayGuess ? p.name : "";
  const addressLine = (streetPart || named || "").slice(0, 200) || null;
  return {
    addressLine,
    barangay: barangay?.slice(0, 100) ?? null,
    barangayGuess: barangayGuess?.slice(0, 100) ?? null,
    town: town?.slice(0, 100) ?? null,
    province: province?.slice(0, 100) ?? null,
    label: p.formatted ? tidy(p.formatted).slice(0, 200) : null,
  };
}

async function reverseProps(lat: number, lng: number, apiKey: string): Promise<ReverseProps> {
  const url = new URL(REVERSE_ENDPOINT);
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  url.searchParams.set("lang", "en");
  url.searchParams.set("format", "json");
  url.searchParams.set("apiKey", apiKey);
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) {
      console.error("[places] Geoapify reverse answered", res.status);
      return {};
    }
    const json = (await res.json()) as { results?: ReverseProps[] };
    return json.results?.[0] ?? {};
  } catch (error) {
    // don't log the URL, it has the key in it
    console.error("[places] reverse request failed:", error instanceof Error ? error.name : "unknown");
    return {};
  }
}

async function adminAreas(lat: number, lng: number, apiKey: string): Promise<AdminAreas> {
  const areas: AdminAreas = new Map();
  const url = new URL(BOUNDARY_ENDPOINT);
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lng));
  url.searchParams.set("boundaries", "administrative");
  url.searchParams.set("geometry", "point"); // cheapest, we only need the names
  url.searchParams.set("lang", "en");
  url.searchParams.set("apiKey", apiKey);
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) {
      console.error("[places] Geoapify boundaries answered", res.status);
      return areas;
    }
    const json = (await res.json()) as { features?: BoundaryFeature[] };
    for (const f of json.features ?? []) {
      const raw = f.properties?.datasource?.raw;
      const level = Number(raw?.admin_level);
      const name = (raw?.name || f.properties?.name || "").trim();
      if (Number.isInteger(level) && name && !areas.has(level)) areas.set(level, name);
    }
  } catch (error) {
    console.error("[places] boundaries request failed:", error instanceof Error ? error.name : "unknown");
  }
  return areas;
}

export async function reverseGeocode(
  lat: number,
  lng: number,
  matchIpilBarangay: (text: string) => string | null
): Promise<{ enabled: boolean; result: ReverseResult }> {
  const empty: ReverseResult = { addressLine: null, barangay: null, barangayGuess: null, town: null, province: null, label: null };
  // our copy of the official boundaries comes first
  const official = findBarangay(lat, lng);
  // official boundary: Ipil names in our spelling, others as written
  const fromOfficial = (r: ReverseResult): ReverseResult =>
    official
      ? {
          ...r,
          barangay: (official.town.toLowerCase() === "ipil" ? matchIpilBarangay(official.barangay) : null) ?? official.barangay,
          barangayGuess: null,
          town: official.town,
          province: official.province,
        }
      : r;

  const apiKey = process.env.GEOAPIFY_API_KEY;
  // no Geoapify: the official boundaries still work, only the street stays empty
  if (!apiKey) return official ? { enabled: true, result: fromOfficial(empty) } : { enabled: false, result: empty };

  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`; // about 11 m
  const cached = reverseCache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return { enabled: true, result: cached.result };

  // inside our boundaries: only the street is needed from Geoapify
  const [p, areas] = await Promise.all([
    reverseProps(lat, lng, apiKey),
    official ? Promise.resolve<AdminAreas>(new Map()) : adminAreas(lat, lng, apiKey),
  ]);
  const result = fromOfficial(pickAddress(p, areas, matchIpilBarangay));

  // don't keep an empty answer from a failed lookup
  if (Object.keys(p).length > 0 || areas.size > 0) {
    if (reverseCache.size >= CACHE_MAX) reverseCache.delete(reverseCache.keys().next().value as string);
    reverseCache.set(key, { at: Date.now(), result });
  }
  return { enabled: true, result };
}