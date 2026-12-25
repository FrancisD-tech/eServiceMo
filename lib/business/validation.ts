import type { FieldErrors, Validated } from "@/lib/auth/validation";
import { resolveBarangay } from "@/lib/locations";
import { isPricing, type Pricing } from "@/lib/business/format";

function rec(body: unknown): Record<string, unknown> {
  return body !== null && typeof body === "object" ? (body as Record<string, unknown>) : {};
}
function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}
function clean(v: string): string {
  return v.trim().replace(/\s+/g, " ");
}

export type BusinessDetails = {
  description: string | null;
  phone: string;
  barangay: string;
  address: string;
};

export function validateBusinessDetails(body: unknown): Validated<BusinessDetails> {
  const b = rec(body);
  const errors: FieldErrors = {};

  const description = str(b.description).trim();
  if (description.length > 500) errors.description = "Keep the description to 500 characters or fewer.";

  const phone = str(b.phone).replace(/[\s\-().]/g, "");
  if (!phone) errors.phone = "Phone number is required.";
  else if (!/^\+?[0-9]{7,15}$/.test(phone)) errors.phone = "Enter a valid phone number, like 09171234567.";

  const barangayRaw = str(b.barangay);
  const barangay = resolveBarangay(barangayRaw);
  if (!barangayRaw.trim()) errors.barangay = "Barangay is required.";
  else if (!barangay) errors.barangay = "Choose a barangay of Ipil from the suggestions.";

  const address = clean(str(b.address));
  if (address.length < 3) errors.address = "Enter the street, purok or landmark.";
  else if (address.length > 200) errors.address = "Keep the address to 200 characters or fewer.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { description: description || null, phone, barangay: barangay!, address } };
}

export type ServiceInput = {
  name: string;
  description: string | null;
  category: string | null;
  pricing: Pricing;
  priceFrom: number;
  durationMinMinutes: number | null;
  durationMinutes: number;
  needsSiteVisit: boolean;
};

function hoursToMinutes(raw: unknown): { empty: boolean; minutes: number } {
  const text = String(raw ?? "").trim();
  const hours = Number(text);
  return { empty: text === "", minutes: Number.isFinite(hours) ? Math.round(hours * 60) : NaN };
}


export function validateService(body: unknown): Validated<ServiceInput> {
  const b = rec(body);
  const errors: FieldErrors = {};

  const name = clean(str(b.name));
  if (name.length < 2) errors.name = "Enter the service name.";
  else if (name.length > 80) errors.name = "Keep the name to 80 characters or fewer.";

  const description = str(b.description).trim();
  if (description.length > 300) errors.description = "Keep the description to 300 characters or fewer.";

  const category = clean(str(b.category));
  if (category && (category.length < 2 || category.length > 40)) errors.category = "Use 2 to 40 characters for the category.";

  const pricing = isPricing(b.pricing) ? b.pricing : "starts_at";

  const priceText = String(b.priceFrom ?? "").replace(/[,₱\s]/g, "");
  const priceFrom = Number(priceText);
  if (priceText === "" || !Number.isFinite(priceFrom)) errors.priceFrom = "Enter the price in pesos.";
  else if (priceFrom < 0 || priceFrom > 1_000_000) errors.priceFrom = "Enter a price from ₱0 to ₱1,000,000.";

  const longest = hoursToMinutes(b.durationHours);
  if (longest.empty || !Number.isFinite(longest.minutes)) errors.durationHours = "Enter how many hours it takes at most.";
  else if (longest.minutes < 15 || longest.minutes > 10080) errors.durationHours = "Enter between 0.25 and 168 hours.";

  const shortest = hoursToMinutes(b.minHours);
  let durationMinMinutes: number | null = null;
  if (!shortest.empty) {
    if (!Number.isFinite(shortest.minutes) || shortest.minutes < 15 || shortest.minutes > 10080) {
      errors.minHours = "Enter between 0.25 and 168 hours, or leave it blank.";
    } else if (!errors.durationHours && shortest.minutes > longest.minutes) {
      errors.minHours = "The shortest time can't be more than the longest.";
    } else {
      durationMinMinutes = shortest.minutes;
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      name,
      description: description || null,
      category: category || null,
      pricing,
      priceFrom: Math.round(priceFrom * 100) / 100,
      durationMinMinutes,
      durationMinutes: longest.minutes,
      needsSiteVisit: b.needsSiteVisit === true,
    },
  };
}