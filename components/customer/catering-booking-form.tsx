"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Amount, formGrid, OrderPaper, Part, textButton, WhenFields, WherePart, type Where } from "@/components/customer/booking-form-parts";
import { PhotoPicker } from "@/components/photo-picker";
import { FieldError, inputClass, type ApiResult } from "@/components/ui";
import { formatPeso, formatUnitPrice, type Service } from "@/lib/business/format";
import { transportEstimate, type Policies } from "@/lib/bookings/policies";
import { validateCateringBooking } from "@/lib/bookings/validation";
import { checkAnswers, checkPicks, estimateLines, groupDishes, isUnpriced, MAX_DISH_QTY, OCCASIONS, roleService, sizeText, sumLines, type DishPick } from "@/lib/catering";
import type { Pin } from "@/lib/geo";

// Catering booking: the event, food, add-ons and venue on the left,
// the paper with the estimate and the Send button on the right.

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
      {hint ? <p className="text-sm">{hint}</p> : null}
      <div className="mt-2 flex max-w-xs gap-2">
        {([true, false] as const).map((v) => (
          <label key={String(v)} className={`flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded border px-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)] ${value === v ? "border-[var(--ink)] bg-[var(--carbon)]/45" : "border-[var(--rule)] hover:border-[var(--ink)]"}`}>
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
  policyNode: React.ReactNode;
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
  const [extra, setExtra] = useState({ landmark: "", notes: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const guests = /^\d+$/.test(event.guests.trim()) ? Number(event.guests.trim()) : 0;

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
  const ring = "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)]";

  return (
    <form onSubmit={submit} noValidate className={formGrid}>
      <div className="min-w-0 rounded bg-white">
        <Part id="event" title="Your event">
          <WhenFields
            policies={policies}
            today={today}
            date={event.preferredDate}
            time={event.preferredTime}
            errors={errors}
            onDate={(d) => {
              setEvent((x) => ({ ...x, preferredDate: d }));
              clearError("preferredDate");
            }}
            onTime={(t) => {
              setEvent((x) => ({ ...x, preferredTime: t }));
              clearError("preferredTime");
            }}
            timeLabel={delivery ? "Delivery time" : "Serving time"}
          >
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
          </WhenFields>
        </Part>

        {/* each package is a ticket: the price on the left, what it includes on the right */}
        {packages.length ? (
          <Part id="pkg" title="Package" note="Optional. Pick one, choose dishes below, or both.">
            <div role="radiogroup" aria-labelledby="pkg-h" aria-describedby={errors.food ? "food-error" : undefined} className="mt-4 space-y-3">
              {packages.map((p, i) => {
                const on = packageId === p.id;
                const short = p.minGuests && guests > 0 && guests < p.minGuests;
                return (
                  <label key={p.id} className={`grid cursor-pointer overflow-hidden rounded border transition-colors sm:grid-cols-[10rem_minmax(0,1fr)] ${ring} ${on ? "border-[var(--ink)]" : "border-[var(--rule)] hover:border-[var(--ink)]"}`}>
                    <span className={`flex items-center gap-3 border-b-2 border-dashed border-[var(--ink)]/30 px-4 py-3 transition-colors sm:border-b-0 sm:border-r-2 ${on ? "bg-[var(--carbon)]" : "bg-[#f4f8f8]"}`}>
                      <input type="radio" name="package" checked={on} onChange={() => { setPackageId(p.id); clearError("food", "guests"); }} data-invalid={errors.food && i === 0 ? "true" : undefined} className="h-5 w-5 shrink-0 accent-[var(--teal)]" />
                      <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 sm:block">
                        <span className="block text-lg font-extrabold tracking-tight tabular-nums">{formatPeso(p.priceFrom)}</span>
                        <span className="block text-sm">per guest</span>
                      </span>
                    </span>
                    <span className="min-w-0 p-4">
                      <span className="block text-lg font-bold tracking-tight [overflow-wrap:anywhere]">{p.name}</span>
                      {p.includes ? <span className="mt-0.5 block text-sm [overflow-wrap:anywhere]">{p.includes.split("\n").filter((x) => x.trim()).join(", ")}</span> : null}
                      {p.minGuests ? <span className={`mt-1 block text-sm ${short ? "font-medium text-[var(--danger)]" : ""}`}>For at least {p.minGuests} guests</span> : null}
                    </span>
                  </label>
                );
              })}
            </div>
            {packageId ? (
              <button type="button" onClick={() => { setPackageId(null); clearError("guests"); }} className={`mt-2 ${textButton}`}>
                Remove package
              </button>
            ) : null}
          </Part>
        ) : null}

        {dishes.length ? (
          <Part id="dish" title="Dishes" note={packages.length ? "Add more food, or build your own menu." : "Choose what to serve and how many."}>
            <div className="mt-5 space-y-6">
              {groupDishes(dishes).map((g) => (
                <div key={g.category}>
                  <h3 className="mb-1 text-lg font-bold text-[var(--teal)]">{g.category}</h3>
                  <ul className="divide-y divide-[var(--rule)]">
                    {g.items.map((s) => {
                      const sizes = s.sizes?.length ? s.sizes : null;
                      return (
                        <li key={s.id} className="py-3">
                          <p className="font-semibold [overflow-wrap:anywhere]">{s.name}</p>
                          {s.description ? <p className="text-sm [overflow-wrap:anywhere]">{s.description}</p> : null}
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
          </Part>
        ) : null}
        <div className="px-5 sm:px-7">
          <FieldError id="food-error" text={errors.food} />
        </div>

        {crew || decor ? (
          <Part id="help" title="Serving and decoration">
            <div className="mt-4 space-y-6">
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
                  <p>The business will call you about the design and price. They may visit the venue first.</p>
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
              {delivery ? <p className="rounded bg-[var(--glass)] p-3">The food will be delivered to you. No crew stays to serve.</p> : null}
            </div>
          </Part>
        ) : null}

        {addons.length ? (
          <Part id="addon" title="Add-ons">
            <ul className="mt-4 space-y-2">
              {addons.map((a) => {
                const on = addonIds.includes(a.id);
                return (
                  <li key={a.id}>
                    <label className={`flex min-h-14 cursor-pointer gap-3 rounded border p-4 transition-colors ${ring} ${on ? "border-[var(--ink)] bg-[var(--carbon)]/45" : "border-[var(--rule)] hover:border-[var(--ink)]"}`}>
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => { setAddonIds((ids) => (on ? ids.filter((x) => x !== a.id) : [...ids, a.id])); clearError("addons"); }}
                        className="mt-1 h-5 w-5 shrink-0 accent-[var(--teal)]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                          <span className="font-semibold [overflow-wrap:anywhere]">{a.name}</span>
                          <span className="tabular-nums">{isUnpriced(a) ? "Priced in the quotation" : formatUnitPrice(a.priceFrom, a.priceUnit)}</span>
                        </span>
                        {a.description ? <span className="block text-sm [overflow-wrap:anywhere]">{a.description}</span> : null}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <FieldError id="addons-error" text={errors.addons} />
          </Part>
        ) : null}

        <WherePart
          title="Venue"
          changeWhat="the venue"
          pinId="venue-pin"
          pinHint="Helps the crew find the venue and works out the transport fee."
          noPin="No map pin yet. Add one so the crew can find the venue."
          where={where}
          pin={pin}
          landmark={extra.landmark}
          landmarkExample="e.g. Covered court beside the chapel"
          errors={errors}
          onWhere={(w) => setWhere((x) => ({ ...x, ...w }))}
          onPin={setPin}
          onLandmark={(landmark) => setExtra((x) => ({ ...x, landmark }))}
          clearError={clearError}
        >
          <div className="mt-4">
            <label htmlFor="notes" className="text-sm font-medium">
              Notes for the caterer (optional)
            </label>
            <textarea id="notes" rows={2} maxLength={1000} value={extra.notes} onChange={(e) => { setExtra((x) => ({ ...x, notes: e.target.value })); clearError("notes"); }} placeholder="e.g. No pork for some guests, venue size, parking" aria-invalid={errors.notes ? true : undefined} aria-describedby={err("notes")} className={inputClass} />
            <FieldError id="notes-error" text={errors.notes} />
          </div>
        </WherePart>
      </div>

      <OrderPaper
        date={event.preferredDate}
        time={event.preferredTime}
        where={where}
        total={formatPeso(lines.length ? total : 0)}
        totalNote={guests ? `For ${guests} ${guests === 1 ? "guest" : "guests"}` : "Add the number of guests."}
        amounts={
          lines.length ? (
            <>
              {lines.map((l, i) => (
                <Amount key={i} label={l.label} detail={l.detail} amount={l.unpriced ? "To be priced" : formatPeso(l.amount)} />
              ))}
              <Amount label={`Transport${transport ? `, ${transport.km} km` : ""}`} amount={transport ? formatPeso(transport.fee) : "Set by the business"} />
            </>
          ) : (
            <Amount label="Choose a package or dishes" amount="None yet" />
          )
        }
        warning={unpriced ? <p className="mt-3 rounded bg-[var(--carbon)]/45 p-3 text-sm">The total doesn&apos;t include what is still to be priced. The business sends the full price before you pay anything.</p> : null}
        error={formError}
        busy={busy}
        sendNote="No payment now. The business sends the final price and down payment first."
        policyNode={policyNode}
      />
    </form>
  );
}