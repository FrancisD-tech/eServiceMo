"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldError, inputClass, primaryButton, secondaryButton, sendJson } from "@/components/ui";
import { formatDuration, formatPeso, type Service } from "@/lib/business/format";

type FormValues = { name: string; description: string; priceFrom: string; durationHours: string; needsSiteVisit: boolean };

const EMPTY: FormValues = { name: "", description: "", priceFrom: "", durationHours: "", needsSiteVisit: false };

function toForm(s: Service): FormValues {
  return {
    name: s.name,
    description: s.description ?? "",
    priceFrom: String(s.priceFrom),
    durationHours: String(Math.round((s.durationMinutes / 60) * 100) / 100),
    needsSiteVisit: s.needsSiteVisit,
  };
}

function ServiceForm({
  idPrefix,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  initial: FormValues;
  submitLabel: string;
  onSubmit: (v: FormValues) => Promise<{ errors?: Record<string, string>; message?: string } | null>;
  onCancel?: () => void;
}) {
  const [v, setV] = useState<FormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const id = (n: string) => `${idPrefix}-${n}`;

  function set<K extends keyof FormValues>(k: K, val: FormValues[K]) {
    setV((x) => ({ ...x, [k]: val }));
    setErrors((e) => ({ ...e, [k]: "" }));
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
    } else if (!onCancel) {
      setV(EMPTY);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2">
        <label htmlFor={id("name")} className="text-sm font-medium">
          Service name
        </label>
        <input id={id("name")} value={v.name} onChange={(e) => set("name", e.target.value)} placeholder="Example: Aircon cleaning (window type)" aria-invalid={errors.name ? true : undefined} aria-describedby={errors.name ? id("name-e") : undefined} className={inputClass} />
        <FieldError id={id("name-e")} text={errors.name} />
      </div>
      <div>
        <label htmlFor={id("price")} className="text-sm font-medium">
          Starting price (₱)
        </label>
        <input id={id("price")} inputMode="decimal" value={v.priceFrom} onChange={(e) => set("priceFrom", e.target.value)} placeholder="1500" aria-invalid={errors.priceFrom ? true : undefined} aria-describedby={[id("price-h"), errors.priceFrom ? id("price-e") : ""].filter(Boolean).join(" ")} className={inputClass} />
        <p id={id("price-h")} className="mt-1 text-sm">
          The final amount goes in the quotation.
        </p>
        <FieldError id={id("price-e")} text={errors.priceFrom} />
      </div>
      <div>
        <label htmlFor={id("hours")} className="text-sm font-medium">
          Usual duration (hours)
        </label>
        <input id={id("hours")} inputMode="decimal" value={v.durationHours} onChange={(e) => set("durationHours", e.target.value)} placeholder="2" aria-invalid={errors.durationHours ? true : undefined} aria-describedby={[id("hours-h"), errors.durationHours ? id("hours-e") : ""].filter(Boolean).join(" ")} className={inputClass} />
        <p id={id("hours-h")} className="mt-1 text-sm">
          Used later to schedule crews. 1.5 = 1 hour 30 minutes.
        </p>
        <FieldError id={id("hours-e")} text={errors.durationHours} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={id("desc")} className="text-sm font-medium">
          Description <span className="font-normal">(optional)</span>
        </label>
        <textarea id={id("desc")} rows={2} maxLength={300} value={v.description} onChange={(e) => set("description", e.target.value)} aria-invalid={errors.description ? true : undefined} className={inputClass} />
        <FieldError id={id("desc-e")} text={errors.description} />
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 sm:col-span-2">
        <input type="checkbox" checked={v.needsSiteVisit} onChange={(e) => set("needsSiteVisit", e.target.checked)} className="h-5 w-5 accent-[var(--teal)]" />
        <span>Needs a site visit or check-up before the quotation</span>
      </label>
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

export function ServicesManager({ services }: { services: Service[] }) {
  const router = useRouter();
  const [adding, setAdding] = useState(services.length === 0);
  const [editing, setEditing] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});
  const [toggling, setToggling] = useState<string | null>(null);

  async function create(v: FormValues) {
    const { status, json } = await sendJson("POST", "/api/business/services", v);
    if (status === 201 && json?.ok) {
      setAdding(false);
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Services</h1>
          <p className="mt-1">What customers can request from you. Hidden services stay saved but are not shown.</p>
        </div>
        {!adding ? (
          <button type="button" onClick={() => setAdding(true)} className={primaryButton}>
            Add a service
          </button>
        ) : null}
      </div>

      {adding ? (
        <section aria-labelledby="add-h" className="rounded-xl border border-[var(--rule)] bg-white p-5 sm:p-6">
          <h2 id="add-h" className="mb-4 text-xl font-bold tracking-tight">
            New service
          </h2>
          <ServiceForm idPrefix="new" initial={EMPTY} submitLabel="Add service" onSubmit={create} onCancel={services.length > 0 ? () => setAdding(false) : undefined} />
        </section>
      ) : null}

      {services.length === 0 ? null : (
        <ul className="space-y-3">
          {services.map((s) => (
            <li key={s.id} className={`rounded-xl border border-[var(--rule)] bg-white p-5 ${s.isActive ? "" : "opacity-75"}`}>
              {editing === s.id ? (
                <ServiceForm idPrefix={`e-${s.id}`} initial={toForm(s)} submitLabel="Save changes" onSubmit={(v) => update(s.id, v)} onCancel={() => setEditing(null)} />
              ) : (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-lg font-semibold">{s.name}</p>
                    <p className="mt-0.5">
                      from <span className="font-semibold">{formatPeso(s.priceFrom)}</span> · about {formatDuration(s.durationMinutes)}
                    </p>
                    {s.description ? <p className="mt-1 text-sm">{s.description}</p> : null}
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
                      Edit
                    </button>
                    <button type="button" onClick={() => toggle(s)} disabled={toggling === s.id} className={secondaryButton}>
                      {toggling === s.id ? "Saving..." : s.isActive ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}