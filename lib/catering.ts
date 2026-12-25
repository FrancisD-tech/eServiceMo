import type { FieldErrors, Validated } from "@/lib/auth/validation";
import { formatPeso, type AddonRole, type DishSize, type PriceUnit, type Service } from "@/lib/business/format";

export type CateringKind = "package" | "dish" | "addon";

export const CATERING_KINDS: { kind: CateringKind; title: string; one: string; blurb: string }[] = [
  { kind: "package", title: "Packages", one: "package", blurb: "A set menu priced per guest." },
  { kind: "dish", title: "Dishes", one: "dish", blurb: "Ordered one by one. Give each size its own price." },
  { kind: "addon", title: "Add-ons", one: "add-on", blurb: "Serving crew and decoration are asked as yes or no questions. Other extras are a list." },
];

// dish categories, in menu order; the owner can type others
export const DISH_CATEGORIES = ["Lechon", "Pork", "Chicken", "Beef", "Fish and seafood", "Vegetables", "Noodles and rice", "Desserts", "Drinks"];

// ready-made add-ons from the interview; the owner sets the price
export const ADDON_PRESETS: { name: string; priceUnit: PriceUnit; role: AddonRole | null; description: string }[] = [
  { name: "Serving crew", priceUnit: "fixed", role: "crew", description: "Staff serve the food and stay until the event ends." },
  { name: "Venue decoration", priceUnit: "fixed", role: "decor", description: "" },
  { name: "Tables and chairs", priceUnit: "per_guest", role: null, description: "" },
];

// "What's the occasion?" The decorator uses it as the theme to start from.
export const OCCASIONS = ["Kids birthday", "Adult birthday", "Wedding", "Debut", "Baptism", "Anniversary", "Simple gathering", "No special occasion"];

// an add-on without a price is priced by the owner in the quotation
export const isUnpriced = (s: { kind: string; priceFrom: number }) => s.kind === "addon" && s.priceFrom === 0;

export function roleService(services: Service[], role: AddonRole): Service | undefined {
  return services.find((s) => s.addonRole === role && s.isActive);
}

// Not asked from the owner; the real event time goes in the quotation.
export const CATERING_DEFAULT_MINUTES = 240;

export const MAX_GUESTS = 5000;
export const MAX_DISH_QTY = 100;
const MAX_SIZES = 8;

export function isCateringKind(v: unknown): v is CateringKind {
  return v === "package" || v === "dish" || v === "addon";
}

// "Large · good for 60"
export function sizeText(s: DishSize): string {
  return s.serves ? `${s.label} · good for ${s.serves}` : s.label;
}

// lowest price of a dish (shown as "From ₱...")
export function lowestPrice(s: Service): number {
  return s.sizes?.length ? Math.min(...s.sizes.map((z) => z.price)) : s.priceFrom;
}

export function groupDishes<T extends { category: string | null }>(items: T[]): { category: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const it of items) {
    const key = it.category?.trim() || "Other dishes";
    groups.set(key, [...(groups.get(key) ?? []), it]);
  }
  const rank = (c: string) => (DISH_CATEGORIES.includes(c) ? DISH_CATEGORIES.indexOf(c) : c === "Other dishes" ? 999 : 500);
  return [...groups.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0])).map(([category, list]) => ({ category, items: list }));
}

// ---------- the owner's form ----------

function rec(body: unknown): Record<string, unknown> {
  return body !== null && typeof body === "object" ? (body as Record<string, unknown>) : {};
}
const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const clean = (v: string) => v.trim().replace(/\s+/g, " ");

