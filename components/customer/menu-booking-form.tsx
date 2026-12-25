"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AddressFields } from "@/components/address-fields";
import { LocationPicker } from "@/components/location-picker";
import { FieldError, inputClass, primaryButton, sendJson } from "@/components/ui";
import { formatDuration, formatPeso, formatPrice, formatTimeRange, type Service } from "@/lib/business/format";
import { groupByCategory } from "@/lib/business/menus";
import { formatTotal, sumPicks, type Pick } from "@/lib/bookings/menu";
import { formatWorkingDays, timeSlots, transportEstimate, type Policies } from "@/lib/bookings/policies";
import { addDays, formatTime12 } from "@/lib/bookings/status";
import { BOOKING_DAYS_AHEAD, MAX_SERVICES_PER_PERSON, validateMenuBooking } from "@/lib/bookings/validation";
import type { Pin } from "@/lib/geo";
import { formatAddress } from "@/lib/locations";

// Beauty booking. One sheet on the left (who, services, when, where),
// and the total with the Send button on the right.

type Person = { label: string; picks: string[] };
type Where = { addressLine: string; barangay: string; municipality: string; province: string };

const toPick = (s: Service): Pick => ({ price: s.priceFrom, pricing: s.pricing, minMinutes: s.durationMinMinutes, maxMinutes: s.durationMinutes });
const WHERE_KEYS = ["addressLine", "barangay", "municipality", "province", "pin", "landmark"];

// "Me", or "Person 2" when no name was typed
const nameOf = (p: Person, i: number) => p.label.trim() || `Person ${i + 1}`;

