// Street / purok / landmark suggestions, from Geoapify's Address Autocomplete API.
// Server only: the API key must never reach the browser.
//
// Without GEOAPIFY_API_KEY this returns "not enabled" and the street field
// simply works as a normal text box.

const ENDPOINT = "https://api.geoapify.com/v1/geocode/autocomplete";

// Centre of Ipil as given on Wikipedia (7.7822222 N, 122.5866667 E).
// The search radius is our own choice, not an official boundary.
const CENTER = { lat: 7.7822222, lon: 122.5866667 };
const RADIUS_METERS = 12000;

export type PlaceSuggestion = { id: string; label: string; value: string };
export type PlaceSearch = { enabled: boolean; suggestions: PlaceSuggestion[] };

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;
const cache = new Map<string, { at: number; suggestions: PlaceSuggestion[] }>();

// Allow a small number of searches per visitor per minute, to protect the free quota.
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

export async function searchPlaces(query: string, barangay: string | null): Promise<PlaceSearch> {
  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) return { enabled: false, suggestions: [] };

  const key = `${query.toLowerCase()}|${(barangay ?? "").toLowerCase()}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return { enabled: true, suggestions: cached.suggestions };
  }

  const url = new URL(ENDPOINT);
  url.searchParams.set("text", query);
  url.searchParams.set("filter", `circle:${CENTER.lon},${CENTER.lat},${RADIUS_METERS}`);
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
    // Never log the URL: it contains the key.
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
    suggestions.push({ id: label, label, value: label });
  }

  // Results that mention the chosen barangay come first.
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