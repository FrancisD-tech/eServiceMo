"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { FieldError, inputClass, primaryButton, type ApiResult } from "@/components/ui";

// For suspended people: explain what was fixed, with up to 3 documents.
export function ReviewRequestForm() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<(File | null)[]>([null, null, null]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  // the next slot shows when the one before it is filled
  const slots = files[0] ? (files[1] ? 3 : 2) : 1;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (message.trim().length < 10) return setErrors({ message: "Tell us a little more, at least 10 characters." });
    setBusy(true);
    setErrors({});
    try {
      const body = new FormData();
      body.append("message", message);
      files.forEach((f) => f && body.append("files", f));
      const res = await fetch("/api/account/review-request", { method: "POST", body });
      const json = (await res.json().catch(() => null)) as ApiResult | null;
      if (res.ok && json?.ok) return router.refresh();
      setErrors(json?.error?.fields ?? { form: res.status === 413 ? "The files are too large to send. Remove one and try again." : (json?.error?.message ?? "Could not send. Please try again.") });
    } catch {
      setErrors({ form: "Could not reach the server. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <label htmlFor="message" className="text-sm font-medium">
          What did you fix, or what should we know?
        </label>
        <textarea
          id="message"
          rows={5}
          maxLength={1000}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            setErrors({});
          }}
          aria-invalid={errors.message ? true : undefined}
          aria-describedby={errors.message ? "message-error" : undefined}
          className={inputClass}
        />
        <FieldError id="message-error" text={errors.message} />
      </div>
      {files.slice(0, slots).map((f, i) => (
        <PhotoPicker
          key={i}
          id={`document-${i + 1}`}
          label={i === 0 ? "Document (optional)" : `Document ${i + 1} (optional)`}
          hint={i === 0 ? "A photo or PDF. Up to 3." : undefined}
          value={f}
          allowPdf
          guide="document"
          error={i === 0 ? errors.files : undefined}
          onChange={(v) => setFiles((x) => x.map((y, n) => (n === i ? v : y)))}
        />
      ))}
      {errors.form ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {errors.form}
        </p>
      ) : null}
      <button type="submit" disabled={busy} className={`${primaryButton} w-full sm:w-auto`}>
        {busy ? "Sending..." : "Ask for a review"}
      </button>
    </form>
  );
}