// pesos typed as text: "1,500" -> 1500
function money(raw: unknown): number | null {
  const t = str(raw).replace(/[,₱\s]/g, "");
  if (t === "" || !/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n <= 1_000_000 ? n : null;
}
function wholeNumber(raw: unknown, min: number, max: number): number | null {
  const t = str(raw).trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= min && n <= max ? n : null;
}

export type CateringItemInput = {
  kind: CateringKind;
  name: string;
  description: string | null;
  category: string | null;
  priceFrom: number;
  priceUnit: PriceUnit;
  minGuests: number | null;
  includes: string | null;
  sizes: DishSize[] | null;
  addonRole: AddonRole | null;
};

// body: { kind, name, description, category, price, priceUnit, minGuests, includes,
//         sizes: [{ label, serves, price }], addonRole }
export function validateCateringItem(body: unknown): Validated<CateringItemInput> {
  const b = rec(body);
  const errors: FieldErrors = {};
  const kind = isCateringKind(b.kind) ? b.kind : null;
  if (!kind) errors.kind = "Choose package, dish or add-on.";

  const name = clean(str(b.name));
  if (name.length < 2) errors.name = "Enter the name.";
  else if (name.length > 80) errors.name = "Keep the name to 80 characters or fewer.";

  const description = str(b.description).trim();
  if (description.length > 300) errors.description = "Keep it to 300 characters or fewer.";

  let priceFrom = 0;
  let priceUnit: PriceUnit = "fixed";
  let minGuests: number | null = null;
  let includes: string | null = null;
  let sizes: DishSize[] | null = null;
  let category: string | null = null;

  const addonRole: AddonRole | null = kind === "addon" && (b.addonRole === "crew" || b.addonRole === "decor") ? b.addonRole : null;
  // decoration has no price here, and the crew price may be left blank
  const noPrice = addonRole === "decor" || (addonRole === "crew" && !str(b.price).trim());
  if ((kind === "package" || kind === "addon") && !noPrice) {
    const p = money(b.price);
    if (p === null) errors.price = "Enter the price in pesos, like 350.";
    else priceFrom = p;
  }

  if (kind === "package") {
    priceUnit = "per_guest";
    if (str(b.minGuests).trim()) {
      minGuests = wholeNumber(b.minGuests, 1, MAX_GUESTS);
      if (minGuests === null) errors.minGuests = `Enter a whole number from 1 to ${MAX_GUESTS}, or leave it blank.`;
    }
    // one dish per line, blank lines dropped
    const lines = str(b.includes).split(/\r?\n/).map(clean).filter(Boolean);
    const text = lines.join("\n");
    if (lines.length === 0) errors.includes = "List what the package includes, one per line.";
    else if (text.length > 500) errors.includes = "Keep the list to 500 characters or fewer.";
    else includes = text;
  }

  if (kind === "addon") {
    priceUnit = b.priceUnit === "per_guest" && addonRole !== "decor" ? "per_guest" : "fixed";
  }

  if (kind === "dish") {
    const c = clean(str(b.category));
    if (c && (c.length < 2 || c.length > 40)) errors.category = "Use 2 to 40 characters for the category.";
    category = c || null;

    const raw = Array.isArray(b.sizes) ? b.sizes : [];
    if (raw.length === 0) errors.sizes = "Add at least one size with its price.";
    else if (raw.length > MAX_SIZES) errors.sizes = `Up to ${MAX_SIZES} sizes.`;
    const seen = new Set<string>();
    const out: DishSize[] = [];
    raw.slice(0, MAX_SIZES).forEach((r, i) => {
      const z = rec(r);
      const label = clean(str(z.label));
      if (!label) errors[`sizes.${i}.label`] = "Name this size, like Small or Tray for 10.";
      else if (label.length > 30) errors[`sizes.${i}.label`] = "Keep it to 30 characters.";
      else if (seen.has(label.toLowerCase())) errors[`sizes.${i}.label`] = "Two sizes have the same name.";
      seen.add(label.toLowerCase());
      let serves: number | null = null;
      if (str(z.serves).trim()) {
        serves = wholeNumber(z.serves, 1, MAX_GUESTS);
        if (serves === null) errors[`sizes.${i}.serves`] = "Whole number of guests, or leave it blank.";
      }
      const price = money(z.price);
      if (price === null) errors[`sizes.${i}.price`] = "Enter the price in pesos.";
      out.push({ label, serves, price: price ?? 0 });
    });
    sizes = out;
    priceFrom = out.length ? Math.min(...out.map((z) => z.price)) : 0;
  }

  if (Object.keys(errors).length || !kind) return { ok: false, errors };
  return {
    ok: true,
    value: {
      kind,
      name,
      description: description || null,
      category,
      priceFrom,
      priceUnit,
      minGuests,
      includes,
      sizes,
      addonRole,
    },
  };
}

// ---------- the customer's picks and the estimate ----------

export type DishPick = { serviceId: string; size: number | null; qty: number };
export type CateringPicks = { packageId: string | null; dishes: DishPick[]; addonIds: string[] };
export type EstimateLine = { kind: CateringKind; label: string; detail: string; amount: number; unpriced?: boolean };

const r2 = (n: number) => Math.round(n * 100) / 100;

// Same math as create_catering_booking in migration 015.
// addonIds here also holds the crew and decorator when the customer said yes.
export function estimateLines(services: Service[], picks: CateringPicks, guests: number): EstimateLine[] {
  const byId = new Map(services.map((s) => [s.id, s]));
  const g = Number.isInteger(guests) && guests > 0 ? guests : 0;
  const lines: EstimateLine[] = [];
  const pkg = picks.packageId ? byId.get(picks.packageId) : undefined;
  if (pkg) lines.push({ kind: "package", label: pkg.name, detail: `${formatPeso(pkg.priceFrom)} × ${g} ${g === 1 ? "guest" : "guests"}`, amount: r2(pkg.priceFrom * g) });
  for (const d of picks.dishes) {
    const s = byId.get(d.serviceId);
    if (!s || d.qty < 1) continue;
    const size = s.sizes && d.size !== null ? s.sizes[d.size] : undefined;
    const price = size ? size.price : s.priceFrom;
    lines.push({ kind: "dish", label: size ? `${s.name} (${size.label})` : s.name, detail: `${formatPeso(price)} × ${d.qty}`, amount: r2(price * d.qty) });
  }
  for (const id of picks.addonIds) {
    const s = byId.get(id);
    if (!s) continue;
    if (isUnpriced(s)) {
      lines.push({ kind: "addon", label: s.name, detail: "", amount: 0, unpriced: true });
      continue;
    }
    const per = s.priceUnit === "per_guest";
    lines.push({ kind: "addon", label: s.name, detail: per ? `${formatPeso(s.priceFrom)} × ${g} ${g === 1 ? "guest" : "guests"}` : "", amount: r2(per ? s.priceFrom * g : s.priceFrom) });
  }
  return lines;
}

export function sumLines(lines: { amount: number }[]): number {
  return r2(lines.reduce((t, l) => t + l.amount, 0));
}

// Picks checked against what the business offers (form and server).
// Errors go on: guests, food, dishes, addons.
export function checkPicks(services: Service[], picks: CateringPicks, guests: number): FieldErrors {
  const errors: FieldErrors = {};
  const byId = new Map(services.filter((s) => s.isActive).map((s) => [s.id, s]));
  const pkg = picks.packageId ? byId.get(picks.packageId) : null;
  if (picks.packageId && (!pkg || pkg.kind !== "package")) errors.food = "That package is no longer offered. Choose again.";
  else if (pkg?.minGuests && guests > 0 && guests < pkg.minGuests) errors.guests = `The ${pkg.name} is for at least ${pkg.minGuests} guests.`;

  for (const d of picks.dishes) {
    const s = byId.get(d.serviceId);
    const sizeOk = s?.sizes ? d.size !== null && d.size >= 0 && d.size < s.sizes.length : d.size === null;
    if (!s || s.kind !== "dish" || !sizeOk) errors.dishes = "A dish you picked is no longer offered. Pick again.";
  }
  if (picks.addonIds.some((id) => byId.get(id)?.kind !== "addon" || byId.get(id)?.addonRole)) errors.addons = "An add-on you picked is no longer offered. Pick again.";
  if (!picks.packageId && picks.dishes.length === 0) errors.food = "Choose a package or at least one dish.";
  return errors;
}

// Crew and decorator must be answered when the business offers them.
export function checkAnswers(services: Service[], wantsCrew: boolean | null, wantsDecor: boolean | null): FieldErrors {
  const errors: FieldErrors = {};
  if (roleService(services, "crew") ? wantsCrew === null : wantsCrew) errors.wantsCrew = "Choose yes or no.";
  if (roleService(services, "decor") ? wantsDecor === null : wantsDecor) errors.wantsDecor = "Choose yes or no.";
  return errors;
}
