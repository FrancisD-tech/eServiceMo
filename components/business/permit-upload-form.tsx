"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { FieldError, inputClass, primaryButton, type ApiResult } from "@/components/ui";
import { ID_MAX_BYTES } from "@/lib/id-types";
import { checkExpiry } from "@/lib/permits";

// also used for the renewed permit every year
export function PermitUploadForm({ permitNumber, today, submitLabel = "Submit permit" }: { permitNumber: string | null; today: string; submitLabel?: string }) {
  const router = useRouter();
  const [number, setNumber] = useState(permitNumber ?? "");
  const [expiresOn, setExpiresOn] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const local: Record<string, string> = {};
    if (number.trim().length < 2) local.permitNumber = "Enter the permit number.";
    const expiry = checkExpiry(expiresOn, today);
    if (!expiry.ok) local.expiresOn = expiry.error;
    if (!file) local.file = "Add a photo or PDF of your permit.";
    else if (file.size > ID_MAX_BYTES) local.file = "The file is larger than 4 MB. Take a smaller photo or compress it.";
    setErrors(local);
    setFormError("");
    if (Object.keys(local).length > 0 || !file) return;

    setBusy(true);
    try {
      const body = new FormData();
      body.append("permitNumber", number);
      body.append("expiresOn", expiresOn);
      body.append("file", file);
      const res = await fetch("/api/business/permit", { method: "POST", body });
      let json: ApiResult | null = null;
      try {
        json = await res.json();
      } catch {}
      if (res.ok && json?.ok) {
        router.refresh();
        return;
      }
      if (json?.error?.fields) setErrors(json.error.fields);
      setFormError(json?.error?.message ?? `Could not upload (server answered ${res.status}).`);
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
      <div>
        <label htmlFor="permitNumber" className="text-sm font-medium">
          Business permit number
        </label>
        <input
          id="permitNumber"
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          aria-invalid={errors.permitNumber ? true : undefined}
          aria-describedby={errors.permitNumber ? "permitNumber-error" : undefined}
          className={inputClass}
        />
        <FieldError id="permitNumber-error" text={errors.permitNumber} />
      </div>
      <div>
        <label htmlFor="expiresOn" className="text-sm font-medium">
          Valid until
        </label>
        <input
          id="expiresOn"
          type="date"
          min={today}
          value={expiresOn}
          onChange={(e) => setExpiresOn(e.target.value)}
          aria-invalid={errors.expiresOn ? true : undefined}
          aria-describedby={errors.expiresOn ? "expiresOn-hint expiresOn-error" : "expiresOn-hint"}
          className={inputClass}
        />
        <p id="expiresOn-hint" className="mt-1 text-sm">
          The expiry date printed on the permit. For most permits it is December 31.
        </p>
        <FieldError id="expiresOn-error" text={errors.expiresOn} />
      </div>
      <PhotoPicker
        id="permit-file"
        label="Photo or scan of the permit"
        hint="Show the whole permit, including the permit number and the year."
        value={file}
        onChange={(f) => {
          setFile(f);
          setErrors((x) => ({ ...x, file: "" }));
        }}
        error={errors.file}
        allowPdf
        guide="document"
      />
      {formError ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {formError}
        </p>
      ) : null}
      <button type="submit" disabled={busy} className={`${primaryButton} w-full sm:w-auto`}>
        {busy ? "Uploading..." : submitLabel}
      </button>
    </form>
  );
}