"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { FieldError, inputClass, primaryButton } from "@/components/ui";
import { jobFieldsFor, validateJobDetails, type JobField } from "@/lib/bookings/job-fields";
import { formatWorkingDays, type Policies } from "@/lib/bookings/policies";
import { addDays, formatTime12 } from "@/lib/bookings/status";
import { BOOKING_DAYS_AHEAD, validateBookingRequest } from "@/lib/bookings/validation";
import { BARANGAYS } from "@/lib/locations";

type Values = {
  preferredDate: string;
  preferredTime: string;
  barangay: string;
  addressLine: string;
  landmark: string;
  details: string;
  siteNotes: string;
};

// Half-hour start times from opening until 30 minutes before closing.
function timeSlots(opensAt: string, closesAt: string): string[] {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const out: string[] = [];
  const first = Math.ceil(toMin(opensAt) / 30) * 30;
  for (let m = first; m < toMin(closesAt); m += 30) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  }
  return out;
}

function JobInput({ f, value, error, onChange }: { f: JobField; value: string; error?: string; onChange: (v: string) => void }) {
  const id = `job_${f.key}`;
  const describedBy = [f.hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  const hint = f.hint ? (
    <p id={`${id}-hint`} className="mt-1 text-sm">
      {f.hint}
    </p>
  ) : null;
  const label = (
    <>
      {f.label}
      {f.required ? "" : " (optional)"}
    </>
  );

  if (f.kind === "yesno") {
    return (
      <fieldset aria-describedby={describedBy}>
        <legend className="text-sm font-medium">{label}</legend>
        <div className="mt-1 flex gap-2">
          {["yes", "no"].map((opt) => (
            <label
              key={opt}
              className={`flex min-h-11 min-w-20 cursor-pointer items-center justify-center rounded-md border px-4 font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)] ${
                value === opt ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--rule)] bg-white"
              }`}
            >
              <input type="radio" name={id} value={opt} checked={value === opt} onChange={() => onChange(opt)} className="sr-only" />
              {opt === "yes" ? "Yes" : "No"}
            </label>
          ))}
        </div>
        {hint}
        <FieldError id={`${id}-error`} text={error} />
      </fieldset>
    );
  }

  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {f.kind === "select" ? (
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={describedBy} className={inputClass}>
          <option value="">Choose one</option>
          {f.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          value={value}
          inputMode={f.kind === "number" ? "numeric" : undefined}
          maxLength={f.kind === "text" ? f.max : 5}
          placeholder={f.kind === "text" ? f.placeholder : undefined}
          onChange={(e) => onChange(f.kind === "number" ? e.target.value.replace(/\D/g, "") : e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={inputClass}
        />
      )}
      {hint}
      <FieldError id={`${id}-error`} text={error} />
    </div>
  );
}

export function BookingRequestForm({
  serviceId,
  tradeSlug,
  policies,
  today,
  defaults,
}: {
  serviceId: string;
  tradeSlug: string | null;
  policies: Policies;
  today: string;
  defaults: { barangay: string; addressLine: string };
}) {
  const router = useRouter();
  const [v, setV] = useState<Values>({
    preferredDate: "",
    preferredTime: "",
    barangay: defaults.barangay,
    addressLine: defaults.addressLine,
    landmark: "",
    details: "",
    siteNotes: "",
  });
  const fields = jobFieldsFor(tradeSlug);
  const [job, setJob] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<(File | null)[]>([null, null, null]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const slots = timeSlots(policies.opensAt, policies.closesAt);

  function set<K extends keyof Values>(k: K, val: string) {
    setV((x) => ({ ...x, [k]: val }));
    setErrors((e) => ({ ...e, [k]: "" }));
  }

  function showErrors(errs: Record<string, string>, message: string) {
    setErrors(errs);
    setFormError(message);
    // Move to the first field with a problem.
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>('form [aria-invalid="true"]');
      el?.focus();
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const checked = validateBookingRequest({ ...v, serviceId }, policies);
    const jobChecked = validateJobDetails(tradeSlug, job);
    const errs = { ...(checked.ok ? {} : checked.errors), ...(jobChecked.ok ? {} : jobChecked.errors) };
    if (Object.keys(errs).length) return showErrors(errs, "Please fix the highlighted fields.");

    setBusy(true);
    setFormError("");
    try {
      const body = new FormData();
      body.append("serviceId", serviceId);
      for (const [k, val] of Object.entries(v)) body.append(k, val);
      body.append("job", JSON.stringify(jobChecked.ok ? jobChecked.value : {}));
      photos.forEach((p, i) => {
        if (p) body.append(`photo${i}`, p);
      });
      const res = await fetch("/api/bookings", { method: "POST", body });
      let json: { ok?: boolean; id?: string; error?: { message?: string; fields?: Record<string, string> } } | null = null;
      try {
        json = await res.json();
      } catch {}
      if (res.ok && json?.ok && json.id) {
        router.push(`/bookings/${json.id}`);
        return;
      }
      showErrors(
        json?.error?.fields ?? {},
        res.status === 413 ? "The photos are too large to send. Remove one and try again." : (json?.error?.message ?? `Could not send (server answered ${res.status}).`)
      );
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    }
    setBusy(false);
  }

  const err = (k: string) => (errors[k] ? `${k}-error` : undefined);
  const shownPhotoSlots = photos[0] ? (photos[1] ? 3 : 2) : 1;

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <fieldset className="rounded-xl border border-[var(--rule)] bg-white p-5">
        <legend className="px-1 text-lg font-bold tracking-tight">When</legend>
        <p className="text-sm">
          Open {formatWorkingDays(policies.workingDays)}, {formatTime12(policies.opensAt)} to {formatTime12(policies.closesAt)}. The business confirms the final schedule.
        </p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="preferredDate" className="text-sm font-medium">
              Preferred date
            </label>
            <input id="preferredDate" type="date" min={today} max={addDays(today, BOOKING_DAYS_AHEAD)} value={v.preferredDate} onChange={(e) => set("preferredDate", e.target.value)} aria-invalid={errors.preferredDate ? true : undefined} aria-describedby={err("preferredDate")} className={inputClass} />
            <FieldError id="preferredDate-error" text={errors.preferredDate} />
          </div>
          <div>
            <label htmlFor="preferredTime" className="text-sm font-medium">
              Preferred time
            </label>
            <select id="preferredTime" value={v.preferredTime} onChange={(e) => set("preferredTime", e.target.value)} aria-invalid={errors.preferredTime ? true : undefined} aria-describedby={err("preferredTime")} className={inputClass}>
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
      </fieldset>

      <fieldset className="rounded-xl border border-[var(--rule)] bg-white p-5">
        <legend className="px-1 text-lg font-bold tracking-tight">Where</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="barangay" className="text-sm font-medium">
              Barangay (Ipil)
            </label>
            <select id="barangay" value={v.barangay} onChange={(e) => set("barangay", e.target.value)} aria-invalid={errors.barangay ? true : undefined} aria-describedby={err("barangay")} className={inputClass}>
              <option value="">Choose a barangay</option>
              {BARANGAYS.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
            <FieldError id="barangay-error" text={errors.barangay} />
          </div>
          <div>
            <label htmlFor="addressLine" className="text-sm font-medium">
              Street, purok or house no.
            </label>
            <input id="addressLine" maxLength={200} value={v.addressLine} onChange={(e) => set("addressLine", e.target.value)} aria-invalid={errors.addressLine ? true : undefined} aria-describedby={err("addressLine")} className={inputClass} />
            <FieldError id="addressLine-error" text={errors.addressLine} />
          </div>
        </div>
        <div className="mt-4">
          <label htmlFor="landmark" className="text-sm font-medium">
            Landmark (optional)
          </label>
          <input id="landmark" maxLength={120} value={v.landmark} onChange={(e) => set("landmark", e.target.value)} placeholder="e.g. Beside the chapel, blue gate" aria-invalid={errors.landmark ? true : undefined} className={inputClass} />
          <FieldError id="landmark-error" text={errors.landmark} />
        </div>
        <div className="mt-4">
          <label htmlFor="siteNotes" className="text-sm font-medium">
            Access or site conditions (optional)
          </label>
          <input id="siteNotes" maxLength={300} value={v.siteNotes} onChange={(e) => set("siteNotes", e.target.value)} placeholder="e.g. Second floor, narrow stairs, dog in the yard" aria-invalid={errors.siteNotes ? true : undefined} className={inputClass} />
          <FieldError id="siteNotes-error" text={errors.siteNotes} />
        </div>
      </fieldset>

      <fieldset className="rounded-xl border border-[var(--rule)] bg-white p-5">
        <legend className="px-1 text-lg font-bold tracking-tight">The job</legend>
        {fields.length ? (
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <JobInput
                key={f.key}
                f={f}
                value={job[f.key] ?? ""}
                error={errors[`job_${f.key}`]}
                onChange={(val) => {
                  setJob((j) => ({ ...j, [f.key]: val }));
                  setErrors((e) => ({ ...e, [`job_${f.key}`]: "" }));
                }}
              />
            ))}
          </div>
        ) : null}
        <div>
          <label htmlFor="details" className="text-sm font-medium">
            Describe the job
          </label>
          <textarea id="details" rows={4} maxLength={1000} value={v.details} onChange={(e) => set("details", e.target.value)} placeholder="What needs to be done? What happened? Anything the business should bring?" aria-invalid={errors.details ? true : undefined} aria-describedby={["details-count", err("details")].filter(Boolean).join(" ")} className={inputClass} />
          <p id="details-count" className="mt-1 text-sm">
            {v.details.trim().length}/1000
          </p>
          <FieldError id="details-error" text={errors.details} />
        </div>
        <div className="mt-4 space-y-4">
          <p className="text-sm font-medium">Photos of the area or problem (optional, up to 3)</p>
          {photos.slice(0, shownPhotoSlots).map((p, i) => (
            <PhotoPicker
              key={i}
              id={`job-photo-${i}`}
              label={`Photo ${i + 1}`}
              value={p}
              guide="document"
              error={errors[`photo${i}`]}
              onChange={(f) => {
                setPhotos((ps) => ps.map((x, j) => (j === i ? f : x)));
                setErrors((e) => ({ ...e, [`photo${i}`]: "" }));
              }}
            />
          ))}
        </div>
      </fieldset>

      {formError ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {formError}
        </p>
      ) : null}
      <button type="submit" disabled={busy} className={`${primaryButton} w-full sm:w-auto`}>
        {busy ? "Sending..." : "Send request"}
      </button>
    </form>
  );
}