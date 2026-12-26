"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { BusinessLogo } from "@/components/business-logo";
import { primaryButton, secondaryButton, type ApiResult } from "@/components/ui";

const SIZE = 512;

async function toSquare(file: File, fit: "fill" | "whole"): Promise<Blob> {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.fillStyle = "#ffffff"; // see-through logos get a white background
    ctx.fillRect(0, 0, SIZE, SIZE);
    const scale = (fit === "fill" ? Math.max : Math.min)(SIZE / picture.width, SIZE / picture.height);
    const w = picture.width * scale;
    const h = picture.height * scale;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(picture, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
    return await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no blob"))), "image/jpeg", 0.9));
  } finally {
    picture.close();
  }
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

type Choice = { fit: "fill" | "whole"; label: string; blob: Blob; url: string };

export function LogoForm({ path, tradeSlug }: { path: string | null; tradeSlug: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [fit, setFit] = useState<Choice["fit"]>("fill");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const busy = sending || refreshing;

  async function choose(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      const make = async (f: Choice["fit"], label: string): Promise<Choice> => {
        const blob = await toSquare(file, f);
        return { fit: f, label, blob, url: await toDataUrl(blob) };
      };
      setChoices([await make("fill", "Fill the square"), await make("whole", "Show the whole picture")]);
      setFit("fill");
    } catch {
      setChoices([]);
      setError("This picture could not be opened. Choose a JPG, PNG or WebP.");
    }
  }

  async function send(method: "POST" | "DELETE", body?: FormData) {
    setSending(true);
    setError("");
    let json: ApiResult | null = null;
    try {
      const res = await fetch("/api/business/logo", { method, body });
      json = await res.json();
    } catch {}
    setSending(false);
    if (!json?.ok) return setError(json?.error?.message ?? "Could not reach the server. Check your connection and try again.");
    startRefresh(() => {
      router.refresh();
      setChoices([]);
    });
  }

  function save() {
    const picked = choices.find((c) => c.fit === fit);
    if (!picked) return;
    const form = new FormData();
    form.append("file", picked.blob, "logo.jpg");
    void send("POST", form);
  }

  return (
    <div role="group" aria-labelledby="logo-label" className="mb-6 border-b border-[var(--rule)] pb-6">
      <p id="logo-label" className="text-sm font-medium">
        Logo or photo
      </p>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" tabIndex={-1} aria-hidden="true" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />

      {choices.length ? (
        <>
          <div role="radiogroup" aria-label="How should it look?" className="mt-2 flex flex-wrap gap-3">
            {choices.map((c) => (
              <label key={c.fit} className={`flex w-36 cursor-pointer flex-col items-center gap-2 rounded-xl border p-3 text-center text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)] ${fit === c.fit ? "border-[var(--ink)] bg-[var(--glass)]" : "border-[var(--rule)]"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.url} alt="" className="h-24 w-24 rounded-2xl border border-[var(--rule)]" />
                <span className="flex items-center gap-2">
                  <input type="radio" name="logo-fit" checked={fit === c.fit} onChange={() => setFit(c.fit)} className="h-4 w-4 accent-[var(--teal)]" />
                  {c.label}
                </span>
              </label>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={save} className={primaryButton}>
              {busy ? "Saving..." : "Save logo"}
            </button>
            <button type="button" disabled={busy} onClick={() => setChoices([])} className={secondaryButton}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div className="mt-2 flex items-center gap-4">
          <BusinessLogo path={path} tradeSlug={tradeSlug} className="h-20 w-20 rounded-2xl border border-[var(--rule)]" />
          <div>
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={busy} onClick={() => input.current?.click()} className={secondaryButton}>
                {path ? "Change logo" : "Upload a logo"}
              </button>
              {path ? (
                <button type="button" disabled={busy} onClick={() => send("DELETE")} className="min-h-11 font-medium text-[var(--danger)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]">
                  {busy ? "Removing..." : "Remove"}
                </button>
              ) : null}
            </div>
            <p className="mt-1 text-sm">{path ? "Customers see this on your page." : "Customers see the yellow icon until you add one."}</p>
          </div>
        </div>
      )}
      {error ? (
        <p role="alert" className="mt-2 text-sm font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}