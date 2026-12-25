import { NextResponse } from "next/server";
import { pinAllowed } from "@/lib/geo";
import { resolveBarangay } from "@/lib/locations";
import { allowSearch, reverseGeocode } from "@/lib/places";

// GET /api/locations/reverse?lat=7.78&lng=122.58
// Turns a map pin into a suggested street, barangay, town and province.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !pinAllowed(lat, lng, "anywhere")) {
    return NextResponse.json({ ok: false, error: { code: "bad_pin", message: "That pin is not valid." } }, { status: 400 });
  }

  const visitor = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  if (!allowSearch(visitor)) {
    return NextResponse.json(
      { ok: false, error: { code: "rate_limited", message: "Too many lookups. Please slow down." } },
      { status: 429 }
    );
  }

  const { enabled, result } = await reverseGeocode(lat, lng, resolveBarangay);
  return NextResponse.json({ ok: true, enabled, ...result });
}