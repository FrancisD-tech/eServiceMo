"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Amount, formGrid, OrderPaper, Part, WhenFields, WherePart, type Where } from "@/components/customer/booking-form-parts";
import { FieldError, inputClass, sendJson } from "@/components/ui";
import { formatDuration, formatPeso, formatPrice, formatTimeRange, type Service } from "@/lib/business/format";
import { groupByCategory } from "@/lib/business/menus";
import { formatTotal, sumPicks, type Pick } from "@/lib/bookings/menu";
import { transportEstimate, type Policies } from "@/lib/bookings/policies";
import { MAX_SERVICES_PER_PERSON, validateMenuBooking } from "@/lib/bookings/validation";
import type { Pin } from "@/lib/geo";

// Beauty booking: people and services, when and where on the left,
// the paper with the total and the Send button on the right.

type Person = { label: string; picks: string[] };

const toPick = (s: Service): Pick => ({ price: s.priceFrom, pricing: s.pricing, minMinutes: s.durationMinMinutes, maxMinutes: s.durationMinutes });

// "Me", or "Person 2" when no name was typed
const nameOf = (p: Person, i: number) => p.label.trim() || `Person ${i + 1}`;
const stepButton =
  "flex h-11 w-11 items-center justify-center rounded-full text-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] disabled:opacity-30";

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
  policyNode: React.ReactNode;
}) {
  const router = useRouter();
  const [persons, setPersons] = useState<Person[]>([{ label: "", picks: [] }]);
  const [active, setActive] = useState(0);
  const [when, setWhen] = useState({ preferredDate: "", preferredTime: "" });
  const [where, setWhere] = useState<Where>({ addressLine: defaults.addressLine, barangay: defaults.barangay, municipality: defaults.municipality, province: defaults.province });
  const [pin, setPin] = useState<Pin | null>(defaults.pin);
  const [extra, setExtra] = useState({ landmark: "", notes: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const byId = new Map(services.map((s) => [s.id, s]));
  const groups = groupByCategory(services, tradeSlug);
  const max = policies.maxPersons;
  const many = persons.length > 1;
  const current = persons[Math.min(active, persons.length - 1)];
  const ai = Math.min(active, persons.length - 1);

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

  return (
    <form onSubmit={submit} noValidate className={formGrid}>
      <div className="min-w-0 rounded bg-white">
        <Part
          id="who"
          title="Services"
          action={
            <div className="flex items-center gap-3">
              <span id="count-label" className="text-sm">
                People booking
              </span>
              <div role="group" aria-labelledby="count-label" className="flex items-center rounded-full border border-[var(--ink)]">
                <button type="button" onClick={() => setCount(persons.length - 1)} disabled={persons.length <= 1} className={stepButton}>
                  <span aria-hidden="true">−</span>
                  <span className="sr-only">One person less</span>
                </button>
                <output aria-live="polite" className="w-6 text-center text-lg font-semibold tabular-nums">
                  {persons.length}
                </output>
                <button type="button" onClick={() => setCount(persons.length + 1)} disabled={persons.length >= max} className={stepButton}>
                  <span aria-hidden="true">+</span>
                  <span className="sr-only">One person more</span>
                </button>
              </div>
            </div>
          }
        >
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
                {/* no title when everything sits in one group */}
                {groups.length > 1 ? <h3 className="mb-1 text-lg font-bold text-[var(--teal)]">{g.category}</h3> : null}
                <ul className="divide-y divide-[var(--rule)]">
                  {g.items.map((s) => {
                    const on = current.picks.includes(s.id);
                    const full = !on && current.picks.length >= MAX_SERVICES_PER_PERSON;
                    return (
                      <li key={s.id}>
                        <label className={`-mx-3 flex min-h-14 cursor-pointer items-center gap-3 rounded px-3 py-2 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--teal)] ${full ? "opacity-40" : on ? "bg-[var(--carbon)]/45" : "hover:bg-[var(--glass)]"}`}>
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
                            <span className="block text-sm">{formatTimeRange(s.durationMinMinutes, s.durationMinutes)}</span>
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums">{formatPrice(s.pricing, s.priceFrom)}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
          <FieldError id={`persons-${ai}-services-error`} text={svcErr} />
        </Part>

        <Part id="when" title="When">
          <WhenFields
            policies={policies}
            today={today}
            date={when.preferredDate}
            time={when.preferredTime}
            errors={errors}
            onDate={(d) => {
              setWhen((w) => ({ ...w, preferredDate: d }));
              clearError("preferredDate");
            }}
            onTime={(t) => {
              setWhen((w) => ({ ...w, preferredTime: t }));
              clearError("preferredTime");
            }}
          />
        </Part>

        <WherePart
          title="Where"
          changeWhat="the address"
          pinId="job-pin"
          pinHint="Helps staff find you and works out the transport fee."
          noPin="No map pin yet. Add one so staff can find you."
          where={where}
          pin={pin}
          landmark={extra.landmark}
          landmarkExample="e.g. Beside the chapel, blue gate"
          errors={errors}
          onWhere={(w) => setWhere((x) => ({ ...x, ...w }))}
          onPin={setPin}
          onLandmark={(landmark) => setExtra((x) => ({ ...x, landmark }))}
          clearError={clearError}
        >
          <div className="mt-4">
            <label htmlFor="notes" className="text-sm font-medium">
              Notes for the staff (optional)
            </label>
            <textarea id="notes" rows={2} maxLength={1000} value={extra.notes} onChange={(e) => { setExtra((x) => ({ ...x, notes: e.target.value })); clearError("notes"); }} placeholder="e.g. Nail colour, allergies, parking" aria-invalid={errors.notes ? true : undefined} aria-describedby={err("notes")} className={inputClass} />
            <FieldError id="notes-error" text={errors.notes} />
          </div>
        </WherePart>
      </div>

      <OrderPaper
        date={when.preferredDate}
        time={when.preferredTime}
        where={where}
        total={anyPicked ? formatTotal(grand) : formatPeso(0)}
        totalNote={anyPicked ? `Up to ${formatDuration(all.maxMinutes)} of work` : "Pick a service to see the total."}
        amounts={
          <>
            {persons.map((p, i) => (
              <Amount
                key={i}
                label={many ? `${nameOf(p, i)} (${p.picks.length})` : `Services (${p.picks.length})`}
                detail={p.picks.map((id) => byId.get(id)?.name).filter(Boolean).join(", ")}
                amount={personTotals[i].maxMinutes ? formatTotal(personTotals[i]) : "None yet"}
              />
            ))}
            <Amount label={`Transport${transport ? `, ${transport.km} km` : ""}`} amount={transport ? formatPeso(transport.fee) : "Set by the business"} />
          </>
        }
        error={formError}
        busy={busy}
        sendNote="No payment now. You accept the final price first."
        policyNode={policyNode}
      />
    </form>
  );
}