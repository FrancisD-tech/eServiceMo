"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AddressFields } from "@/components/address-fields";
import { LocationPicker } from "@/components/location-picker";
import { PhotoPicker } from "@/components/photo-picker";
import { FieldError, inputClass, primaryButton, type ApiResult } from "@/components/ui";
import { formatPeso, formatUnitPrice, type Service } from "@/lib/business/format";
import { formatWorkingDays, timeSlots, transportEstimate, type Policies } from "@/lib/bookings/policies";
import { addDays, formatTime12 } from "@/lib/bookings/status";
import { BOOKING_DAYS_AHEAD, validateCateringBooking } from "@/lib/bookings/validation";
import { checkAnswers, checkPicks, estimateLines, groupDishes, isUnpriced, MAX_DISH_QTY, OCCASIONS, roleService, sizeText, sumLines, type DishPick } from "@/lib/catering";
import type { Pin } from "@/lib/geo";
import { formatAddress } from "@/lib/locations";

// Catering booking. One sheet on the left (event, food, add-ons, venue),
// the estimate and the Send button on the right.

type Where = { addressLine: string; barangay: string; municipality: string; province: string };
const WHERE_KEYS = ["addressLine", "barangay", "municipality", "province", "pin", "landmark"];
// dish + size -> how many
const keyOf = (id: string, size: number | null) => `${id}:${size ?? "-"}`;

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const btn = "flex h-11 w-11 items-center justify-center rounded-full text-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] disabled:opacity-30";
  return (
    <div role="group" aria-label={label} className={`flex shrink-0 items-center rounded-full border ${value ? "border-[var(--ink)]" : "border-[var(--rule)]"}`}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= 0} className={btn}>
        <span aria-hidden="true">−</span>
        <span className="sr-only">One less</span>
      </button>
      <output aria-live="polite" className="w-7 text-center font-semibold tabular-nums">
        {value}
      </output>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= MAX_DISH_QTY} className={btn}>
        <span aria-hidden="true">+</span>
        <span className="sr-only">One more</span>
      </button>
    </div>
  );
}

// a yes/no question; nothing is picked at first, so the customer has to choose
function YesNo({ id, legend, hint, value, error, onChange }: { id: string; legend: string; hint?: string; value: boolean | null; error?: string; onChange: (v: boolean) => void }) {
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="font-medium">{legend}</legend>
      {hint ? <p className="text-sm text-[var(--ink)]/70">{hint}</p> : null}
      <div className="mt-2 flex max-w-xs gap-2">
        {([true, false] as const).map((v) => (
          <label key={String(v)} className={`flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-lg border px-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)] ${value === v ? "border-[var(--ink)] bg-[var(--glass)]" : "border-[var(--rule)]"}`}>
            <input type="radio" name={id} checked={value === v} onChange={() => onChange(v)} data-invalid={error && v ? "true" : undefined} className="h-5 w-5 accent-[var(--teal)]" />
            {v ? "Yes" : "No"}
          </label>
        ))}
      </div>
      <FieldError id={`${id}-error`} text={error} />
    </fieldset>
  );
}

