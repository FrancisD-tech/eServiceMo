"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { ID_MAX_BYTES, ID_TYPES } from "@/lib/id-types";

type ApiResponse = {
  ok?: boolean;
  error?: { message?: string; fields?: Record<string, string> };
};

const fieldClass =
  "mt-1 block w-full rounded-md border border-[var(--rule)] bg-white px-3 py-2.5 text-base " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--teal)] " +
  "aria-[invalid=true]:border-[var(--danger)]";

const TOO_BIG = "The photo is larger than 4 MB. Take the photo again.";

export function IdUploadForm({ submitLabel = "Submit ID" }: { submitLabel?: string }) {
  const router = useRouter();
  const [idType, setIdType] = useState("");
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const local: Record<string, string> = {};
    if (!idType) local.idType = "Choose the type of ID.";
    if (!front) local.front = "Add a photo of the front of your ID.";
    else if (front.size > ID_MAX_BYTES) local.front = TOO_BIG;
    if (!back) local.back = "Add a photo of the back of your ID.";
    else if (back.size > ID_MAX_BYTES) local.back = TOO_BIG;
    setErrors(local);
    setFormError("");
    if (Object.keys(local).length > 0 || !front || !back) return;

    setBusy(true);
    try {
      const body = new FormData();
      body.append("idType", idType);
      body.append("front", front);
      body.append("back", back);
      // No Content-Type header: the browser sets it, with the form boundary.
      const res = await fetch("/api/customer/id-verification", { method: "POST", body });
      let json: ApiResponse | null = null;
      try {
        json = await res.json();
      } catch {}
      if (res.ok && json?.ok) {
        router.refresh();
        return;
      }
      if (json?.error?.fields) setErrors(json.error.fields);
      setFormError(
        res.status === 413
          ? "The photos are too large to send. Take them again."
          : (json?.error?.message ?? `Could not upload (server answered ${res.status}).`)
      );
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-5" noValidate>
      <div>
        <label htmlFor="idType" className="text-sm font-medium">
          Type of ID
        </label>
        <select
          id="idType"
          value={idType}
          onChange={(e) => {
            setIdType(e.target.value);
            setErrors((x) => ({ ...x, idType: "" }));
          }}
          aria-invalid={errors.idType ? true : undefined}
          aria-describedby={errors.idType ? "idType-error" : undefined}
          className={fieldClass}
        >
          <option value="">Choose one</option>
          {ID_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        {errors.idType ? (
          <p id="idType-error" className="mt-1 text-sm font-medium text-[var(--danger)]">
            {errors.idType}
          </p>
        ) : null}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <PhotoPicker
          id="id-front"
          label="Front of your ID"
          hint="The side with your photo, name and ID number."
          value={front}
          onChange={(f) => {
            setFront(f);
            setErrors((x) => ({ ...x, front: "" }));
          }}
          error={errors.front}
        />
        <PhotoPicker
          id="id-back"
          label="Back of your ID"
          hint="Turn the card over. Include the signature or address side."
          value={back}
          onChange={(f) => {
            setBack(f);
            setErrors((x) => ({ ...x, back: "" }));
          }}
          error={errors.back}
        />
      </div>
      <p className="text-sm">Lay the ID on a dark, flat surface. Make sure every corner shows and there is no glare.</p>

      {formError ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {formError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-md bg-[var(--ink)] px-5 py-3 text-base font-medium text-white hover:bg-[var(--ink-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] disabled:opacity-50 sm:w-auto"
      >
        {busy ? "Uploading..." : submitLabel}
      </button>
    </form>
  );
}