export function MenuBookingForm({
  business,
  services,
  tradeSlug,
  policies,
  today,
  defaults,
  policyNode,
}: {
  business: { id: string; pin: Pin | null };
  services: Service[];
  tradeSlug: string | null;
  policies: Policies;
  today: string;
  // the customer's home address, used unless they change it
  defaults: Where & { pin: Pin | null };
  // the business's policies, shown folded under the total
  policyNode?: React.ReactNode;
}) {
  const router = useRouter();
  const [persons, setPersons] = useState<Person[]>([{ label: "", picks: [] }]);
  const [active, setActive] = useState(0);
  const [when, setWhen] = useState({ preferredDate: "", preferredTime: "" });
  const [where, setWhere] = useState<Where>({ addressLine: defaults.addressLine, barangay: defaults.barangay, municipality: defaults.municipality, province: defaults.province });
  const [pin, setPin] = useState<Pin | null>(defaults.pin);
  const [editWhere, setEditWhere] = useState(false);
  const [extra, setExtra] = useState({ landmark: "", notes: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const byId = new Map(services.map((s) => [s.id, s]));
  const groups = groupByCategory(services, tradeSlug);
  const max = policies.maxPersons;
  const slots = timeSlots(policies.opensAt, policies.closesAt);
  const many = persons.length > 1;
  const current = persons[Math.min(active, persons.length - 1)];
  const ai = Math.min(active, persons.length - 1);

  // address is folded into one line unless it's incomplete or has a problem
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

  function setCount(n: number) {
    const count = Math.min(max, Math.max(1, n));
    setPersons((ps) => (count > ps.length ? [...ps, ...Array.from({ length: count - ps.length }, () => ({ label: "", picks: [] }))] : ps.slice(0, count)));
    // a new person opens right away so they can pick
    setActive(count > persons.length ? count - 1 : Math.min(active, count - 1));
    clearError("persons");
  }

  function togglePick(id: string) {
    setPersons((ps) => ps.map((p, j) => (j !== ai ? p : { ...p, picks: p.picks.includes(id) ? p.picks.filter((x) => x !== id) : [...p.picks, id] })));
    clearError(`persons.${ai}.services`);
  }

  // totals
  const picksOf = (p: Person) => p.picks.map((id) => byId.get(id)).filter((s): s is Service => !!s).map(toPick);
  const personTotals = persons.map((p) => sumPicks(picksOf(p)));
  const all = sumPicks(persons.flatMap(picksOf));
  const transport = transportEstimate(policies, business.pin, pin);
  const grand = { ...all, price: all.price + (transport?.fee ?? 0) };
  const anyPicked = all.maxMinutes > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const body = {
      establishmentId: business.id,
      persons: persons.map((p) => ({ label: p.label, serviceIds: p.picks })),
      ...when,
      ...where,
      latitude: pin?.lat ?? "",
      longitude: pin?.lng ?? "",
      ...extra,
      siteNotes: "",
    };
    const checked = validateMenuBooking(body, policies);
    if (!checked.ok) return showErrors(checked.errors, "Please fix the highlighted parts.");

    setBusy(true);
    setFormError("");
    const { status, json } = await sendJson("POST", "/api/bookings/menu", body);
    const id = (json as { id?: string } | null)?.id;
    if (status === 201 && json?.ok && id) {
      router.push(`/bookings/${id}`);
      return;
    }
    setBusy(false);
    showErrors(json?.error?.fields ?? {}, json?.error?.message ?? `Could not send (server answered ${status}).`);
  }

  function showErrors(errs: Record<string, string>, message: string) {
    setErrors(errs);
    setFormError(message);
    // open the first person who still needs a service
    const missing = persons.findIndex((_, i) => errs[`persons.${i}.services`]);
    if (missing >= 0) setActive(missing);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('form [aria-invalid="true"], form [data-invalid="true"]')?.focus());
  }

  const err = (k: string) => (errors[k] ? `${k.replace(/\./g, "-")}-error` : undefined);
  const svcErr = errors[`persons.${ai}.services`];
  const firstId = groups[0]?.items[0]?.id;
  const section = "border-t border-[var(--rule)] px-5 py-6 first:border-t-0 sm:px-7";
  const h2 = "text-lg font-bold tracking-tight";

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="rounded-2xl border border-[var(--rule)] bg-white">
        {/* who and what */}
        <section aria-labelledby="who-h" className={section}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="who-h" className={h2}>
              Services
            </h2>
            <div className="flex items-center gap-3">
              <span id="count-label" className="text-sm">
                People booking
              </span>
              <div role="group" aria-labelledby="count-label" className="flex items-center rounded-full border border-[var(--rule)]">
                <button type="button" onClick={() => setCount(persons.length - 1)} disabled={persons.length <= 1} className="flex h-11 w-11 items-center justify-center rounded-full text-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] disabled:opacity-30">
                  <span aria-hidden="true">−</span>
                  <span className="sr-only">One person less</span>
                </button>
                <output aria-live="polite" className="w-6 text-center text-lg font-semibold tabular-nums">
                  {persons.length}
                </output>
                <button type="button" onClick={() => setCount(persons.length + 1)} disabled={persons.length >= max} className="flex h-11 w-11 items-center justify-center rounded-full text-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] disabled:opacity-30">
                  <span aria-hidden="true">+</span>
                  <span className="sr-only">One person more</span>
                </button>
              </div>
            </div>
          </div>
          <FieldError id="persons-error" text={errors.persons} />

          {/* one chip per person; the open one shows its services below */}
          {many ? (
            <div className="mt-5">
              <div role="group" aria-label="Choose whose services to pick" className="flex flex-wrap gap-2">
                {persons.map((p, i) => {
                  const bad = !!errors[`persons.${i}.services`];
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActive(i)}
                      aria-pressed={i === ai}
                      className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] ${
                        i === ai ? "border-[var(--ink)] bg-[var(--ink)] text-white" : bad ? "border-[var(--danger)] text-[var(--danger)]" : "border-[var(--rule)]"
                      }`}
                    >
                      <span className="max-w-[10rem] truncate">{nameOf(p, i)}</span>
                      <span className={`rounded-full px-1.5 text-xs tabular-nums ${i === ai ? "bg-white/20" : "bg-[var(--glass)]"}`}>{p.picks.length}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 max-w-xs">
                <label htmlFor={`p${ai}-label`} className="text-sm font-medium">
                  Name <span className="font-normal">(optional)</span>
                </label>
                <input
                  key={ai}
                  id={`p${ai}-label`}
                  value={current.label}
                  maxLength={40}
                  onChange={(e) => {
                    const label = e.target.value;
                    setPersons((ps) => ps.map((x, j) => (j === ai ? { ...x, label } : x)));
                    clearError(`persons.${ai}.label`);
                  }}
                  placeholder={ai === 0 ? "e.g. Me" : "e.g. My daughter"}
                  aria-invalid={errors[`persons.${ai}.label`] ? true : undefined}
                  aria-describedby={err(`persons.${ai}.label`)}
                  className={inputClass}
                />
                <FieldError id={`persons-${ai}-label-error`} text={errors[`persons.${ai}.label`]} />
              </div>
            </div>
          ) : null}

          <div role="group" aria-label={`Services for ${nameOf(current, ai)}`} aria-describedby={svcErr ? `persons-${ai}-services-error` : undefined} className="mt-5 space-y-5">
            {groups.map((g) => (
              <div key={g.category}>
                {/* no heading when everything sits in one group */}
                {groups.length > 1 ? <p className="mb-1 text-sm text-[var(--ink)]/70">{g.category}</p> : null}
                <ul className="divide-y divide-[var(--rule)]">
                  {g.items.map((s) => {
                    const on = current.picks.includes(s.id);
                    const full = !on && current.picks.length >= MAX_SERVICES_PER_PERSON;
                    return (
                      <li key={s.id}>
                        <label className={`-mx-2 flex min-h-14 cursor-pointer items-center gap-3 rounded-lg px-2 py-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--teal)] ${full ? "opacity-40" : "hover:bg-[var(--glass)]"}`}>
                          <input
                            type="checkbox"
                            checked={on}
                            disabled={full}
                            onChange={() => togglePick(s.id)}
                            data-invalid={svcErr && s.id === firstId ? "true" : undefined}
                            className="h-5 w-5 shrink-0 accent-[var(--teal)]"
                          />
                          <span className="min-w-0 flex-1">
                            <span className={`block [overflow-wrap:anywhere] ${on ? "font-semibold" : ""}`}>{s.name}</span>
                            <span className="block text-sm text-[var(--ink)]/70">{formatTimeRange(s.durationMinMinutes, s.durationMinutes)}</span>
                          </span>
                          <span className="shrink-0 tabular-nums">{formatPrice(s.pricing, s.priceFrom)}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          <FieldError id={`persons-${ai}-services-error`} text={svcErr} />
        </section>

        {/* when */}
        <section aria-labelledby="when-h" className={section}>
          <h2 id="when-h" className={h2}>
            When
          </h2>
          <p className="mt-1 text-sm text-[var(--ink)]/70">
            Open {formatWorkingDays(policies.workingDays)}, {formatTime12(policies.opensAt)} to {formatTime12(policies.closesAt)}
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="preferredDate" className="text-sm font-medium">
                Date
              </label>
              <input id="preferredDate" type="date" min={today} max={addDays(today, BOOKING_DAYS_AHEAD)} value={when.preferredDate} onChange={(e) => { setWhen((w) => ({ ...w, preferredDate: e.target.value })); clearError("preferredDate"); }} aria-invalid={errors.preferredDate ? true : undefined} aria-describedby={err("preferredDate")} className={inputClass} />
              <FieldError id="preferredDate-error" text={errors.preferredDate} />
            </div>
            <div>
              <label htmlFor="preferredTime" className="text-sm font-medium">
                Time
              </label>
              <select id="preferredTime" value={when.preferredTime} onChange={(e) => { setWhen((w) => ({ ...w, preferredTime: e.target.value })); clearError("preferredTime"); }} aria-invalid={errors.preferredTime ? true : undefined} aria-describedby={err("preferredTime")} className={inputClass}>
                <option value="">Choose a time</option>
                {slots.map((t) => (
                  <option key={t} value={t}>
                    {formatTime12(t)}
                  </option>
                ))}
              </select>
              <FieldError id="preferredTime-error" text={errors.preferredTime} />
            </div>
          </div>
        </section>

        {/* where */}
        <section aria-labelledby="where-h" className={section}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id="where-h" className={h2}>
              Where
            </h2>
            {!showWhere ? (
              <button type="button" onClick={() => setEditWhere(true)} className="min-h-11 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
                Change<span className="sr-only"> the address</span>
              </button>
            ) : null}
          </div>
          {!showWhere ? (
            <p className="mt-1 [overflow-wrap:anywhere]">
              {formatAddress(where)}
              <span className="block text-sm text-[var(--ink)]/70">{pin ? "Pinned on the map" : "No map pin yet. Add one so staff can find you."}</span>
            </p>
          ) : (
            <div className="mt-3 space-y-4">
              <LocationPicker
                id="job-pin"
                area="anywhere"
                label="Map pin"
                hint="Helps staff find you and works out the transport fee."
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
                <input id="landmark" maxLength={120} value={extra.landmark} onChange={(e) => { setExtra((x) => ({ ...x, landmark: e.target.value })); clearError("landmark"); }} placeholder="e.g. Beside the chapel, blue gate" aria-invalid={errors.landmark ? true : undefined} aria-describedby={err("landmark")} className={inputClass} />
                <FieldError id="landmark-error" text={errors.landmark} />
              </div>
            </div>
          )}
          <div className="mt-4">
            <label htmlFor="notes" className="text-sm font-medium">
              Notes for the staff <span className="font-normal">(optional)</span>
            </label>
            <textarea id="notes" rows={2} maxLength={1000} value={extra.notes} onChange={(e) => { setExtra((x) => ({ ...x, notes: e.target.value })); clearError("notes"); }} placeholder="e.g. Nail colour, allergies, parking" aria-invalid={errors.notes ? true : undefined} aria-describedby={err("notes")} className={inputClass} />
            <FieldError id="notes-error" text={errors.notes} />
          </div>
        </section>
      </div>

      {/* total, stays in view on wide screens */}
      <aside aria-labelledby="sum-h" className="rounded-2xl border border-[var(--rule)] bg-white p-5 lg:sticky lg:top-6">
        <h2 id="sum-h" className="sr-only">
          Summary
        </h2>
        <p className="text-sm text-[var(--ink)]/70">Estimated total</p>
        <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums" aria-live="polite">
          {anyPicked ? formatTotal(grand) : formatPeso(0)}
        </p>
        <p className="mt-1 text-sm text-[var(--ink)]/70">{anyPicked ? `Up to ${formatDuration(all.maxMinutes)} of work` : "Pick a service to see the total"}</p>

        <dl className="mt-5 space-y-1.5 border-t border-[var(--rule)] pt-4 text-sm">
          {persons.map((p, i) => (
            <div key={i} className="flex justify-between gap-4">
              <dt className="min-w-0 truncate">
                {nameOf(p, i)} ({p.picks.length})
              </dt>
              <dd className="tabular-nums">{personTotals[i].maxMinutes ? formatTotal(personTotals[i]) : "—"}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-4">
            <dt>Transport{transport ? `, ${transport.km} km` : ""}</dt>
            <dd className="text-right tabular-nums">{transport ? formatPeso(transport.fee) : "Set by the business"}</dd>
          </div>
        </dl>

        {formError ? (
          <p role="alert" className="mt-4 text-sm font-medium text-[var(--danger)]">
            {formError}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className={`${primaryButton} mt-5 w-full`}>
          {busy ? "Sending..." : "Send request"}
        </button>
        <p className="mt-2 text-center text-sm text-[var(--ink)]/70">No payment now. You accept the final price first.</p>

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