export function CateringBookingForm({
  business,
  services,
  policies,
  today,
  defaults,
  policyNode,
}: {
  business: { id: string; pin: Pin | null };
  services: Service[];
  policies: Policies;
  today: string;
  // the customer's home address, used unless they change it
  defaults: Where & { pin: Pin | null };
  policyNode?: React.ReactNode;
}) {
  const router = useRouter();
  const packages = services.filter((s) => s.kind === "package");
  const dishes = services.filter((s) => s.kind === "dish");
  const addons = services.filter((s) => s.kind === "addon" && !s.addonRole);
  // asked as questions, only when the business offers them
  const crew = roleService(services, "crew");
  const decor = roleService(services, "decor");

  const [event, setEvent] = useState({ preferredDate: "", preferredTime: "", guests: "", occasion: "" });
  const [otherOccasion, setOtherOccasion] = useState("");
  const [wantsCrew, setWantsCrew] = useState<boolean | null>(null);
  const [wantsDecor, setWantsDecor] = useState<boolean | null>(null);
  const [decorNotes, setDecorNotes] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [packageId, setPackageId] = useState<string | null>(null);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [where, setWhere] = useState<Where>({ addressLine: defaults.addressLine, barangay: defaults.barangay, municipality: defaults.municipality, province: defaults.province });
  const [pin, setPin] = useState<Pin | null>(defaults.pin);
  const [editWhere, setEditWhere] = useState(false);
  const [extra, setExtra] = useState({ landmark: "", notes: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const slots = timeSlots(policies.opensAt, policies.closesAt);
  const guests = /^\d+$/.test(event.guests.trim()) ? Number(event.guests.trim()) : 0;
  const addressMissing = !where.addressLine.trim() || !where.barangay.trim() || !where.municipality.trim() || !where.province.trim();
  const showWhere = editWhere || addressMissing || WHERE_KEYS.some((k) => errors[k]);

  const clearError = (...keys: string[]) => {
    setErrors((e) => {
      const next = { ...e };
      for (const k of keys) delete next[k];
      return next;
    });
    setFormError("");
  };

  // picks in the shape the server wants
  const dishPicks: DishPick[] = dishes.flatMap((s) =>
    (s.sizes?.length ? s.sizes.map((_, i) => i) : [null]).map((size) => ({ serviceId: s.id, size, qty: qty[keyOf(s.id, size)] ?? 0 })).filter((d) => d.qty > 0)
  );
  const picks = { packageId, dishes: dishPicks, addonIds };
  const lines = estimateLines(services, { ...picks, addonIds: [...addonIds, ...(wantsCrew && crew ? [crew.id] : []), ...(wantsDecor && decor ? [decor.id] : [])] }, guests);
  const food = sumLines(lines);
  const transport = transportEstimate(policies, business.pin, pin);
  const total = food + (transport?.fee ?? 0);
  const unpriced = lines.some((l) => l.unpriced);
  // no crew and no decorator: the food is only delivered
  const delivery = !!crew && wantsCrew === false && !wantsDecor;
  const chosenPkg = packages.find((p) => p.id === packageId);

  function setDish(id: string, size: number | null, n: number) {
    setQty((q) => ({ ...q, [keyOf(id, size)]: Math.max(0, Math.min(MAX_DISH_QTY, n)) }));
    clearError("food", "dishes");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const body = {
      establishmentId: business.id,
      guests: event.guests,
      occasion: event.occasion === "Other" ? otherOccasion : event.occasion,
      wantsCrew: crew ? wantsCrew : null,
      wantsDecor: decor ? wantsDecor : null,
      decorNotes: wantsDecor ? decorNotes : "",
      packageId,
      dishes: dishPicks,
      addonIds,
      preferredDate: event.preferredDate,
      preferredTime: event.preferredTime,
      ...where,
      latitude: pin?.lat ?? "",
      longitude: pin?.lng ?? "",
      ...extra,
      siteNotes: "",
    };
    const checked = validateCateringBooking(body, policies);
    const found = {
      ...(checked.ok ? checkPicks(services, checked.value.picks, checked.value.guests) : checked.errors),
      ...checkAnswers(services, body.wantsCrew, body.wantsDecor),
    };
    if (Object.keys(found).length) return showErrors(found, "Please fix the highlighted parts.");

    setBusy(true);
    setFormError("");
    // sent as a form because it can carry a photo
    const form = new FormData();
    form.append("data", JSON.stringify(body));
    if (wantsDecor && photo) form.append("photo", photo);
    let json: (ApiResult & { id?: string }) | null = null;
    let status = 0;
    try {
      const res = await fetch("/api/bookings/catering", { method: "POST", body: form });
      status = res.status;
      json = await res.json();
    } catch {}
    if (status === 201 && json?.ok && json.id) {
      router.push(`/bookings/${json.id}`);
      return;
    }
    setBusy(false);
    showErrors(json?.error?.fields ?? {}, json?.error?.message ?? (status ? `Could not send (server answered ${status}).` : "Could not reach the server. Check your connection and try again."));
  }

  function showErrors(errs: Record<string, string>, message: string) {
    setErrors(errs);
    setFormError(message);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('form [aria-invalid="true"], form [data-invalid="true"]')?.focus());
  }

  const err = (k: string) => (errors[k] ? `${k}-error` : undefined);
  const section = "border-t border-[var(--rule)] px-5 py-6 first:border-t-0 sm:px-7";
  const h2 = "text-lg font-bold tracking-tight";
  const choice = (on: boolean) =>
    `flex min-h-14 cursor-pointer gap-3 rounded-xl border p-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)] ${on ? "border-[var(--ink)] bg-[var(--glass)]" : "border-[var(--rule)] hover:bg-[var(--glass)]"}`;

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="rounded-2xl border border-[var(--rule)] bg-white">
        {/* the event */}
        <section aria-labelledby="event-h" className={section}>
          <h2 id="event-h" className={h2}>
            Your event
          </h2>
          <p className="mt-1 text-sm text-[var(--ink)]/70">
            Open {formatWorkingDays(policies.workingDays)}, {formatTime12(policies.opensAt)} to {formatTime12(policies.closesAt)}
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="preferredDate" className="text-sm font-medium">
                Date
              </label>
              <input id="preferredDate" type="date" min={today} max={addDays(today, BOOKING_DAYS_AHEAD)} value={event.preferredDate} onChange={(e) => { setEvent((x) => ({ ...x, preferredDate: e.target.value })); clearError("preferredDate"); }} aria-invalid={errors.preferredDate ? true : undefined} aria-describedby={err("preferredDate")} className={inputClass} />
              <FieldError id="preferredDate-error" text={errors.preferredDate} />
            </div>
            <div>
              <label htmlFor="preferredTime" className="text-sm font-medium">
                {delivery ? "Delivery time" : "Serving time"}
              </label>
              <select id="preferredTime" value={event.preferredTime} onChange={(e) => { setEvent((x) => ({ ...x, preferredTime: e.target.value })); clearError("preferredTime"); }} aria-invalid={errors.preferredTime ? true : undefined} aria-describedby={err("preferredTime")} className={inputClass}>
                <option value="">Choose a time</option>
                {slots.map((t) => (
                  <option key={t} value={t}>
                    {formatTime12(t)}
                  </option>
                ))}
              </select>
              <FieldError id="preferredTime-error" text={errors.preferredTime} />
            </div>
            <div>
              <label htmlFor="guests" className="text-sm font-medium">
                Number of guests
              </label>
              <input id="guests" inputMode="numeric" value={event.guests} onChange={(e) => { setEvent((x) => ({ ...x, guests: e.target.value.replace(/[^\d]/g, "").slice(0, 4) })); clearError("guests"); }} placeholder="e.g. 50" aria-invalid={errors.guests ? true : undefined} aria-describedby={err("guests")} className={inputClass} />
              <FieldError id="guests-error" text={errors.guests} />
            </div>
            <div>
              <label htmlFor="occasion" className="text-sm font-medium">
                What&apos;s the occasion?
              </label>
              <select id="occasion" value={event.occasion} onChange={(e) => { setEvent((x) => ({ ...x, occasion: e.target.value })); clearError("occasion"); }} aria-invalid={errors.occasion && event.occasion !== "Other" ? true : undefined} aria-describedby={err("occasion")} className={inputClass}>
                <option value="">Choose one</option>
                {[...OCCASIONS, "Other"].map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
              {event.occasion === "Other" ? (
                <input aria-label="Tell us the occasion" maxLength={60} value={otherOccasion} onChange={(e) => { setOtherOccasion(e.target.value); clearError("occasion"); }} placeholder="e.g. Company party" aria-invalid={errors.occasion ? true : undefined} aria-describedby={err("occasion")} className={`${inputClass} !mt-2`} />
              ) : null}
              <FieldError id="occasion-error" text={errors.occasion} />
            </div>
          </div>
        </section>

        {/* package */}
        {packages.length ? (
          <section aria-labelledby="pkg-h" className={section}>
            <h2 id="pkg-h" className={h2}>
              Package
            </h2>
            <p className="mt-1 text-sm text-[var(--ink)]/70">Optional. Pick one, choose dishes below, or both.</p>
            <div role="radiogroup" aria-labelledby="pkg-h" aria-describedby={errors.food ? "food-error" : undefined} className="mt-3 space-y-2">
              {packages.map((p, i) => {
                const short = p.minGuests && guests > 0 && guests < p.minGuests;
                return (
                  <label key={p.id} className={choice(packageId === p.id)}>
                    <input type="radio" name="package" checked={packageId === p.id} onChange={() => { setPackageId(p.id); clearError("food", "guests"); }} data-invalid={errors.food && i === 0 ? "true" : undefined} className="mt-1 h-5 w-5 shrink-0 accent-[var(--teal)]" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                        <span className="font-semibold [overflow-wrap:anywhere]">{p.name}</span>
                        <span className="tabular-nums">{formatUnitPrice(p.priceFrom, "per_guest")}</span>
                      </span>
                      {p.includes ? <span className="mt-1 block text-sm [overflow-wrap:anywhere]">{p.includes.split("\n").join(" · ")}</span> : null}
                      {p.minGuests ? <span className={`mt-1 block text-sm ${short ? "font-medium text-[var(--danger)]" : "text-[var(--ink)]/70"}`}>For at least {p.minGuests} guests</span> : null}
                    </span>
                  </label>
                );
              })}
            </div>
            {packageId ? (
              <button type="button" onClick={() => { setPackageId(null); clearError("guests"); }} className="mt-2 min-h-11 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
                Remove package
              </button>
            ) : null}
          </section>
        ) : null}

        {/* dishes */}
        {dishes.length ? (
          <section aria-labelledby="dish-h" className={section}>
            <h2 id="dish-h" className={h2}>
              Dishes
            </h2>
            <p className="mt-1 text-sm text-[var(--ink)]/70">{packages.length ? "Add more food, or build your own menu." : "Choose what to serve and how many."}</p>
            <div className="mt-3 space-y-5">
              {groupDishes(dishes).map((g) => (
                <div key={g.category}>
                  <p className="mb-1 text-sm text-[var(--ink)]/70">{g.category}</p>
                  <ul className="divide-y divide-[var(--rule)]">
                    {g.items.map((s) => {
                      const sizes = s.sizes?.length ? s.sizes : null;
                      return (
                        <li key={s.id} className="py-3">
                          <p className="font-medium [overflow-wrap:anywhere]">{s.name}</p>
                          {s.description ? <p className="text-sm text-[var(--ink)]/70 [overflow-wrap:anywhere]">{s.description}</p> : null}
                          <ul className="mt-1 space-y-1">
                            {(sizes ?? [null]).map((z, i) => {
                              const size = sizes ? i : null;
                              const n = qty[keyOf(s.id, size)] ?? 0;
                              const price = z ? z.price : s.priceFrom;
                              return (
                                <li key={i} className="flex items-center justify-between gap-3">
                                  <span className="min-w-0 text-sm">
                                    {z && sizes!.length > 1 ? <span className="block">{sizeText(z)}</span> : z?.serves ? <span className="block">Good for {z.serves}</span> : null}
                                    <span className="tabular-nums">{formatPeso(price)}</span>
                                  </span>
                                  <Stepper label={`${s.name}${z && sizes!.length > 1 ? `, ${z.label}` : ""}: how many`} value={n} onChange={(v) => setDish(s.id, size, v)} />
                                </li>
                              );
                            })}
                          </ul>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
            <FieldError id="dishes-error" text={errors.dishes} />
          </section>
        ) : null}
        <div className="px-5 sm:px-7">
          <FieldError id="food-error" text={errors.food} />
        </div>

        {/* serving crew and decorator */}
        {crew || decor ? (
          <section aria-labelledby="help-h" className={section}>
            <h2 id="help-h" className={h2}>
              Serving and decoration
            </h2>
            <div className="mt-3 space-y-5">
              {crew ? (
                <YesNo
                  id="wantsCrew"
                  legend="Do you want a crew to serve the food?"
                  hint={isUnpriced(crew) ? "The business puts the price in the quotation." : formatUnitPrice(crew.priceFrom, crew.priceUnit)}
                  value={wantsCrew}
                  error={errors.wantsCrew}
                  onChange={(v) => { setWantsCrew(v); clearError("wantsCrew"); }}
                />
              ) : null}
              {decor ? (
                <YesNo
                  id="wantsDecor"
                  legend="Do you want us to decorate the venue?"
                  value={wantsDecor}
                  error={errors.wantsDecor}
                  onChange={(v) => { setWantsDecor(v); clearError("wantsDecor"); }}
                />
              ) : null}
              {wantsDecor ? (
                <div className="space-y-4 border-l-2 border-[var(--rule)] pl-4">
                  <p className="text-sm">The business will call you about the design and price. They may visit the venue first.</p>
                  <div>
                    <label htmlFor="decorNotes" className="text-sm font-medium">
                      Theme or colors you like <span className="font-normal">(optional)</span>
                    </label>
                    <textarea id="decorNotes" rows={2} maxLength={300} value={decorNotes} onChange={(e) => { setDecorNotes(e.target.value); clearError("decorNotes"); }} placeholder="e.g. Blue and white, dinosaurs" aria-invalid={errors.decorNotes ? true : undefined} aria-describedby={err("decorNotes")} className={inputClass} />
                    <FieldError id="decorNotes-error" text={errors.decorNotes} />
                  </div>
                  <PhotoPicker id="design" label="Photo of a design you like (optional)" value={photo} error={errors.photo} onChange={(f) => { setPhoto(f); clearError("photo"); }} />
                </div>
              ) : null}
              {delivery ? <p className="rounded-lg bg-[var(--glass)] p-3 text-sm">The food will be delivered to you. No crew stays to serve.</p> : null}
            </div>
          </section>
        ) : null}

        {/* add-ons */}
        {addons.length ? (
          <section aria-labelledby="addon-h" className={section}>
            <h2 id="addon-h" className={h2}>
              Add-ons
            </h2>
            <ul className="mt-3 space-y-2">
              {addons.map((a) => {
                const on = addonIds.includes(a.id);
                return (
                  <li key={a.id}>
                    <label className={choice(on)}>
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => { setAddonIds((ids) => (on ? ids.filter((x) => x !== a.id) : [...ids, a.id])); clearError("addons"); }}
                        className="mt-1 h-5 w-5 shrink-0 accent-[var(--teal)]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                          <span className="font-medium [overflow-wrap:anywhere]">{a.name}</span>
                          <span className="tabular-nums">{isUnpriced(a) ? "Priced in the quotation" : formatUnitPrice(a.priceFrom, a.priceUnit)}</span>
                        </span>
                        {a.description ? <span className="block text-sm text-[var(--ink)]/70 [overflow-wrap:anywhere]">{a.description}</span> : null}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <FieldError id="addons-error" text={errors.addons} />
          </section>
        ) : null}

        {/* venue */}
        <section aria-labelledby="where-h" className={section}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id="where-h" className={h2}>
              Venue
            </h2>
            {!showWhere ? (
              <button type="button" onClick={() => setEditWhere(true)} className="min-h-11 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
                Change<span className="sr-only"> the venue</span>
              </button>
            ) : null}
          </div>
          {!showWhere ? (
            <p className="mt-1 [overflow-wrap:anywhere]">
              {formatAddress(where)}
              <span className="block text-sm text-[var(--ink)]/70">{pin ? "Pinned on the map" : "No map pin yet. Add one so the crew can find the venue."}</span>
            </p>
          ) : (
            <div className="mt-3 space-y-4">
              <LocationPicker
                id="venue-pin"
                area="anywhere"
                label="Map pin"
                hint="Helps the crew find the venue and works out the transport fee."
                value={pin}
                error={errors.pin}
                onPick={(p, found) => {
                  setPin(p);
                  clearError("pin");
                  setWhere((w) => ({
                    addressLine: found.addressLine ?? w.addressLine,
                    barangay: found.barangay ?? w.barangay,
                    municipality: found.town ?? w.municipality,
                    province: found.province ?? w.province,
                  }));
                }}
                onClear={() => setPin(null)}
              />
              <AddressFields
                values={where}
                errors={errors}
                onChange={(name, val) => {
                  setWhere((w) => ({ ...w, [name]: val }));
                  clearError(name);
                }}
              />
              <div>
                <label htmlFor="landmark" className="text-sm font-medium">
                  Landmark <span className="font-normal">(optional)</span>
                </label>
                <input id="landmark" maxLength={120} value={extra.landmark} onChange={(e) => { setExtra((x) => ({ ...x, landmark: e.target.value })); clearError("landmark"); }} placeholder="e.g. Covered court beside the chapel" aria-invalid={errors.landmark ? true : undefined} aria-describedby={err("landmark")} className={inputClass} />
                <FieldError id="landmark-error" text={errors.landmark} />
              </div>
            </div>
          )}
          <div className="mt-4">
            <label htmlFor="notes" className="text-sm font-medium">
              Notes for the caterer <span className="font-normal">(optional)</span>
            </label>
            <textarea id="notes" rows={2} maxLength={1000} value={extra.notes} onChange={(e) => { setExtra((x) => ({ ...x, notes: e.target.value })); clearError("notes"); }} placeholder="e.g. No pork for some guests, venue size, parking" aria-invalid={errors.notes ? true : undefined} aria-describedby={err("notes")} className={inputClass} />
            <FieldError id="notes-error" text={errors.notes} />
          </div>
        </section>
      </div>

      {/* estimate, stays in view on wide screens */}
      <aside aria-labelledby="sum-h" className="rounded-2xl border border-[var(--rule)] bg-white p-5 lg:sticky lg:top-6">
        <h2 id="sum-h" className="sr-only">
          Summary
        </h2>
        <p className="text-sm text-[var(--ink)]/70">Estimated total</p>
        <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums" aria-live="polite">
          {formatPeso(lines.length ? total : 0)}
        </p>
        <p className="mt-1 text-sm text-[var(--ink)]/70">
          {guests ? `${guests} ${guests === 1 ? "guest" : "guests"}` : "Add the number of guests"}
          {chosenPkg ? ` · ${chosenPkg.name}` : ""}
        </p>

        {lines.length ? (
          <dl className="mt-5 space-y-1.5 border-t border-[var(--rule)] pt-4 text-sm">
            {lines.map((l, i) => (
              <div key={i} className="flex justify-between gap-4">
                <dt className="min-w-0">
                  <span className="block [overflow-wrap:anywhere]">{l.label}</span>
                  {l.detail ? <span className="block text-[var(--ink)]/70">{l.detail}</span> : null}
                </dt>
                <dd className="shrink-0 tabular-nums">{l.unpriced ? "To be priced" : formatPeso(l.amount)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4">
              <dt>Transport{transport ? `, ${transport.km} km` : ""}</dt>
              <dd className="text-right tabular-nums">{transport ? formatPeso(transport.fee) : "Set by the business"}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-5 border-t border-[var(--rule)] pt-4 text-sm">Choose a package or dishes to see the estimate.</p>
        )}
        {unpriced ? <p className="mt-3 rounded-lg bg-[var(--glass)] p-3 text-sm">The total doesn&apos;t include what is still to be priced. The business sends the full price before you pay anything.</p> : null}

        {formError ? (
          <p role="alert" className="mt-4 text-sm font-medium text-[var(--danger)]">
            {formError}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className={`${primaryButton} mt-5 w-full`}>
          {busy ? "Sending..." : "Send request"}
        </button>
        <p className="mt-2 text-center text-sm text-[var(--ink)]/70">No payment now. The business sends the final price and down payment first.</p>

        {policyNode ? (
          <details className="group mt-5 border-t border-[var(--rule)] pt-3">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium focus-visible:outline-2 focus-visible:outline-[var(--teal)] [&::-webkit-details-marker]:hidden">
              Business policies
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 8l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <div className="pb-1 pt-2 text-sm">{policyNode}</div>
          </details>
        ) : null}
      </aside>
    </form>
  );
}