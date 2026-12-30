"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Amount, formGrid, OrderPaper, Part, WhenFields, WherePart, type Where } from "@/components/customer/booking-form-parts";
import { PhotoPicker } from "@/components/photo-picker";
import { FieldError, inputClass } from "@/components/ui";
import { jobFieldsFor, validateJobDetails, type JobField } from "@/lib/bookings/job-fields";
import { transportEstimate, type Policies } from "@/lib/bookings/policies";
import { validateBookingRequest } from "@/lib/bookings/validation";
import { formatPeso, formatPrice, type Service } from "@/lib/business/format";
import type { Pin } from "@/lib/geo";

// Booking one service (glass, computer, aircon): when, where and the job on
// the left, the paper with the Send button on the right.

type Values = Where & {
  preferredDate: string;
  preferredTime: string;
  landmark: string;
  details: string;
  siteNotes: string;
};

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
  service,
  businessPin,
  tradeSlug,
  policies,
  today,
  defaults,
  policyNode,
}: {
  service: Pick<Service, "id" | "name" | "pricing" | "priceFrom" | "needsSiteVisit">;
  businessPin: Pin | null;
  tradeSlug: string | null;
  policies: Policies;
  today: string;
  // the customer's home address, used as the job site unless they change it
  defaults: Where & { pin: Pin | null };
  policyNode: React.ReactNode;
}) {
  const router = useRouter();
  const [v, setV] = useState<Values>({
    preferredDate: "",
    preferredTime: "",
    barangay: defaults.barangay,
    addressLine: defaults.addressLine,
    municipality: defaults.municipality,
    province: defaults.province,
    landmark: "",
    details: "",
    siteNotes: "",
  });
  const fields = jobFieldsFor(tradeSlug);
  const [job, setJob] = useState<Record<string, string>>({});
  const [pin, setPin] = useState<Pin | null>(defaults.pin);
  const [photos, setPhotos] = useState<(File | null)[]>([null, null, null]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const clearError = (...keys: string[]) => {
    setErrors((e) => {
      const next = { ...e };
      for (const k of keys) delete next[k];
      return next;
    });
    setFormError("");
  };

  function set(k: keyof Values, val: string) {
    setV((x) => ({ ...x, [k]: val }));
    clearError(k);
  }

  function showErrors(errs: Record<string, string>, message: string) {
    setErrors(errs);
    setFormError(message);
    // jump to the first field with a problem
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>('form [aria-invalid="true"]');
      el?.focus();
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const where = { latitude: pin?.lat ?? "", longitude: pin?.lng ?? "" };
    const checked = validateBookingRequest({ ...v, ...where, serviceId: service.id }, policies);
    const jobChecked = validateJobDetails(tradeSlug, job);
    const errs = { ...(checked.ok ? {} : checked.errors), ...(jobChecked.ok ? {} : jobChecked.errors) };
    if (Object.keys(errs).length) return showErrors(errs, "Please fix the highlighted fields.");

    setBusy(true);
    setFormError("");
    try {
      const body = new FormData();
      body.append("serviceId", service.id);
      for (const [k, val] of Object.entries(v)) body.append(k, val);
      body.append("latitude", pin ? String(pin.lat) : "");
      body.append("longitude", pin ? String(pin.lng) : "");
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

  const shownPhotoSlots = photos[0] ? (photos[1] ? 3 : 2) : 1;
  const photoCount = photos.filter(Boolean).length;
  const transport = transportEstimate(policies, businessPin, pin);

  return (
    <form onSubmit={submit} noValidate className={formGrid}>
      <div className="min-w-0 rounded bg-white">
        <Part id="when" title="When">
          <WhenFields
            policies={policies}
            today={today}
            date={v.preferredDate}
            time={v.preferredTime}
            errors={errors}
            onDate={(d) => set("preferredDate", d)}
            onTime={(t) => set("preferredTime", t)}
            dateLabel="Preferred date"
            timeLabel="Preferred time"
          />
        </Part>

        <WherePart
          title="Where"
          changeWhat="the address"
          pinId="job-pin"
          pinHint="Helps the crew find the place. Use your location, search, or tap the map."
          noPin="No map pin yet. Add one so the crew can find you."
          where={v}
          pin={pin}
          landmark={v.landmark}
          landmarkExample="e.g. Beside the chapel, blue gate"
          errors={errors}
          onWhere={(w) => setV((x) => ({ ...x, ...w }))}
          onPin={setPin}
          onLandmark={(l) => set("landmark", l)}
          clearError={clearError}
        >
          <div className="mt-4">
            <label htmlFor="siteNotes" className="text-sm font-medium">
              Access or site conditions (optional)
            </label>
            <input id="siteNotes" maxLength={300} value={v.siteNotes} onChange={(e) => set("siteNotes", e.target.value)} placeholder="e.g. Second floor, narrow stairs, dog in the yard" aria-invalid={errors.siteNotes ? true : undefined} aria-describedby={errors.siteNotes ? "siteNotes-error" : undefined} className={inputClass} />
            <FieldError id="siteNotes-error" text={errors.siteNotes} />
          </div>
        </WherePart>

        <Part id="job" title="The job">
          {fields.length ? (
            <div className="mb-4 mt-4 grid gap-4 sm:grid-cols-2">
              {fields.map((f) => (
                <JobInput
                  key={f.key}
                  f={f}
                  value={job[f.key] ?? ""}
                  error={errors[`job_${f.key}`]}
                  onChange={(val) => {
                    setJob((j) => ({ ...j, [f.key]: val }));
                    clearError(`job_${f.key}`);
                  }}
                />
              ))}
            </div>
          ) : null}
          <div className="mt-4">
            <label htmlFor="details" className="text-sm font-medium">
              Describe the job
            </label>
            <textarea id="details" rows={4} maxLength={1000} value={v.details} onChange={(e) => set("details", e.target.value)} placeholder="What needs to be done? What happened? Anything the business should bring?" aria-invalid={errors.details ? true : undefined} aria-describedby={errors.details ? "details-count details-error" : "details-count"} className={inputClass} />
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
                  clearError(`photo${i}`);
                }}
              />
            ))}
          </div>
        </Part>
      </div>

      <OrderPaper
        date={v.preferredDate}
        time={v.preferredTime}
        where={v}
        total={formatPrice(service.pricing, service.priceFrom + (transport?.fee ?? 0))}
        totalNote={service.needsSiteVisit ? "They visit first, then send the final price." : "The final price comes in the quotation."}
        amounts={
          <>
            <Amount label={service.name} amount={formatPrice(service.pricing, service.priceFrom)} />
            <Amount label={`Transport${transport ? `, ${transport.km} km` : ""}`} amount={transport ? formatPeso(transport.fee) : "Set by the business"} />
            {photoCount ? <Amount label="Photos" amount={String(photoCount)} /> : null}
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