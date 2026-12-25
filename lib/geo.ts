export const IPIL_CENTER = { lat: 7.7822222, lng: 122.5866667 };


export const IPIL_BOUNDS = { south: 7.6, north: 7.96, west: 122.42, east: 122.76 };

export type Pin = { lat: number; lng: number };


export type PinArea = "ipil" | "anywhere";

export function isNearIpil(lat: number, lng: number): boolean {
  return lat >= IPIL_BOUNDS.south && lat <= IPIL_BOUNDS.north && lng >= IPIL_BOUNDS.west && lng <= IPIL_BOUNDS.east;
}

export function pinAllowed(lat: number, lng: number, area: PinArea): boolean {
  if (area === "ipil") return isNearIpil(lat, lng);
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

// null = no pin given. "invalid" = half filled, not a number, or not allowed.
export function parsePin(latRaw: unknown, lngRaw: unknown, area: PinArea): Pin | null | "invalid" {
  const empty = (v: unknown) => v === undefined || v === null || v === "";
  if (empty(latRaw) && empty(lngRaw)) return null;
  const lat = typeof latRaw === "number" ? latRaw : Number(latRaw);
  const lng = typeof lngRaw === "number" ? lngRaw : Number(lngRaw);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !pinAllowed(lat, lng, area)) return "invalid";
  return { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 };
}

export function formatPin(pin: Pin): string {
  return `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}`;
}

export function mapLink(pin: Pin): string {
  return `https://www.openstreetmap.org/?mlat=${pin.lat}&mlon=${pin.lng}#map=18/${pin.lat}/${pin.lng}`;
}