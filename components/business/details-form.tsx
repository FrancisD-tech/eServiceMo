"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AutocompleteInput, type Suggestion } from "@/components/autocomplete-input";
import { FieldError, inputClass, primaryButton, sendJson } from "@/components/ui";
import { formatBarangayLabel, resolveBarangay, searchBarangays } from "@/lib/locations";

type Props = { description: string | null; phone: string | null; barangay: string | null; address: string | null };

export function DetailsForm(props: Props) {
  const router = useRouter();
  const [values, setValues] = useState({
    description: props.description ?? "",
    phone: props.phone ?? "",
    barangay: props.barangay ?? "",
    address: props.address ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  function set(name: keyof typeof values, value: string) {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => ({ ...e, [name]: "" }));
    setMessage(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    const { status, json } = await sendJson("PATCH", "/api/business/details", values);
    setBusy(false);
    if (status === 200 && json?.ok) {
      setMessage({ kind: "ok", text: "Saved." });
      router.refresh();
      return;
    }
    if (json?.error?.fields) setErrors(json.error.fields);
    setMessage({ kind: "error", text: json?.error?.message ?? "Could not save. Please try again." });
  }

  const official = values.barangay ? resolveBarangay(values.barangay) : null;
  const barangaySuggestions = async (text: string): Promise<Suggestion[]> => searchBarangays(text);

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="description" className="text-sm font-medium">
          About your business <span className="font-normal">(optional)</span>
        </label>
        <textarea
          id="description"
          rows={3}
          maxLength={500}
          value={values.description}
          onChange={(e) => set("description", e.target.value)}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby="description-hint"
          className={inputClass}
        />
        <p id="description-hint" className="mt-1 text-sm">
          What you do and what customers can expect. {values.description.length}/500
        </p>
        <FieldError id="description-error" text={errors.description} />
      </div>
      <div>
        <label htmlFor="phone" className="text-sm font-medium">
          Business phone
        </label>
        <input
          id="phone"
          type="tel"
          inputMode="tel"
          value={values.phone}
          onChange={(e) => set("phone", e.target.value)}
          aria-invalid={errors.phone ? true : undefined}
          aria-describedby={errors.phone ? "phone-error" : undefined}
          className={inputClass}
        />
        <FieldError id="phone-error" text={errors.phone} />
      </div>
      <AutocompleteInput
        name="barangay"
        label="Barangay"
        value={values.barangay}
        onChange={(v) => set("barangay", v)}
        getSuggestions={barangaySuggestions}
        debounceMs={0}
        confirmed={official ? formatBarangayLabel(official) : undefined}
        error={errors.barangay}
      />
      <div>
        <label htmlFor="address" className="text-sm font-medium">
          Street, purok or landmark
        </label>
        <input
          id="address"
          value={values.address}
          onChange={(e) => set("address", e.target.value)}
          aria-invalid={errors.address ? true : undefined}
          aria-describedby={errors.address ? "address-error" : undefined}
          className={inputClass}
        />
        <FieldError id="address-error" text={errors.address} />
      </div>
      {message ? (
        <p role={message.kind === "error" ? "alert" : "status"} className={`font-medium ${message.kind === "error" ? "text-[var(--danger)]" : "text-[var(--teal)]"}`}>
          {message.text}
        </p>
      ) : null}
      <button type="submit" disabled={busy} className={`${primaryButton} w-full sm:w-auto`}>
        {busy ? "Saving..." : "Save details"}
      </button>
    </form>
  );
}