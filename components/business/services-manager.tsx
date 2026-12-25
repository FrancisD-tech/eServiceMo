"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldError, inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";
import { formatPrice, formatTimeRange, type Pricing, type Service } from "@/lib/business/format";
import { categoriesFor, groupByCategory, presetsFor, type PresetService } from "@/lib/business/menus";
import { bookingStyleOf } from "@/lib/trades";

type FormValues = {
  name: string;
  description: string;
  category: string;
  pricing: Pricing;
  priceFrom: string;
  minHours: string;
  durationHours: string;
  needsSiteVisit: boolean;
};

const hours = (min: number) => String(Math.round((min / 60) * 100) / 100);

function emptyForm(style: string): FormValues {
  return { name: "", description: "", category: "", pricing: style === "menu" ? "fixed" : "starts_at", priceFrom: "", minHours: "", durationHours: "", needsSiteVisit: false };
}

function fromPreset(p: PresetService): FormValues {
  return { name: p.name, description: "", category: p.category, pricing: "fixed", priceFrom: "", minHours: hours(p.minMinutes), durationHours: hours(p.maxMinutes), needsSiteVisit: false };
}

function toForm(s: Service): FormValues {
  return {
    name: s.name,
    description: s.description ?? "",
    category: s.category ?? "",
    pricing: s.pricing,
    priceFrom: String(s.priceFrom),
    minHours: s.durationMinMinutes ? hours(s.durationMinMinutes) : "",
    durationHours: hours(s.durationMinutes),
    needsSiteVisit: s.needsSiteVisit,
  };
}

