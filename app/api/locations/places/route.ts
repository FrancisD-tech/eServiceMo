import { NextResponse } from "next/server";
import { allowSearch, searchPlaces } from "@/lib/places";
import { resolveBarangay } from "@/lib/locations";

// GET /api/locations/places?q=rizal&barangay=Sanito&scope=ph
// scope=ipil (default) searches around Ipil only, scope=ph searches the whole country.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().replace(/\s+/g, " ");

  if (q.length < 3 || q.length > 100) {
    return NextResponse.json({ ok: true, enabled: true, suggestions: [] });
  }

  const visitor = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  if (!allowSearch(visitor)) {
    return NextResponse.json(
      { ok: false, error: { code: "rate_limited", message: "Too many searches. Please slow down." } },
      { status: 429 }
    );
  }

  const barangay = resolveBarangay(searchParams.get("barangay") ?? "");
  const scope = searchParams.get("scope") === "ph" ? "ph" : "ipil";
  const result = await searchPlaces(q, barangay, scope);
  return NextResponse.json({ ok: true, enabled: result.enabled, suggestions: result.suggestions });
}