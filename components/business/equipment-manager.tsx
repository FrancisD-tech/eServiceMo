"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldError, inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";
import type { Equipment } from "@/lib/equipment";
import type { Skill } from "@/lib/workflow/types";

type Errors = Record<string, string>;
const link = "min-h-11 font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";
const box = "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)]";
const look = (on: boolean) => (on ? "border-[var(--ink)] bg-[var(--glass)]" : "border-[var(--rule)]");

// null = saved, or the errors to show
async function post(body: Record<string, unknown>): Promise<Errors | null> {
  const { json } = await sendJson("POST", "/api/business/equipment", body);
  if (json?.ok) return null;
  return json?.error?.fields ?? { form: json?.error?.message ?? "Could not save. Please try again." };
}

function NumberField({ id, label, value, error, onChange }: { id: string; label: string; value: string; error?: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input id={id} inputMode="numeric" maxLength={5} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} className={`${inputClass} tabular-nums`} />
      <FieldError id={`${id}-error`} text={error} />
    </div>
  );
}

function EquipmentForm({ item, skills, catering, onDone, onCancel }: { item?: Equipment; skills: Skill[]; catering: boolean; onDone: () => void; onCancel: () => void }) {
  const id = item?.id ?? "eq-new";
  const [name, setName] = useState(item?.name ?? "");
  const [quantity, setQuantity] = useState(String(item?.quantity ?? ""));
  const [unusable, setUnusable] = useState(String(item?.unusable ?? 0));
  const [every, setEvery] = useState(!item?.skills.length);
  const [ticked, setTicked] = useState<string[]>(item?.skills ?? []);
  const [byGuests, setByGuests] = useState(!!item?.perGuests);
  const [perJob, setPerJob] = useState(String(item?.perJob ?? 1));
  const [perGuests, setPerGuests] = useState(String(item?.perGuests ?? 50));
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!every && !ticked.length) return setErrors({ skills: "Tick at least one, or choose every job." });
    setBusy(true);
    const found = await post({ action: "save", id: item?.id, name, quantity, unusable, skills: every ? [] : ticked, perJob, perGuests: byGuests ? perGuests : null });
    setBusy(false);
    if (found) setErrors(found);
    else onDone();
  }

  return (
    <form onSubmit={submit} onChange={() => setErrors({})} noValidate className="space-y-5">
      <div>
        <label htmlFor={`${id}-name`} className="text-sm font-medium">
          Name
        </label>
        <input id={`${id}-name`} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={catering ? "e.g. Food warmer" : "e.g. Drill"} aria-invalid={errors.name ? true : undefined} aria-describedby={errors.name ? `${id}-name-error` : undefined} className={inputClass} />
        <FieldError id={`${id}-name-error`} text={errors.name} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField id={`${id}-quantity`} label="How many do you have?" value={quantity} error={errors.quantity} onChange={setQuantity} />
        <NumberField id={`${id}-unusable`} label="Broken or lost" value={unusable} error={errors.unusable} onChange={setUnusable} />
      </div>
      {skills.length ? (
        <fieldset aria-describedby={errors.skills ? `${id}-skills-error` : undefined}>
          <legend className="text-sm font-medium">Which work needs it?</legend>
          <div className="mt-1 grid gap-2 sm:grid-cols-2">
            {[true, false].map((v) => (
              <label key={String(v)} className={`${box} ${look(every === v)}`}>
                <input type="radio" name={`${id}-every`} checked={every === v} onChange={() => setEvery(v)} className="h-5 w-5 shrink-0 accent-[var(--teal)]" />
                {v ? "Every job" : "Only some"}
              </label>
            ))}
          </div>
          {every ? null : (
            <div className="mt-2 grid gap-2 border-l-2 border-[var(--rule)] pl-3 sm:grid-cols-2">
              {skills.map((s) => (
                <label key={s.key} className={`${box} ${look(ticked.includes(s.key))}`}>
                  <input type="checkbox" checked={ticked.includes(s.key)} onChange={() => setTicked((t) => (t.includes(s.key) ? t.filter((k) => k !== s.key) : [...t, s.key]))} className="h-5 w-5 shrink-0 accent-[var(--teal)]" />
                  <span className="[overflow-wrap:anywhere]">{s.label}</span>
                </label>
              ))}
            </div>
          )}
          <FieldError id={`${id}-skills-error`} text={errors.skills} />
        </fieldset>
      ) : null}
      {catering ? (
        <fieldset>
          <legend className="text-sm font-medium">How many does one event use?</legend>
          <div className="mt-1 grid gap-2 sm:grid-cols-2">
            {[false, true].map((v) => (
              <label key={String(v)} className={`${box} ${look(byGuests === v)}`}>
                <input type="radio" name={`${id}-by`} checked={byGuests === v} onChange={() => setByGuests(v)} className="h-5 w-5 shrink-0 accent-[var(--teal)]" />
                {v ? "Depends on the guests" : "Always the same"}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      <div className="max-w-xs">
        {byGuests ? <NumberField id={`${id}-perGuests`} label="One for every how many guests?" value={perGuests} error={errors.perGuests} onChange={setPerGuests} /> : <NumberField id={`${id}-perJob`} label="How many for one job?" value={perJob} error={errors.perJob} onChange={setPerJob} />}
      </div>
      {errors.form ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {errors.form}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving..." : item ? "Save changes" : "Save equipment"}
        </button>
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function EquipmentManager({ equipment, skills, catering }: { equipment: Equipment[]; skills: Skill[]; catering: boolean }) {
  const router = useRouter();
  // "new", or the id being edited
  const [open, setOpen] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = equipment.filter((e) => e.isActive);
  const removed = equipment.filter((e) => !e.isActive);
  const done = () => {
    setOpen("");
    router.refresh();
  };
  async function setActive(id: string, value: boolean) {
    setBusy(true);
    const found = await post({ action: "active", id, active: value });
    setBusy(false);
    setError(found ? (Object.values(found)[0] ?? "") : "");
    if (!found) router.refresh();
  }

  return (
    <section aria-labelledby="eq-h" className="space-y-4 border-t border-[var(--rule)] pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="eq-h" className="text-2xl font-bold tracking-tight">
            Equipment
          </h2>
          <p className="mt-1">The system warns you when a job needs more than what is free.{catering ? " Leave out tables and chairs, the customer or the venue provides them." : ""}</p>
        </div>
        {open !== "new" ? (
          <button type="button" onClick={() => setOpen("new")} className={primaryButton}>
            Add equipment
          </button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      {open === "new" ? (
        <div className="rounded-xl border border-[var(--ink)] bg-white p-5">
          <h3 className="mb-4 text-xl font-bold tracking-tight">New equipment</h3>
          <EquipmentForm skills={skills} catering={catering} onDone={done} onCancel={() => setOpen("")} />
        </div>
      ) : null}
      {active.length ? (
        <ul className="divide-y divide-[var(--rule)] rounded-xl border border-[var(--rule)] bg-white">
          {active.map((e) => (
            <li key={e.id} className="p-5">
              {open === e.id ? (
                <EquipmentForm item={e} skills={skills} catering={catering} onDone={done} onCancel={() => setOpen("")} />
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold [overflow-wrap:anywhere]">{e.name}</h3>
                    <p className="[overflow-wrap:anywhere]">
                      {e.perGuests ? `1 for every ${e.perGuests} guests` : `${e.perJob} for each job`}
                      {e.skills.length ? `, for ${skills.filter((s) => e.skills.includes(s.key)).map((s) => s.label).join(", ")}` : ""}
                    </p>
                    <div className="mt-1 flex gap-x-5">
                      <button type="button" onClick={() => setOpen(e.id)} className={link}>
                        Edit<span className="sr-only"> {e.name}</span>
                      </button>
                      <button type="button" disabled={busy} onClick={() => setActive(e.id, false)} className={`${link} text-[var(--danger)]`}>
                        Remove<span className="sr-only"> {e.name}</span>
                      </button>
                    </div>
                  </div>
                  <p className="tabular-nums">
                    <span className="text-xl font-bold">{e.quantity - e.unusable}</span> usable
                    {e.unusable ? <span className="block text-sm text-[var(--danger)]">{e.unusable} broken or lost</span> : null}
                  </p>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : open !== "new" ? (
        <p className="rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">No equipment yet. Add only what can run out, like {catering ? "food warmers and serving trays" : "drills and ladders"}.</p>
      ) : null}
      {removed.length ? (
        <details className="rounded-xl border border-[var(--rule)] bg-white px-5 py-2">
          <summary className={`${link} flex cursor-pointer items-center`}>Removed equipment ({removed.length})</summary>
          <ul className="divide-y divide-[var(--rule)]">
            {removed.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-4">
                <span className="[overflow-wrap:anywhere]">{e.name}</span>
                <button type="button" disabled={busy} onClick={() => setActive(e.id, true)} className={link}>
                  Bring back<span className="sr-only"> {e.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}