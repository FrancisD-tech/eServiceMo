"use client";

import { BARANGAYS } from "@/lib/locations";


const inputClass =
  "mt-1 block min-h-11 w-full rounded-md border border-[var(--rule)] bg-white px-3 py-2.5 text-base " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--teal)] " +
  "aria-[invalid=true]:border-[var(--danger)]";

type Values = { addressLine?: string; barangay?: string; municipality?: string; province?: string };

export function AddressFields({
  values,
  errors,
  onChange,
  streetHint,
}: {
  values: Values;
  errors: Record<string, string>;
  onChange: (name: keyof Values, value: string) => void;
  streetHint?: string;
}) {
  const field = (name: keyof Values, label: string, opts: { placeholder?: string; hint?: string; list?: string; autoComplete?: string } = {}) => {
    const error = errors[name];
    const describedBy = [opts.hint ? `${name}-hint` : "", error ? `${name}-error` : ""].filter(Boolean).join(" ") || undefined;
    return (
      <div>
        <label htmlFor={name} className="text-sm font-medium">
          {label}
        </label>
        <input
          id={name}
          name={name}
          value={values[name] ?? ""}
          onChange={(e) => onChange(name, e.target.value)}
          list={opts.list}
          placeholder={opts.placeholder}
          autoComplete={opts.autoComplete}
          maxLength={name === "addressLine" ? 200 : 100}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={inputClass}
        />
        {opts.hint ? (
          <p id={`${name}-hint`} className="mt-1 text-sm">
            {opts.hint}
          </p>
        ) : null}
        {error ? (
          <p id={`${name}-error`} className="mt-1 text-sm font-medium text-[var(--danger)]">
            {error}
          </p>
        ) : null}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {field("addressLine", "House no., street, purok or landmark", {
        placeholder: "e.g. Purok 3, beside the chapel",
        hint: streetHint,
        autoComplete: "street-address",
      })}
      <div className="grid gap-4 sm:grid-cols-2">
        {field("barangay", "Barangay", { placeholder: "e.g. Sanito", list: "ipil-barangays" })}
        {field("municipality", "Town or city", { placeholder: "e.g. Ipil", autoComplete: "address-level2" })}
      </div>
      {field("province", "Province", { placeholder: "e.g. Zamboanga Sibugay", autoComplete: "address-level1" })}
      {/* Ipil barangays as suggestions; any name can still be typed */}
      <datalist id="ipil-barangays">
        {BARANGAYS.map((b) => (
          <option key={b.name} value={b.name} />
        ))}
      </datalist>
    </div>
  );
}