function ServiceForm({
  idPrefix,
  initial,
  submitLabel,
  tradeSlug,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  initial: FormValues;
  submitLabel: string;
  tradeSlug: string | null;
  onSubmit: (v: FormValues) => Promise<{ errors?: Record<string, string>; message?: string } | null>;
  onCancel?: () => void;
}) {
  const style = bookingStyleOf(tradeSlug);
  const categories = categoriesFor(tradeSlug);
  const [v, setV] = useState<FormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const id = (n: string) => `${idPrefix}-${n}`;

  function set<K extends keyof FormValues>(k: K, val: FormValues[K]) {
    setV((x) => ({ ...x, [k]: val }));
    setErrors((e) => ({ ...e, [k]: "" }));
    setFormError("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setFormError("");
    const result = await onSubmit(v);
    setBusy(false);
    if (result) {
      setErrors(result.errors ?? {});
      setFormError(result.message ?? "");
      // jump to the first field with a problem
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`#${idPrefix}-form [aria-invalid="true"]`)?.focus());
    } else if (!onCancel) {
      setV(emptyForm(style));
    }
  }

  const describe = (name: string, hint?: boolean) => [hint ? id(`${name}-h`) : "", errors[name] ? id(`${name}-e`) : ""].filter(Boolean).join(" ") || undefined;

  return (
    <form id={`${idPrefix}-form`} onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2">
        <label htmlFor={id("name")} className="text-sm font-medium">
          Service name
        </label>
        <input id={id("name")} value={v.name} maxLength={80} onChange={(e) => set("name", e.target.value)} placeholder={style === "menu" ? "Example: Gel manicure" : "Example: Aircon cleaning (window type)"} aria-invalid={errors.name ? true : undefined} aria-describedby={describe("name")} className={inputClass} />
        <FieldError id={id("name-e")} text={errors.name} />
      </div>

      <div className="sm:col-span-2">
        <label htmlFor={id("category")} className="text-sm font-medium">
          Category {categories.length ? null : <span className="font-normal">(optional)</span>}
        </label>
        <input id={id("category")} list={categories.length ? id("cats") : undefined} value={v.category} maxLength={40} onChange={(e) => set("category", e.target.value)} placeholder={categories.length ? "Pick one or type a new one" : "e.g. Installation"} aria-invalid={errors.category ? true : undefined} aria-describedby={describe("category", true)} className={inputClass} />
        {categories.length ? (
          <datalist id={id("cats")}>
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        ) : null}
        <p id={id("category-h")} className="mt-1 text-sm">
          Customers see your services grouped by category.
        </p>
        <FieldError id={id("category-e")} text={errors.category} />
      </div>

      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium">Price</legend>
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          {(
            [
              ["fixed", "Fixed price", "Customers pay this amount."],
              ["starts_at", "Starting price", "The final amount can be higher."],
            ] as const
          ).map(([value, text, sub]) => (
            <label
              key={value}
              className={`flex min-h-11 cursor-pointer gap-3 rounded-lg border p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)] ${
                v.pricing === value ? "border-[var(--ink)] bg-white" : "border-[var(--rule)]"
              }`}
            >
              <input type="radio" name={id("pricing")} value={value} checked={v.pricing === value} onChange={() => set("pricing", value)} className="mt-1 accent-[var(--teal)]" />
              <span>
                <span className="block font-medium">{text}</span>
                <span className="block text-sm">{sub}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor={id("price")} className="text-sm font-medium">
          {v.pricing === "fixed" ? "Price (₱)" : "Starting price (₱)"}
        </label>
        <input id={id("price")} inputMode="decimal" value={v.priceFrom} onChange={(e) => set("priceFrom", e.target.value)} placeholder="500" aria-invalid={errors.priceFrom ? true : undefined} aria-describedby={describe("priceFrom")} className={inputClass} />
        <FieldError id={id("priceFrom-e")} text={errors.priceFrom} />
      </div>
      <div className="hidden sm:block" />

      <div>
        <label htmlFor={id("minHours")} className="text-sm font-medium">
          Shortest time (hours) <span className="font-normal">(optional)</span>
        </label>
        <input id={id("minHours")} inputMode="decimal" value={v.minHours} onChange={(e) => set("minHours", e.target.value)} placeholder="1" aria-invalid={errors.minHours ? true : undefined} aria-describedby={describe("minHours")} className={inputClass} />
        <FieldError id={id("minHours-e")} text={errors.minHours} />
      </div>
      <div>
        <label htmlFor={id("hours")} className="text-sm font-medium">
          Longest time (hours)
        </label>
        <input id={id("hours")} inputMode="decimal" value={v.durationHours} onChange={(e) => set("durationHours", e.target.value)} placeholder="2" aria-invalid={errors.durationHours ? true : undefined} aria-describedby={[id("hours-h"), errors.durationHours ? id("durationHours-e") : ""].filter(Boolean).join(" ")} className={inputClass} />
        <p id={id("hours-h")} className="mt-1 text-sm">
          Staff are kept free for this long. 1.5 = 1 hour 30 minutes.
        </p>
        <FieldError id={id("durationHours-e")} text={errors.durationHours} />
      </div>

      <div className="sm:col-span-2">
        <label htmlFor={id("desc")} className="text-sm font-medium">
          Description <span className="font-normal">(optional)</span>
        </label>
        <textarea id={id("desc")} rows={2} maxLength={300} value={v.description} onChange={(e) => set("description", e.target.value)} aria-invalid={errors.description ? true : undefined} aria-describedby={describe("description")} className={inputClass} />
        <FieldError id={id("description-e")} text={errors.description} />
      </div>
      {style !== "menu" ? (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 sm:col-span-2">
          <input type="checkbox" checked={v.needsSiteVisit} onChange={(e) => set("needsSiteVisit", e.target.checked)} className="h-5 w-5 accent-[var(--teal)]" />
          <span>Needs a site visit or check-up before the quotation</span>
        </label>
      ) : null}
      {formError ? (
        <p role="alert" className="font-medium text-[var(--danger)] sm:col-span-2">
          {formError}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving..." : submitLabel}
        </button>
        {onCancel ? (
          <button type="button" onClick={onCancel} className={secondaryButton}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}

export function ServicesManager({ services, tradeSlug }: { services: Service[]; tradeSlug: string | null }) {
  const router = useRouter();
  const style = bookingStyleOf(tradeSlug);
  // form open for a new service; a preset fills it in
  const [adding, setAdding] = useState<{ key: string; initial: FormValues } | null>(services.length === 0 && style !== "menu" ? { key: "blank", initial: emptyForm(style) } : null);
  const [editing, setEditing] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});
  const [toggling, setToggling] = useState<string | null>(null);

  // ready-made services not added yet (matched by name)
  const have = new Set(services.map((s) => s.name.trim().toLowerCase()));
  const suggestions = presetsFor(tradeSlug).filter((p) => !have.has(p.name.toLowerCase()));

  async function create(v: FormValues) {
    const { status, json } = await sendJson("POST", "/api/business/services", v);
    if (status === 201 && json?.ok) {
      setAdding(null);
      router.refresh();
      return null;
    }
    return { errors: json?.error?.fields, message: json?.error?.message ?? "Could not save. Please try again." };
  }

  async function update(id: string, v: FormValues) {
    const { status, json } = await sendJson("PATCH", `/api/business/services/${id}`, v);
    if (status === 200 && json?.ok) {
      setEditing(null);
      router.refresh();
      return null;
    }
    return { errors: json?.error?.fields, message: json?.error?.message ?? "Could not save. Please try again." };
  }

  async function toggle(s: Service) {
    setToggling(s.id);
    setRowError((e) => ({ ...e, [s.id]: "" }));
    const { status, json } = await sendJson("PATCH", `/api/business/services/${s.id}`, { isActive: !s.isActive });
    setToggling(null);
    if (status === 200 && json?.ok) router.refresh();
    else setRowError((e) => ({ ...e, [s.id]: json?.error?.message ?? "Could not change it. Please try again." }));
  }

  function openForm(key: string, initial: FormValues) {
    setAdding({ key, initial });
    requestAnimationFrame(() => document.getElementById("add-h")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Services</h1>
          <p className="mt-1">What customers can book from you. Hidden services stay saved but are not shown.</p>
        </div>
        {!adding ? (
          <button type="button" onClick={() => openForm("blank", emptyForm(style))} className={primaryButton}>
            Add a service
          </button>
        ) : null}
      </div>

      {adding ? (
        <section aria-labelledby="add-h" className="rounded-xl border border-[var(--ink)] bg-white p-5 sm:p-6">
          <h2 id="add-h" tabIndex={-1} className="mb-4 scroll-mt-20 text-xl font-bold tracking-tight focus:outline-none">
            {adding.key === "blank" ? "New service" : `Add ${adding.initial.name}`}
          </h2>
          {/* key resets the form when another preset is picked */}
          <ServiceForm key={adding.key} idPrefix="new" initial={adding.initial} tradeSlug={tradeSlug} submitLabel="Add service" onSubmit={create} onCancel={() => setAdding(null)} />
        </section>
      ) : null}

      {suggestions.length ? (
        <section aria-labelledby="sugg-h" className="rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">
          <h2 id="sugg-h" className="text-lg font-bold tracking-tight">
            Common services
          </h2>
          <p className="mt-1 text-sm">Tap one to add it. The name, category and times are filled in; you set the price.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {suggestions.map((p) => (
              <li key={p.name}>
                <button
                  type="button"
                  onClick={() => openForm(p.name, fromPreset(p))}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--ink)] bg-white px-4 text-sm font-medium hover:bg-[var(--glass)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
                >
                  <span aria-hidden="true">+</span> {p.name}
                  <span className="font-normal">· {p.category}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {services.length === 0 ? (
        !adding ? <p className="rounded-xl border border-dashed border-[var(--rule)] bg-white p-5">No services yet. Add your first one so customers can book.</p> : null
      ) : (
        groupByCategory(services, tradeSlug).map((group, gi) => (
          <section key={group.category} aria-labelledby={`cat-${gi}`}>
            <h2 id={`cat-${gi}`} className="text-lg font-bold tracking-tight">
              {group.category}
            </h2>
            <ul className="mt-2 space-y-3">
              {group.items.map((s) => (
                <li key={s.id} className={`rounded-xl border border-[var(--rule)] bg-white p-5 ${s.isActive ? "" : "opacity-75"}`}>
                  {editing === s.id ? (
                    <ServiceForm idPrefix={`e-${s.id}`} initial={toForm(s)} tradeSlug={tradeSlug} submitLabel="Save changes" onSubmit={(v) => update(s.id, v)} onCancel={() => setEditing(null)} />
                  ) : (
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-lg font-semibold [overflow-wrap:anywhere]">{s.name}</p>
                        <p className="mt-0.5">
                          <span className="font-semibold">{formatPrice(s.pricing, s.priceFrom)}</span> · {formatTimeRange(s.durationMinMinutes, s.durationMinutes)}
                        </p>
                        {s.description ? <p className="mt-1 text-sm [overflow-wrap:anywhere]">{s.description}</p> : null}
                        <div className="mt-2 flex flex-wrap gap-2 text-sm">
                          {s.needsSiteVisit ? <span className="rounded-full bg-[var(--glass)] px-2.5 py-0.5">Site visit first</span> : null}
                          <span className={`rounded-full px-2.5 py-0.5 ${s.isActive ? "bg-[var(--teal)] text-white" : "border border-[var(--rule)]"}`}>
                            {s.isActive ? "Shown to customers" : "Hidden"}
                          </span>
                        </div>
                        {rowError[s.id] ? (
                          <p role="alert" className="mt-2 text-sm font-medium text-[var(--danger)]">
                            {rowError[s.id]}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <button type="button" onClick={() => setEditing(s.id)} className={secondaryButton}>
                          Edit<span className="sr-only"> {s.name}</span>
                        </button>
                        <button type="button" onClick={() => toggle(s)} disabled={toggling === s.id} className={secondaryButton}>
                          {toggling === s.id ? "Saving..." : s.isActive ? "Hide" : "Show"}
                          <span className="sr-only"> {s.name}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}