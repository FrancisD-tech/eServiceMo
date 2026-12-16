"use client";

import { useEffect, useRef, useState } from "react";
import { CameraDialog } from "@/components/camera-dialog";
import { prepareImage } from "@/lib/image-prep";

// One photo slot (for example "Front of your ID") with two ways to fill it:
//   Take a photo        - phones open their own camera app; computers open
//                         a live camera view in the page.
//   Choose from gallery - the phone's gallery, or a file on a computer.
// Photos are shrunk and turned into JPEG before upload.

const MAX_BYTES = 4 * 1024 * 1024;

function isTouchDevice(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

export function PhotoPicker({
  id,
  label,
  hint,
  value,
  onChange,
  error,
  allowPdf = false,
  guide = "card",
}: {
  id: string;
  label: string;
  hint?: string;
  value: File | null;
  onChange: (file: File | null) => void;
  error?: string;
  allowPdf?: boolean;
  guide?: "card" | "document";
}) {
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState("");

  // Thumbnail of the chosen photo, read in the background. It is kept with the
  // file it belongs to, so an old thumbnail never shows for a new photo.
  useEffect(() => {
    if (!value || value.type === "application/pdf") return;
    let cancelled = false;
    const reader = new FileReader();
    reader.onload = () => {
      if (!cancelled && typeof reader.result === "string") setPreview({ file: value, url: reader.result });
    };
    reader.readAsDataURL(value);
    return () => {
      cancelled = true;
      reader.abort();
    };
  }, [value]);
  const previewUrl = value && preview?.file === value ? preview.url : null;

  async function accept(file: File | undefined | null) {
    if (!file) return;
    setLocalError("");
    if (file.type === "application/pdf") {
      if (!allowPdf) return setLocalError("Please use a photo (JPG or PNG), not a PDF.");
      if (file.size > MAX_BYTES) return setLocalError("The PDF is larger than 4 MB. Take a photo of it instead.");
      onChange(file);
      return;
    }
    setBusy(true);
    try {
      const ready = await prepareImage(file, id);
      if (ready.size > MAX_BYTES) setLocalError("The photo is still larger than 4 MB. Try another photo.");
      else onChange(ready);
    } catch {
      setLocalError("This photo could not be opened. Take a new photo, or choose a JPG or PNG.");
    } finally {
      setBusy(false);
    }
  }

  function takePhoto() {
    // Phones: their own camera app (best focus and flash). Computers: live camera in the page.
    if (!isTouchDevice() && typeof navigator.mediaDevices?.getUserMedia === "function") setCameraOpen(true);
    else cameraInput.current?.click();
  }

  const shownError = localError || error;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : "", shownError ? errorId : ""].filter(Boolean).join(" ") || undefined;
  const btn =
    "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md border px-4 font-medium " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] disabled:opacity-50";

  return (
    <div role="group" aria-labelledby={`${id}-label`} aria-describedby={describedBy}>
      <p id={`${id}-label`} className="text-sm font-medium">
        {label}
      </p>

      {/* Hidden file inputs the two buttons open */}
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" tabIndex={-1} aria-hidden="true" onChange={(e) => { accept(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={galleryInput} type="file" accept={allowPdf ? "image/*,application/pdf" : "image/*"} className="hidden" tabIndex={-1} aria-hidden="true" onChange={(e) => { accept(e.target.files?.[0]); e.target.value = ""; }} />

      <div className={`mt-1 rounded-lg border-2 border-dashed bg-white p-3 ${shownError ? "border-[var(--danger)]" : "border-[var(--rule)]"}`}>
        {busy ? (
          <p role="status" className="py-6 text-center">
            Preparing the photo...
          </p>
        ) : value ? (
          <div className="flex items-center gap-3">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt={`Preview: ${label}`} className="h-20 w-28 shrink-0 rounded-md border border-[var(--rule)] object-cover" />
            ) : (
              <span className="flex h-20 w-28 shrink-0 items-center justify-center rounded-md bg-[var(--glass)] text-sm font-semibold">
                {value.type === "application/pdf" ? "PDF" : "Photo"}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 font-medium text-[var(--teal)]">
                <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Ready
              </p>
              <p className="truncate text-sm">{Math.max(1, Math.round(value.size / 1024))} KB</p>
              <div className="mt-1 flex flex-wrap gap-x-4">
                <button type="button" onClick={takePhoto} className="min-h-11 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
                  Retake
                </button>
                <button type="button" onClick={() => galleryInput.current?.click()} className="min-h-11 text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--teal)]">
                  Choose another
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={takePhoto} className={`${btn} border-[var(--ink)] bg-[var(--ink)] text-white hover:bg-[var(--ink-2)]`}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
              Take a photo
            </button>
            <button type="button" onClick={() => galleryInput.current?.click()} className={`${btn} border-[var(--ink)] bg-white hover:bg-[var(--glass)]`}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <circle cx="9" cy="10" r="2" />
                <path d="M21 17l-5-5-9 8" />
              </svg>
              {allowPdf ? "Choose a photo or PDF" : "Choose from gallery"}
            </button>
          </div>
        )}
      </div>

      {hint ? (
        <p id={hintId} className="mt-1 text-sm">
          {hint}
        </p>
      ) : null}
      {shownError ? (
        <p id={errorId} className="mt-1 text-sm font-medium text-[var(--danger)]">
          {shownError}
        </p>
      ) : null}

      {cameraOpen ? (
        <CameraDialog
          title={label}
          guide={guide}
          baseName={id}
          onClose={() => setCameraOpen(false)}
          onCapture={(file) => {
            setCameraOpen(false);
            setLocalError("");
            onChange(file);
          }}
        />
      ) : null}
    </div>
  );
}