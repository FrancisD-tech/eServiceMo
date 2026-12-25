import "server-only";
import data from "@/lib/data/barangays.json";

// Which barangay a pin is in, from the official boundaries
// (PSA / NAMRIA, via OCHA HDX, CC BY-IGO). lib/data/barangays.json is made once
// by scripts/extract-barangays.mjs. While it is still [] this finds nothing,
// and the map falls back to OpenStreetMap.

type Ring = [number, number][]; // [longitude, latitude]
type Area = { b: string; t: string; p: string; c: string; box: [number, number, number, number]; polys: Ring[][] };

const AREAS = data as unknown as Area[];

export const BOUNDARY_CREDIT = "Barangay boundaries: PSA, NAMRIA via OCHA HDX (CC BY-IGO)";

// ray casting: count how many edges a line going right from the point crosses
function inRing(x: number, y: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// first ring is the outline, the others are holes
function inPolygon(x: number, y: number, poly: Ring[]): boolean {
  if (!inRing(x, y, poly[0])) return false;
  for (let k = 1; k < poly.length; k++) if (inRing(x, y, poly[k])) return false;
  return true;
}

export function hasBoundaries(): boolean {
  return AREAS.length > 0;
}

export function findBarangay(lat: number, lng: number): { barangay: string; town: string; province: string } | null {
  for (const a of AREAS) {
    const [minX, minY, maxX, maxY] = a.box;
    if (lng < minX || lng > maxX || lat < minY || lat > maxY) continue; // quick skip
    if (a.polys.some((poly) => inPolygon(lng, lat, poly))) return { barangay: a.b, town: a.t, province: a.p };
  }
  return null;
}